import { LABELS } from '../data/labels'
import { applyMask, canvas, ctx2d } from '../lib/images'
import { clearGaps } from './mask'
import { CUTOUT_FILES, TOOL_FILES, TOOLS_CACHE } from './cache'
import type { Jobs } from './worker'

let worker: Worker | undefined, next = 0
const waiting = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>()
function start() {
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<{ id: number; ok?: never; error?: string }>) => {
    const w = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    if (e.data.error) w?.no(new Error(e.data.error)); else w?.ok(e.data.ok as never)
  }
  worker.onerror = () => { for (const w of waiting.values()) w.no(new Error('Photo tools stopped')); waiting.clear(); worker?.terminate(); worker = undefined }
  return worker
}
type Result<K extends keyof Jobs> = Awaited<ReturnType<Jobs[K]>>
async function run<K extends keyof Jobs>(job: K, source: HTMLCanvasElement, args: object = {}): Promise<Result<K>> {
  const image = await createImageBitmap(source), id = next++
  return new Promise<Result<K>>((ok, no) => {
    // A model that never answers must not leave the screen stuck. The first run may be downloading.
    const timer = setTimeout(() => { waiting.delete(id); no(new Error('Timed out')) }, 180000)
    waiting.set(id, { ok: (v) => { clearTimeout(timer); ok(v) }, no: (e) => { clearTimeout(timer); no(e) } });
    (worker ?? start()).postMessage({ id, job, args: { image, ...args } }, [image])
  })
}

let kept = false
export interface CutOut { mask: Uint8Array; confident: boolean }
export async function segmentAt(photo: HTMLCanvasElement, x: number, y: number): Promise<CutOut> {
  const r = await run('segment', photo, { x, y })
  // It worked once online, so make sure it works offline from now on.
  if (!kept) { kept = true; void keepOffline(CUTOUT_FILES).catch(() => { kept = false }) }
  let mask = r.mask
  if (r.w !== photo.width || r.h !== photo.height) {
    const small = canvas(r.w, r.h), g = ctx2d(small), img = g.createImageData(r.w, r.h)
    for (let i = 0; i < mask.length; i++) img.data[i * 4 + 3] = mask[i]!
    g.putImageData(img, 0, 0)
    const big = canvas(photo.width, photo.height), b = ctx2d(big, true)
    b.drawImage(small, 0, 0, big.width, big.height)
    const px = b.getImageData(0, 0, big.width, big.height).data
    mask = new Uint8Array(photo.width * photo.height)
    for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3]!
  }
  const px = ctx2d(photo, true).getImageData(0, 0, photo.width, photo.height).data
  mask = clearGaps(px, mask, photo.width, photo.height)
  return { mask, confident: plausible(mask, photo.width, photo.height) && differs(px, mask) }
}
/** A garment photo should fill a fair part of the frame and not run off most of its edges. */
export function plausible(mask: Uint8Array, w: number, h: number): boolean {
  let on = 0, edge = 0
  for (let i = 0; i < mask.length; i++) if (mask[i]! > 128) { on++; const x = i % w, y = (i / w) | 0; if (!x || !y || x === w - 1 || y === h - 1) edge++ }
  return on / mask.length > 0.05 && on / mask.length < 0.9 && edge / (2 * (w + h)) < 0.35
}

/** On an empty wall the model still draws a shape. If nothing changes at its edge there is no garment there. */
export function differs(px: Uint8ClampedArray, mask: Uint8Array): boolean {
  const s = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]
  for (let i = 0; i < mask.length; i += 5) { const r = s[mask[i]! > 128 ? 1 : 0]!, l = px[i * 4]! + px[i * 4 + 1]! + px[i * 4 + 2]!; for (let c = 0; c < 3; c++) r[c] = r[c]! + px[i * 4 + c]!; r[3] = r[3]! + 1; r[4] = r[4]! + l * l }
  const [a, b] = s.map((r) => { const n = r[3]! || 1, m = (r[0]! + r[1]! + r[2]!) / n; return { rgb: [r[0]! / n, r[1]! / n, r[2]! / n], spread: Math.sqrt(Math.max(0, r[4]! / n - m * m)) / 3 } })
  return Math.hypot(...a!.rgb.map((v, c) => v - b!.rgb[c]!)) > 4 || Math.max(a!.spread, b!.spread) > 4
}

export interface Guess { typeId: string; score: number }
export function guessesFrom(labels: { label: string; score: number }[]): Guess[] {
  const out = new Map<string, number>()
  for (const { label, score } of labels) LABELS[label.split(',')[0]!.trim().toLowerCase()]?.forEach((id, i) => out.set(id, Math.max(out.get(id) ?? 0, score * [1, 0.55, 0.4][i]!)))
  return [...out].map(([typeId, score]) => ({ typeId, score })).sort((a, b) => b.score - a.score).slice(0, 4)
}
/** Below this the app asks instead of choosing. */
export const SURE = 0.45
export async function suggestTypes(cut: HTMLCanvasElement): Promise<Guess[]> {
  const side = Math.max(cut.width, cut.height) * 1.1, c = canvas(side, side), g = ctx2d(c)
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, side, side)
  g.drawImage(cut, (side - cut.width) / 2, (side - cut.height) / 2)
  return guessesFrom(await run('classify', c))
}
export const cutOut = applyMask

type Point = { x: number; y: number; v?: number }
/** Leg length against torso length, from hips. Deliberately coarse: it only ever nudges ranking. */
export function proportionFrom(p: Point[]) {
  const mid = (a: number, b: number) => ({ x: (p[a]!.x + p[b]!.x) / 2, y: (p[a]!.y + p[b]!.y) / 2 })
  const torso = mid(23, 24).y - mid(11, 12).y, legs = mid(27, 28).y - mid(23, 24).y
  if (torso <= 0.05 || legs <= 0.05) return null
  const r = legs / torso, seen = Math.min(...[11, 12, 23, 24, 27, 28].map((i) => p[i]!.v ?? 0))
  const value = r > 1.75 ? 'longer-legs' : r < 1.45 ? 'longer-torso' : 'balanced'
  const margin = value === 'balanced' ? Math.min(r - 1.45, 1.75 - r) / 0.15 : Math.min(Math.abs(r - (r > 1.6 ? 1.75 : 1.45)) / 0.2, 1)
  return { value: value as 'longer-legs' | 'longer-torso' | 'balanced', confidence: Math.round(Math.max(0.1, Math.min(0.8, seen * (0.4 + 0.4 * margin))) * 100) / 100 }
}
export async function readProportions(photo: HTMLCanvasElement) {
  const p = await run('pose', photo)
  return p ? proportionFrom(p) : null
}
export async function readUndertone(photo: HTMLCanvasElement) {
  const pts = await run('face', photo)
  if (!pts) return null
  const g = ctx2d(photo, true), { width: w, height: h } = photo, r = Math.max(2, Math.round(Math.abs(pts[454]!.x - pts[234]!.x) * w * 0.05))
  const { rgbToLab, hue, chroma } = await import('../engine/colour')
  // Both cheeks and forehead. If they disagree, the light is uneven and confidence drops.
  const hues = [50, 280, 151].flatMap((i) => {
    const x = Math.round(pts[i]!.x * w), y = Math.round(pts[i]!.y * h)
    if (x < r || y < r || x + r >= w || y + r >= h) return []
    const d = g.getImageData(x - r, y - r, 2 * r, 2 * r).data
    let R = 0, G = 0, B = 0
    for (let k = 0; k < d.length; k += 4) { R += d[k]!; G += d[k + 1]!; B += d[k + 2]! }
    const n = d.length / 4, lab = rgbToLab(R / n, G / n, B / n)
    return [{ h: hue(lab), c: chroma(lab) }]
  })
  if (!hues.length) return null
  const avg = hues.reduce((s, x) => s + x.h, 0) / hues.length, spread = Math.max(...hues.map((x) => Math.abs(x.h - avg)))
  const value = avg > 62 ? 'warm' : avg < 48 ? 'cool' : 'neutral'
  return { value: value as 'warm' | 'cool' | 'neutral', confidence: Math.round(Math.max(0.1, Math.min(0.6, 0.6 - spread / 40)) * 100) / 100 }
}

const urlOf = (f: string) => new URL(import.meta.env.BASE_URL + f, location.origin).href
/** Saves files for offline use. The page writes the cache itself: on a first visit no service worker is in charge yet. */
export async function keepOffline(files = TOOL_FILES, onStep?: (done: number, total: number) => void) {
  const cache = await caches.open(TOOLS_CACHE)
  let done = 0
  for (const f of files) {
    if (!(await cache.match(urlOf(f), { ignoreVary: true }))) {
      const r = await fetch(urlOf(f))
      if (!r.ok) throw new Error(f)
      await cache.put(urlOf(f), r)
    }
    onStep?.(++done, files.length)
  }
}
export async function toolsKept(files = TOOL_FILES) {
  if (!('caches' in window)) return false
  const cache = await caches.open(TOOLS_CACHE)
  return (await Promise.all(files.map((f) => cache.match(urlOf(f), { ignoreVary: true })))).every(Boolean)
}

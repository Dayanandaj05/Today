import wada from 'dictionary-of-colour-combinations'
import type { Item, ItemColour, WadaMatch } from './types'

export interface Lab { L: number; a: number; b: number }
const labCache = new Map<string, Lab>()

export function toLab(hex: string): Lab {
  const hit = labCache.get(hex)
  if (hit) return hit
  const n = parseInt(hex.slice(1), 16)
  const lab = rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255)
  labCache.set(hex, lab)
  return lab
}
const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export function rgbToLab(R: number, G: number, B: number): Lab {
  const r = lin(R), g = lin(G), b = lin(B)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}
export const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
export const chroma = (c: Lab) => Math.hypot(c.a, c.b)
export const hue = (c: Lab) => ((Math.atan2(c.b, c.a) * 180) / Math.PI + 360) % 360
export const hueGap = (a: Lab, b: Lab) => { const d = Math.abs(hue(a) - hue(b)); return d > 180 ? 360 - d : d }
export const distance = (x: string, y: string) => { const a = toLab(x), b = toLab(y); return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b) }

/** Black, white, grey, and the quiet beiges, browns and near-black navies that behave like neutrals in clothes. */
export function isNeutral(hex: string): boolean {
  const c = toLab(hex), ch = chroma(c), h = hue(c)
  if (ch < 0.035) return true
  if (h > 40 && h < 105 && ch < 0.065) return true
  if (h > 235 && h < 295 && c.L < 0.33 && ch < 0.075) return true
  return c.L < 0.24 && ch < 0.06
}
export const isDenim = (item: Item, typeTags: string[] = []) => {
  if (item.fabric !== 'Denim' && !typeTags.includes('denim')) return false
  const c = toLab(main(item)), h = hue(c)
  return isNeutral(main(item)) || (h > 215 && h < 295 && chroma(c) < 0.13)
}
export const main = (item: { colours: ItemColour[] }) => item.colours[0]?.hex ?? '#808080'

/** Everyday names. Shown beside every swatch so colour is never the only cue. */
export const NAMES: [string, string][] = [
  ['Black', '#141414'], ['Charcoal', '#3b3f44'], ['Grey', '#85888b'], ['Light grey', '#c4c7c9'], ['White', '#fafafa'], ['Off-white', '#f1ece0'],
  ['Cream', '#f4e6c3'], ['Beige', '#d8c3a0'], ['Tan', '#b98d5e'], ['Brown', '#6d4529'], ['Dark brown', '#3d281b'], ['Rust', '#a8481f'],
  ['Red', '#c8202c'], ['Maroon', '#6b1a24'], ['Coral', '#ee7561'], ['Pink', '#efa3b7'], ['Hot pink', '#d93680'], ['Dusty rose', '#c08488'],
  ['Orange', '#ea7b1c'], ['Peach', '#f7c09b'], ['Mustard', '#c9981f'], ['Yellow', '#f3d02f'], ['Pale yellow', '#f6ea9e'], ['Olive', '#6b6b2c'],
  ['Lime', '#a5c73c'], ['Green', '#2f8a45'], ['Dark green', '#1c4a32'], ['Sage', '#a1b08f'], ['Mint', '#b5e0c8'], ['Teal', '#17757a'],
  ['Turquoise', '#3bbdbb'], ['Sky blue', '#93c5e8'], ['Blue', '#2563b8'], ['Royal blue', '#2a3fae'], ['Navy', '#1b2545'], ['Denim blue', '#4c6a8d'],
  ['Lavender', '#c0b1df'], ['Purple', '#6b3a94'], ['Plum', '#552348'], ['Gold', '#c8a24a'],
]
const nameCache = new Map<string, string>()
export function colourName(hex: string): string {
  let best = nameCache.get(hex)
  if (best) return best
  let d = 9
  best = 'Grey'
  // Hue matters more than lightness when people name a colour, especially a dark one.
  const c = toLab(hex)
  for (const [n, h] of NAMES) { const o = toLab(h), x = Math.hypot(c.L - o.L, 2.2 * (c.a - o.a), 2.2 * (c.b - o.b)); if (x < d) { d = x; best = n } }
  nameCache.set(hex, best)
  return best
}

// ---- Wada combinations ----
export interface WadaColour { name: string; hex: string; combinations: number[] }
export const WADA: WadaColour[] = wada.map((c) => ({ name: c.name, hex: c.hex, combinations: c.combinations }))
export const COMBOS = new Map<number, WadaColour[]>()
for (const c of WADA) for (const id of c.combinations) COMBOS.set(id, [...(COMBOS.get(id) ?? []), c])

/** Largest OKLab distance that still reads as the same colour across dye lots and phone cameras. */
export const TOLERANCE = 0.085
/** Neutrals sit close together, so they have to be closer to count as a match. */
export const NEUTRAL_TOLERANCE = 0.06

type Near = Map<number, { colour: WadaColour; d: number }[]>
const nearCache = new Map<string, Near>()
/** For a colour: every combination holding something close to it. */
export function near(hex: string): Near {
  const hit = nearCache.get(hex)
  if (hit) return hit
  const out: Near = new Map(), tol = isNeutral(hex) ? NEUTRAL_TOLERANCE : TOLERANCE
  for (const colour of WADA) {
    const d = distance(hex, colour.hex)
    if (d <= tol) for (const id of colour.combinations) out.set(id, [...(out.get(id) ?? []), { colour, d }])
  }
  nearCache.set(hex, out)
  return out
}

export interface Swatch { hex: string; itemId?: string; free?: boolean }

/** Give each garment its own colour in the combination. Returns null if a chromatic garment has no place in it. */
function assign(id: number, swatches: Swatch[]) {
  let best: { used: Map<string, Swatch>; d: number } | null = null
  const walk = (i: number, used: Map<string, Swatch>, d: number) => {
    if (i === swatches.length) {
      if (!best || used.size > best.used.size || (used.size === best.used.size && d < best.d)) best = { used: new Map(used), d }
      return
    }
    const s = swatches[i]!
    for (const o of near(s.hex).get(id) ?? []) {
      if (used.has(o.colour.name)) continue
      used.set(o.colour.name, s)
      walk(i + 1, used, d + o.d)
      used.delete(o.colour.name)
    }
    if (s.free) walk(i + 1, used, d)
  }
  walk(0, new Map(), 0)
  return best as { used: Map<string, Swatch>; d: number } | null
}

/**
 * Best combination where every chromatic colour matches a different member, and at least two garments match.
 * Neutrals and denim are "free": they may match but never block a combination.
 */
export function matchWada(swatches: Swatch[], min = 2): { match: WadaMatch; closeness: number } | null {
  const strict = swatches.filter((s) => !s.free)
  const seed = strict.length ? near(strict[0]!.hex).keys() : new Set(swatches.flatMap((s) => [...near(s.hex).keys()]))
  let best: { match: WadaMatch; closeness: number } | null = null, rank = -1
  for (const id of seed) {
    if (strict.some((s) => !near(s.hex).has(id))) continue
    const a = assign(id, swatches)
    if (!a || a.used.size < min) continue
    const combo = COMBOS.get(id)!, closeness = 1 - a.d / a.used.size / TOLERANCE
    const r = a.used.size + a.used.size / combo.length + closeness
    if (r > rank) {
      rank = r
      best = { closeness, match: { id, colours: combo.map((c) => ({ name: c.name, hex: c.hex, itemId: a.used.get(c.name)?.itemId })) } }
    }
  }
  return best
}

/**
 * The combination to stand an outfit on. A full match when there is one, otherwise the combination that holds
 * the most of the outfit's colours, marked as partial. Null when nothing is close.
 */
export function comboFor(swatches: Swatch[]): WadaMatch | undefined {
  const full = matchWada(swatches)
  if (full) return full.match
  const loose = swatches.map((s) => ({ ...s, free: true })), some = matchWada(loose) ?? matchWada(loose, 1)
  return some ? { ...some.match, partial: true } : undefined
}

/** Fallback for colours no combination covers: gentle hue rules plus contrast in lightness. 0 to 1. */
export function harmony(a: string, b: string): number {
  const x = toLab(a), y = toLab(b), na = isNeutral(a), nb = isNeutral(b)
  const dL = Math.abs(x.L - y.L), contrast = Math.min(1, dL / 0.35)
  if (na && nb) return 0.66 + 0.16 * contrast
  if (na || nb) return 0.7 + 0.14 * contrast
  const gap = hueGap(x, y), loud = Math.min(1, (chroma(x) * chroma(y)) / 0.022)
  const base = gap < 22 ? 0.62 + 0.14 * contrast : gap < 60 ? 0.6 : gap > 150 ? 0.62 : gap > 105 ? 0.46 : 0.4
  return base - 0.16 * loud * (gap >= 22 ? 1 : 0.3)
}

import { chroma, hueGap, rgbToLab, toHex, type Lab } from '../engine/colour'
import type { ItemColour } from '../engine/types'

export const MAX_SIDE = 900
export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h))
  return c
}
export const ctx2d = (c: HTMLCanvasElement, read = false) => c.getContext('2d', { willReadFrequently: read })!
/** WebP where the browser can write it, otherwise PNG so transparency survives. */
export const toBlob = (c: HTMLCanvasElement, type = 'image/webp', q = 0.82) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), type, q))

/** Decodes with the right rotation and shrinks to a sensible size. */
export async function loadPhoto(file: Blob, max = MAX_SIDE): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = canvas(bmp.width * k, bmp.height * k), g = ctx2d(c, true)
  g.imageSmoothingQuality = 'high'
  g.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c
}

/** A picture that already has a see-through background needs no cutting. Returns its own outline, or nothing. */
export function ownOutline(c: HTMLCanvasElement): Uint8Array | undefined {
  const px = ctx2d(c, true).getImageData(0, 0, c.width, c.height).data, mask = new Uint8Array(c.width * c.height)
  let clear = 0
  for (let i = 0; i < mask.length; i++) { mask[i] = px[i * 4 + 3]!; if (mask[i]! < 40) clear++ }
  return clear > mask.length * 0.03 && clear < mask.length * 0.99 ? mask : undefined
}

/** Mask is one byte per pixel at photo size. Returns the garment alone, cropped to its edges. */
export function applyMask(photo: HTMLCanvasElement, mask: Uint8Array): HTMLCanvasElement {
  const { width: w, height: h } = photo, data = ctx2d(photo, true).getImageData(0, 0, w, h), px = data.data
  let x0 = w, y0 = h, x1 = 0, y1 = 0
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const a = mask[i]!
    px[i * 4 + 3] = Math.min(px[i * 4 + 3]!, a)
    if (a > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  }
  if (x1 <= x0 || y1 <= y0) return photo
  const full = canvas(w, h)
  ctx2d(full).putImageData(data, 0, 0)
  const out = canvas(x1 - x0 + 1, y1 - y0 + 1)
  ctx2d(out).drawImage(full, -x0, -y0)
  return out
}

/** Main colours, by clustering visible pixels in OKLab. Deterministic, so the same photo gives the same answer. */
export function dominantColours(px: Uint8ClampedArray, k = 5): ItemColour[] {
  const pts: { lab: Lab; rgb: [number, number, number] }[] = [], step = Math.max(1, Math.floor(px.length / 4 / 5000)) * 4
  for (let i = 0; i < px.length; i += step) if (px[i + 3]! > 200) pts.push({ lab: rgbToLab(px[i]!, px[i + 1]!, px[i + 2]!), rgb: [px[i]!, px[i + 1]!, px[i + 2]!] })
  if (!pts.length) return [{ hex: '#85888b', share: 1 }]
  const dist = (a: Lab, b: Lab) => (0.55 * (a.L - b.L)) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2
  // Farthest-point start: covers small accents and needs no randomness.
  const centres: Lab[] = [pts[pts.length >> 1]!.lab]
  while (centres.length < Math.min(k, pts.length)) {
    let far = pts[0]!.lab, d = -1
    for (const p of pts) { const m = Math.min(...centres.map((c) => dist(c, p.lab))); if (m > d) { d = m; far = p.lab } }
    centres.push(far)
  }
  const owner = new Uint8Array(pts.length)
  for (let round = 0; round < 10; round++) {
    const sum = centres.map(() => ({ L: 0, a: 0, b: 0, n: 0 }))
    pts.forEach((p, i) => {
      let best = 0, d = 9
      centres.forEach((c, j) => { const x = dist(c, p.lab); if (x < d) { d = x; best = j } })
      owner[i] = best
      const s = sum[best]!; s.L += p.lab.L; s.a += p.lab.a; s.b += p.lab.b; s.n++
    })
    sum.forEach((s, j) => { if (s.n) centres[j] = { L: s.L / s.n, a: s.a / s.n, b: s.b / s.n } })
  }
  // Folds and shadows split one fabric into light and dark clusters, so merge when only lightness differs.
  const groups: { lab: Lab; n: number; rgb: number[] }[] = []
  centres.forEach((lab, j) => {
    const own = pts.filter((_, i) => owner[i] === j)
    if (!own.length) return
    const rgb = [0, 1, 2].map((c) => own.reduce((s, p) => s + p.rgb[c]!, 0))
    // The second test joins the shine and shade of one coloured material, such as polished leather.
    const near = groups.find((g) => (Math.hypot(g.lab.a - lab.a, g.lab.b - lab.b) < 0.035 && Math.abs(g.lab.L - lab.L) < 0.2) ||
      (chroma(g.lab) > 0.035 && chroma(lab) > 0.035 && hueGap(g.lab, lab) < 16 && Math.abs(g.lab.L - lab.L) < 0.28))
    if (near) {
      const n = near.n + own.length
      near.lab = { L: (near.lab.L * near.n + lab.L * own.length) / n, a: (near.lab.a * near.n + lab.a * own.length) / n, b: (near.lab.b * near.n + lab.b * own.length) / n }
      near.rgb = near.rgb.map((v, c) => v + rgb[c]!); near.n = n
    } else groups.push({ lab, n: own.length, rgb })
  })
  groups.sort((a, b) => b.n - a.n)
  const kept = groups.filter((g, i) => i === 0 || g.n / pts.length > 0.1).slice(0, 3), total = kept.reduce((s, g) => s + g.n, 0)
  return kept.map((g) => ({ hex: toHex(g.rgb[0]! / g.n, g.rgb[1]! / g.n, g.rgb[2]! / g.n), share: Math.round((g.n / total) * 100) / 100 }))
}
export function coloursOf(c: HTMLCanvasElement): ItemColour[] {
  const k = Math.min(1, 160 / Math.max(c.width, c.height)), s = canvas(c.width * k, c.height * k), g = ctx2d(s, true)
  g.drawImage(c, 0, 0, s.width, s.height)
  return dominantColours(g.getImageData(0, 0, s.width, s.height).data)
}
export function save(blob: Blob, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob)
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

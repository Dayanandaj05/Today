import { rgbToLab } from '../engine/colour'
/** Pixels at or above this belong to the garment. */
const ON = 120

/** Keep only the piece under the tap, then close small holes. The model often adds specks elsewhere in the photo. */
export function cleanMask(mask: Uint8Array, w: number, h: number, tapX: number, tapY: number): Uint8Array {
  const seen = new Uint8Array(mask.length), stack = new Int32Array(mask.length)
  /** Marks every connected pixel that passes `test` and returns how many there were. */
  const flood = (start: number, tag: number, test: (i: number) => boolean) => {
    let n = 0, top = 0
    stack[top++] = start; seen[start] = tag
    const visit = (i: number) => { if (!seen[i] && test(i)) { seen[i] = tag; stack[top++] = i } }
    while (top) {
      const i = stack[--top]!, x = i % w
      n++
      if (x > 0) visit(i - 1)
      if (x < w - 1) visit(i + 1)
      if (i >= w) visit(i - w)
      if (i < mask.length - w) visit(i + w)
    }
    return n
  }
  const on = (i: number) => mask[i]! >= ON
  const tap = Math.min(h - 1, Math.max(0, Math.round(tapY * h))) * w + Math.min(w - 1, Math.max(0, Math.round(tapX * w)))
  let keep = 0, area = 0
  if (on(tap)) { keep = 1; area = flood(tap, 1, on) }
  if (!keep) for (let i = 0, tag = 2; i < mask.length; i += 7) if (on(i) && !seen[i]) {
    // The tap itself missed, so fall back to the largest piece.
    const n = flood(i, tag, on)
    if (n > area) { area = n; keep = tag }
    tag = tag === 250 ? 250 : tag + 1
  }
  const out = new Uint8Array(mask.length)
  if (!keep) return out
  for (let i = 0; i < mask.length; i++) if (seen[i] === keep) out[i] = mask[i]!
  // Soft edge: faint pixels touching the piece are kept as they were.
  for (let i = w; i < mask.length - w; i++) if (!out[i] && mask[i]! < ON && (seen[i - 1] === keep || seen[i + 1] === keep || seen[i - w] === keep || seen[i + w] === keep)) out[i] = mask[i]!
  seen.fill(0)
  const off = (i: number) => out[i]! < ON
  for (let i = 0; i < w; i++) for (const j of [i, mask.length - 1 - i]) if (off(j) && !seen[j]) flood(j, 1, off)
  for (let y = 0; y < h; y++) for (const j of [y * w, y * w + w - 1]) if (off(j) && !seen[j]) flood(j, 1, off)
  for (let i = 0; i < mask.length; i++) if (off(i) && !seen[i]) {
    const n = flood(i, 2, off)
    if (n < area * 0.015) for (let j = 0; j < mask.length; j++) { if (seen[j] === 2) { out[j] = 255; seen[j] = 1 } }
    else for (let j = 0; j < mask.length; j++) if (seen[j] === 2) seen[j] = 1
  }
  return out
}

/** Taps add up in order: kept pieces are joined, left-out pieces are removed. */
export function combine(parts: { mask: Uint8Array; keep: boolean }[]): Uint8Array {
  const out = new Uint8Array(parts[0]?.mask.length ?? 0)
  for (const p of parts) for (let i = 0; i < out.length; i++) out[i] = p.keep ? Math.max(out[i]!, p.mask[i]!) : Math.min(out[i]!, 255 - p.mask[i]!)
  return out
}

/**
 * Clears background that the model kept inside the outline, such as the gap between trouser legs. It learns the
 * background's colours from outside the mask, and only clears sizeable areas that reach the edge of the garment.
 * When the garment itself is close to the background colour it changes nothing, since it could eat into the cloth.
 */
export function clearGaps(px: Uint8ClampedArray, mask: Uint8Array, w: number, h: number): Uint8Array {
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / 90000))), gw = Math.floor(w / step), gh = Math.floor(h / step), n = gw * gh
  const L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), on = new Uint8Array(n)
  for (let y = 0, g = 0; y < gh; y++) for (let x = 0; x < gw; x++, g++) {
    const i = y * step * w + x * step, c = rgbToLab(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!)
    L[g] = c.L; A[g] = c.a; B[g] = c.b; on[g] = mask[i]! > 128 ? 1 : 0
  }
  // Background colours: a coarse histogram of what lies within reach of the garment, but outside it.
  const near = new Uint8Array(n), reach = Math.round(gw * 0.12)
  for (let y = 0; y < gh; y++) { let last = -1e9; for (let x = 0; x < gw; x++) { const g = y * gw + x; if (on[g]) last = x; else if (x - last < reach) near[g] = 1 } last = 1e9; for (let x = gw - 1; x >= 0; x--) { const g = y * gw + x; if (on[g]) last = x; else if (last - x < reach) near[g] = 1 } }
  const bins = new Map<string, { L: number; a: number; b: number; n: number }>()
  let outside = 0, inside = 0
  for (let g = 0; g < n; g++) { if (on[g]) inside++; if (!near[g]) continue; outside++; const k = `${Math.round(L[g]! / 0.07)},${Math.round(A[g]! / 0.03)},${Math.round(B[g]! / 0.03)}`, b = bins.get(k) ?? { L: 0, a: 0, b: 0, n: 0 }; b.L += L[g]!; b.a += A[g]!; b.b += B[g]!; b.n++; bins.set(k, b) }
  if (!outside || !inside) return mask
  const back = [...bins.values()].filter((b) => b.n > outside * 0.03).sort((a, b) => b.n - a.n).slice(0, 12).map((b) => ({ L: b.L / b.n, a: b.a / b.n, b: b.b / b.n }))
  const like = new Uint8Array(n)
  let same = 0, alike = 0
  for (let g = 0; g < n; g++) {
    if (!on[g]) continue
    const d = Math.min(...back.map((c) => Math.hypot(0.8 * (L[g]! - c.L), 1.6 * (A[g]! - c.a), 1.6 * (B[g]! - c.b))))
    if (d < 0.055) { like[g] = 1; same++ } else if (d < 0.13) alike++
  }
  if (!same || same > inside * 0.3 || alike > (inside - same) * 0.3) return mask
  const cut = new Uint8Array(n), seen = new Uint8Array(n)
  for (let g = 0; g < n; g++) {
    if (!like[g] || seen[g]) continue
    const area = [g]; let edge = 0
    seen[g] = 1
    for (let k = 0; k < area.length; k++) {
      const c = area[k]!, x = c % gw, y = (c / gw) | 0
      for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (i < 0 || j < 0 || i >= gw || j >= gh) continue
        const o = j * gw + i
        if (!on[o]) edge++
        if (like[o] && !seen[o]) { seen[o] = 1; area.push(o) }
      }
    }
    if (edge > 2 && area.length > inside * 0.008) for (const c of area) cut[c] = 1
  }
  if (!cut.some(Boolean)) return mask
  // Rough floors leave specks behind. Beside a cleared area, a cell stays only if most of its neighbours do.
  for (let pass = 0; pass < 3; pass++) {
    const was = cut.slice(), R = 3
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const g = y * gw + x
      if (!on[g] || was[g]) continue
      let kept = 0, gone = 0, all = 0
      for (let j = Math.max(0, y - R); j <= Math.min(gh - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(gw - 1, x + R); i++) { const o = j * gw + i; all++; if (was[o]) gone++; else if (on[o]) kept++ }
      if (gone > all * 0.2 && kept < all * 0.5) cut[g] = 1
    }
  }
  // Back to full size, with a one-cell soft edge.
  const out = new Uint8Array(mask)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!out[i]) continue
    const fx = Math.min(gw - 1, Math.max(0, x / step - 0.5)), fy = Math.min(gh - 1, Math.max(0, y / step - 0.5)), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), u = fx - x0, v = fy - y0
    const c = (cut[y0 * gw + x0]! * (1 - u) + cut[y0 * gw + x1]! * u) * (1 - v) + (cut[y1 * gw + x0]! * (1 - u) + cut[y1 * gw + x1]! * u) * v
    if (c > 0) out[i] = Math.round(out[i]! * Math.max(0, 1 - c * 1.5))
  }
  return out
}

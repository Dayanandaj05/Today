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

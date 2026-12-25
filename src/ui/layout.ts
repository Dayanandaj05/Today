import { distance, main, toLab } from '../engine/colour'
import type { Item, Outfit, Slot } from '../engine/types'

/** All numbers are percent of the stage. */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Box extends Rect { slot: Slot; item: Item; z: number; /** The block this garment stands on, used by photos that were never cut out */ home?: number }
type R = [x: number, y: number, w: number, h: number]
interface Template { blocks: R[]; place: Partial<Record<Slot, [...R, z: number, home: number]>>; spots: R[] }

const T: Record<'a' | 'b' | 'full' | 'layered' | 'fullLayered', Template> = {
  a: {
    blocks: [[0, 0, 64, 66], [0, 66, 64, 34], [64, 0, 36, 100]],
    place: { top: [2, 4, 62, 60, 3, 0], bottom: [52, 30, 43, 60, 2, 2], footwear: [13, 69, 30, 28, 4, 1] },
    spots: [[68, 4, 29, 23], [44, 71, 13, 24], [2, 71, 10, 24], [86, 24, 12, 12]],
  },
  b: {
    blocks: [[0, 0, 100, 54], [0, 54, 58, 46], [58, 54, 42, 46]],
    place: { top: [24, 4, 70, 48, 3, 0], bottom: [6, 35, 44, 60, 2, 1], footwear: [59, 64, 38, 31, 4, 2] },
    spots: [[2, 4, 23, 27], [82, 40, 16, 22], [50, 57, 12, 16], [2, 28, 12, 10]],
  },
  full: {
    blocks: [[0, 0, 70, 100], [70, 0, 30, 56], [70, 56, 30, 44]],
    place: { onepiece: [6, 4, 60, 90, 2, 0], drape: [4, 6, 60, 82, 2, 0], blouse: [56, 6, 42, 32, 3, 1], footwear: [56, 65, 40, 29, 4, 2] },
    spots: [[70, 6, 28, 25], [71, 34, 26, 20], [4, 80, 16, 16], [42, 82, 13, 14]],
  },
  layered: {
    blocks: [[0, 0, 50, 55], [50, 0, 50, 42], [0, 55, 50, 45], [50, 42, 50, 58]],
    place: { layer: [1, 5, 50, 47, 1, 0], top: [47, 3, 51, 39, 3, 1], bottom: [54, 37, 42, 59, 2, 3], footwear: [4, 68, 34, 27, 4, 2] },
    spots: [[34, 55, 19, 20], [3, 55, 14, 15], [39, 78, 14, 18], [88, 38, 11, 14]],
  },
  fullLayered: {
    blocks: [[0, 0, 56, 100], [56, 0, 44, 58], [56, 58, 44, 42]],
    place: { onepiece: [2, 5, 52, 86, 2, 0], drape: [2, 8, 50, 64, 2, 0], blouse: [5, 70, 34, 26, 3, 0], layer: [50, 5, 48, 50, 3, 1], footwear: [57, 66, 38, 28, 4, 2] },
    spots: [[42, 76, 17, 20], [84, 56, 14, 14], [2, 84, 14, 14], [40, 58, 12, 14]],
  },
}
const EXTRAS: Slot[] = ['bag', 'scarf', 'headwear', 'jewellery', 'neckwear', 'belt']
/** Short pieces take less of their place, so shorts never look as long as trousers. */
const LENGTH: Partial<Record<string, number>> = { shorts: 0.62, 'sport-shorts': 0.62, 'mini-skirt': 0.62, skirt: 0.78, tank: 0.82, 'sport-tank': 0.82, tshirt: 0.86, polo: 0.86, 'sport-top': 0.86, choli: 0.62, 'saree-blouse': 0.9, dress: 0.92 }

export function layoutOutfit(items: Partial<Record<Slot, Item>>, id = ''): { blocks: Rect[]; boxes: Box[] } {
  const full = !!(items.onepiece ?? items.drape), layer = !!items.layer
  let sum = 0
  for (const c of id) sum = (sum * 31 + c.charCodeAt(0)) >>> 0
  const tpl = T[full ? (layer ? 'fullLayered' : 'full') : layer ? 'layered' : sum % 2 ? 'b' : 'a'], boxes: Box[] = []
  for (const [slot, p] of Object.entries(tpl.place) as [Slot, [...R, number, number]][]) {
    const item = items[slot]
    if (!item) continue
    const k = LENGTH[item.typeId] ?? 1, [x, y, w, h, z, home] = p
    // Shrink towards the top middle: clothes hang from the shoulder or the waist.
    boxes.push({ slot, item, x: x + (w * (1 - k)) / 2, y, w: w * k, h: h * k, z, home })
  }
  EXTRAS.filter((s) => items[s]).slice(0, tpl.spots.length).forEach((slot, i) => { const [x, y, w, h] = tpl.spots[i]!; boxes.push({ slot, item: items[slot]!, x, y, w, h, z: 5 }) })
  return { blocks: tpl.blocks.map(([x, y, w, h]) => ({ x, y, w, h })), boxes }
}

const over = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const touching = (a: Rect, b: Rect) => over({ x: a.x - 0.5, y: a.y - 0.5, w: a.w + 1, h: a.h + 1 }, b) > 5

/** Chooses which colour goes on which block, so that no garment stands on something close to its own colour. */
export function paintBlocks(blocks: Rect[], boxes: Box[], colours: string[]): string[] {
  if (!colours.length) return blocks.map(() => 'var(--tile)')
  const weight = boxes.map((b) => blocks.map((k) => over(b, k) / (b.w * b.h))), light = colours.map((c) => toLab(c).L)
  const apart = colours.map((c) => boxes.map((b) => distance(c, main(b.item))))
  let best: number[] = blocks.map((_, i) => i % colours.length), rank = -Infinity
  const need = Math.min(colours.length, blocks.length), at: number[] = []
  const walk = (i: number) => {
    if (i < blocks.length) { for (let c = 0; c < colours.length; c++) { at[i] = c; walk(i + 1) } return }
    let s = new Set(at).size === need ? 0 : -1, worst = 1
    boxes.forEach((_, b) => blocks.forEach((_, k) => { const w = weight[b]![k]!; if (w < 0.12) return; const d = apart[at[k]!]![b]!; s += 0.35 * w * Math.min(d, 0.5); if (w > 0.3) worst = Math.min(worst, d) }))
    s += 2.2 * Math.min(worst, 0.3)
    // Neighbours of one colour would melt together. A light colour on the largest block keeps the page airy.
    blocks.forEach((a, i) => blocks.forEach((b, j) => { if (j > i && at[i] === at[j] && touching(a, b)) s -= 0.25 }))
    s += 0.06 * light[at[0]!]!
    if (s > rank) { rank = s; best = [...at] }
  }
  walk(0)
  return best.map((c) => colours[c]!)
}
/** After a swap the outfit keeps the arrangement it had, so only the swapped piece moves. */
const seeds = new Map<string, string>()
export const keepLayout = (from: string, to: string) => { seeds.set(to, seeds.get(from) ?? from) }
export const stageOf = (o: Pick<Outfit, 'items' | 'wada'> & { id?: string }) => {
  const id = o.id ?? Object.values(o.items).map((i) => i.id).join(), l = layoutOutfit(o.items, seeds.get(id) ?? id)
  return { ...l, paint: paintBlocks(l.blocks, l.boxes, o.wada?.colours.map((c) => c.hex) ?? []) }
}

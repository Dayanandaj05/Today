import type { Item, Slot } from '../engine/types'
export interface Box { slot: Slot; item: Item; x: number; y: number; w: number; h: number; z: number }

/** Flat-lay positions in percent of a 4:5 plate. Order is the order you would put things on. */
export function layoutOutfit(items: Partial<Record<Slot, Item>>): Box[] {
  const layer = !!items.layer, full = items.onepiece ?? items.drape, extras = !!(items.bag || items.jewellery || items.scarf || items.headwear || items.belt || items.neckwear || items.footwear)
  const cx = extras ? (layer ? 52 : 36) : layer ? 58 : 50
  const at = (slot: Slot, x: number, y: number, w: number, h: number, z: number): Box | false => !!items[slot] && { slot, item: items[slot], x, y, w, h, z }
  const right = 74, rows: (Box | false)[] = [
    at('bottom', cx - 21, 43, 42, 54, 2),
    at('top', cx - 25, 3, 50, 44, 3),
    at('onepiece', layer ? 25 : extras ? 1 : 12, layer ? 6 : 2, layer ? 50 : extras ? 70 : 76, layer ? 90 : 95, 3),
    at('drape', layer ? 25 : 2, 5, layer ? 48 : 64, 91, 3),
    at('blouse', items.layer ? 74 : 66, 4, 25, 20, 4),
    at('layer', 0, full ? 4 : 6, full ? 34 : 40, 47, full ? 2 : 1),
    at('footwear', right - 4, 78, 28, 18, 5),
    at('bag', right - 1, 53, 23, 23, 4),
    at('headwear', right + 1, items.blouse ? 26 : 5, 20, 20, 4),
    at('scarf', items.headwear || items.blouse ? 4 : right + 1, items.headwear || items.blouse ? (layer ? 56 : 62) : 5, 20, 32, 4),
    at('neckwear', right - 1, 25, 9, 27, 4),
    at('jewellery', right + 11, 30, 11, 19, 4),
    at('belt', layer ? 5 : right + 2, layer ? 58 : 36, layer ? 22 : 18, 14, 3),
  ]
  return rows.filter((b): b is Box => !!b)
}

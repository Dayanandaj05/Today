import { addDays } from '../lib/dates'
import { generateOutfits, outfitKey, typeOf, type Context } from './outfit'
import type { DressCode, Item, Outfit, Slot, Weather } from './types'

const MAIN: Slot[] = ['top', 'onepiece', 'drape', 'bottom']
export const mainsOf = (o: Outfit) => MAIN.flatMap((s) => (o.items[s] ? [o.items[s]] : []))

export interface PlannedDay { date: string; code: DressCode; outfit?: Outfit; repeats: boolean }
/** Fills days in order. Main pieces are not repeated while an alternative exists; when one must be, the day says so. */
export function planWeek(items: Item[], start: string, days: { code: DressCode; keep?: string[] }[], ctx: Omit<Context, 'code'>): PlannedDay[] {
  const used = new Set<string>(days.flatMap((d) => d.keep ?? []).filter((id) => { const i = items.find((x) => x.id === id); return i && MAIN.includes(typeOf(i, ctx.types).slot) }))
  return days.map((d, n) => {
    const date = addDays(start, n)
    if (d.keep) return { date, code: d.code, repeats: false }
    const isMain = (i: Item) => MAIN.includes(typeOf(i, ctx.types).slot)
    const fresh = generateOutfits(items.filter((i) => !used.has(i.id)), { ...ctx, code: d.code }, 1)[0]
    // Second choice: allow bottoms again but keep tops, one-pieces and sarees fresh.
    const half = fresh ?? generateOutfits(items.filter((i) => !used.has(i.id) || typeOf(i, ctx.types).slot === 'bottom'), { ...ctx, code: d.code }, 1)[0]
    const outfit = half ?? generateOutfits(items, { ...ctx, code: d.code }, 1)[0]
    if (outfit) for (const i of Object.values(outfit.items)) if (isMain(i)) used.add(i.id)
    return { date, code: d.code, outfit, repeats: !fresh && !!outfit }
  })
}

export interface Packing { days: { code: DressCode; outfit?: Outfit }[]; pack: Item[] }
/** Reuses bottoms, shoes and layers across days, and keeps every day's outfit different. */
export function packTrip(items: Item[], occasions: DressCode[], weather: Weather, ctx: Omit<Context, 'code' | 'weather'>): Packing {
  const packed = new Map<string, Item>(), seen = new Set<string>()
  const days = occasions.map((code) => {
    const options = generateOutfits(items, { ...ctx, code, weather }, 24)
    let best: Outfit | undefined, rank = -9
    for (const o of options) {
      const all = Object.values(o.items), key = outfitKey(mainsOf(o))
      const fresh = all.filter((i) => !packed.has(i.id)).length
      const topAgain = (['top', 'onepiece', 'drape'] as Slot[]).some((s) => o.items[s] && packed.has(o.items[s].id))
      const r = o.score - fresh * 0.07 - (seen.has(key) ? 1 : 0) - (topAgain ? 0.2 : 0)
      if (r > rank) { rank = r; best = o }
    }
    if (best) { seen.add(outfitKey(mainsOf(best))); for (const i of Object.values(best.items)) packed.set(i.id, i) }
    return { code, outfit: best }
  })
  return { days, pack: [...packed.values()] }
}

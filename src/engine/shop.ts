import { CURRENCIES, STRUCTURES, TYPES } from '../data/taxonomy'
import { colourName, distance, main, toLab } from './colour'
import { armsOf, canPair, colourScore, countOutfits, fitsCode, legsOf, listCores, mainSlots, missingRequired, patternScore, typeOf, type TypeMap } from './outfit'
import type { DressCode, GarmentType, Item, Msg, Preferences, Slot } from './types'

const MAINS = new Set<Slot>(['top', 'bottom', 'onepiece', 'drape', 'blouse'])

export function nearDuplicates(item: Item, wardrobe: Item[], types: TypeMap): Item[] {
  const t = typeOf(item, types)
  return wardrobe
    .filter((o) => o.id !== item.id && o.status === 'owned' && typeOf(o, types).slot === t.slot)
    .filter((o) => (o.typeId === item.typeId || typeOf(o, types).shape === t.shape) && distance(main(o), main(item)) < 0.075 && (o.pattern === 'plain') === (item.pattern === 'plain'))
    .sort((a, b) => distance(main(a), main(item)) - distance(main(b), main(item)))
}

export interface BuyResult {
  verdict: 'buy' | 'maybe' | 'skip'
  score: number
  matches: Item[]
  unlocked: { code: DressCode; before: number; after: number }[]
  totalUnlocked: number
  /** Main pieces of the best new outfits, each with the dress code it works for */
  outfits: { mains: Item[]; code: DressCode }[]
  duplicates: Item[]
  costPerWear?: number
  reasons: Msg[]
}

export function buyCheck(item: Item, all: Item[], codes: DressCode[], prefs: Preferences, types: TypeMap, wearsPerMonth: number, months = 24): BuyResult {
  const owned = all.filter((i) => i.status === 'owned' && i.id !== item.id), slot = typeOf(item, types).slot
  const candidate: Item = { ...item, status: 'owned' }
  /** Could these two be worn at once? A top never goes with a dress, however well the colours match. */
  const together = (o: Item) => {
    const s = typeOf(o, types).slot
    if (s === slot) return false
    if (!MAINS.has(slot)) return true
    return STRUCTURES.some((st) => st.main.length > 1 && ((mainSlots(candidate, types).includes(st.main[0]!) && mainSlots(o, types).includes(st.main[1]!)) || (mainSlots(o, types).includes(st.main[0]!) && mainSlots(candidate, types).includes(st.main[1]!)))) && canPair(candidate, o, types) || (slot === 'onepiece' && (s === 'layer' || s === 'footwear'))
  }
  // Partners are pieces worn in other slots. Score by the best few, since nobody wears it with everything.
  const partners = owned
    .filter(together)
    .filter((o) => codes.some((c) => fitsCode(o, c, types) && fitsCode(candidate, c, types)))
    .map((o) => ({ o, s: 0.75 * colourScore([candidate, o], types).score + 0.25 * patternScore([candidate, o]) }))
    .sort((a, b) => b.s - a.s)
  const good = partners.filter((p) => p.s >= 0.66)
  const best = partners.slice(0, 5)
  const quality = best.length ? best.reduce((n, p) => n + p.s, 0) / best.length : 0.5
  const breadth = Math.min(1, good.length / Math.max(3, Math.min(8, partners.length || 3)))
  const unlocked = codes
    .map((code) => ({ code, before: countOutfits(owned, code, prefs, types), after: countOutfits([...owned, candidate], code, prefs, types) }))
    .filter((u) => u.after > u.before)
  const seen = new Set<string>(), fresh: { mains: Item[]; code: DressCode; s: number }[] = []
  for (const c of codes) if (!missingRequired([...owned, candidate], c, prefs, types).length) for (const m of listCores([...owned, candidate], c, prefs, types, candidate)) { const k = m.map((i) => i.id).join('+'); if (!seen.has(k)) fresh.push({ mains: m, code: c, s: colourScore(m, types).score }); seen.add(k) }
  const duplicates = nearDuplicates(candidate, owned, types)
  const hated = prefs.hated.some((h) => distance(h, main(item)) < 0.12), fabric = prefs.avoidFabrics.includes(item.fabric)
  const uncovered = (slot === 'bottom' || slot === 'onepiece') && legsOf(item, types) < prefs.minLegs || slot === 'onepiece' && armsOf(item, types) < prefs.minArms
  let score = 100 * (0.55 * quality + 0.45 * breadth)
  score -= Math.min(30, duplicates.length * 18)
  if (hated) score -= 25
  if (fabric) score -= 35
  if (uncovered) score -= 15
  const over = item.price !== undefined && prefs.budget > 0 && item.price > prefs.budget
  if (over) score -= 15
  score = Math.round(Math.max(0, Math.min(100, score)))
  const reasons: Msg[] = []
  if (!owned.length) reasons.push({ text: 'Your wardrobe is empty, so there is nothing to compare this with yet.' })
  else if (good.length) reasons.push({ text: 'Goes well with {n} of your other pieces.', one: 'Goes well with one of your other pieces.', params: { n: good.length } })
  else reasons.push({ text: 'Few of your pieces go with it in colour and pattern.' })
  if (MAINS.has(slot)) reasons.push(seen.size ? { text: 'Makes {n} new outfits with what you own.', one: 'Makes one new outfit with what you own.', params: { n: seen.size } } : { text: 'Makes no new outfits with what you own yet.' })
  if (duplicates.length) reasons.push({ text: 'Very close to {a}, which you already own.', params: { a: duplicates[0]!.name } })
  if (fabric) reasons.push({ text: 'You asked to avoid {fabric}.', params: { fabric: item.fabric } })
  if (hated) reasons.push({ text: 'It is close to a colour you said you dislike.' })
  if (uncovered) reasons.push({ text: 'It has less coverage than you prefer, so it would need layering.' })
  if (over) reasons.push({ text: 'It costs more than the budget you set.' })
  const wears = wearsPerMonth * months
  const verdict = !owned.length ? 'maybe' : fabric || score < 45 ? 'skip' : score >= 68 && !hated && !over && !duplicates.length && (!MAINS.has(slot) || seen.size > 0) ? 'buy' : 'maybe'
  return { verdict, score, matches: good.slice(0, 6).map((p) => p.o), unlocked, totalUnlocked: seen.size, outfits: fresh.sort((a, b) => b.s - a.s).slice(0, 8), duplicates, reasons, costPerWear: item.price !== undefined && wears > 0 ? item.price / wears : undefined }
}

// ---- Gap planner ----
export interface GapTarget { codeId: string; count: number }
export interface GapPick { item: Item; type: GarmentType; colourName: string; price: number; gains: Record<string, number>; requiredFor: string[] }
export interface GapPlan {
  picks: GapPick[]
  before: Record<string, number>
  after: Record<string, number>
  spent: number
  reached: boolean
  stoppedBy?: 'budget' | 'limit'
}
export type PriceFor = (type: GarmentType) => number

const COLOURS = ['#fafafa', '#1b2545', '#141414', '#85888b', '#d8c3a0', '#93c5e8', '#6b1a24', '#6b6b2c', '#6d4529', '#17757a', '#c9981f', '#c08488']
const SHOE_COLOURS = ['#141414', '#6d4529', '#fafafa']

export const defaultPrice = (currency: string): PriceFor => {
  const rate = CURRENCIES[currency] ?? 1, step = rate >= 100 ? 500 : rate >= 20 ? 50 : 5
  return (t) => Math.max(step, Math.round((t.price * rate) / step) * step)
}

function candidates(groups: string[], codes: DressCode[], prefs: Preferences, types: TypeMap): Item[] {
  const out: Item[] = []
  for (const t of [...TYPES, ...[...types.values()].filter((x) => x.custom)]) {
    if (!groups.includes(t.group) && !t.custom) continue
    if (!MAINS.has(t.slot) && !codes.some((c) => c.requires.includes(t.slot))) continue
    for (const hex of t.slot === 'footwear' ? SHOE_COLOURS : t.tags?.includes('denim') ? ['#2f4668', '#141414'] : COLOURS) {
      if (prefs.hated.some((h) => distance(h, hex) < 0.12)) continue
      const tags = codes.some((c) => c.onlyTags.includes('uniform')) ? ['uniform'] : []
      const item: Item = {
        id: `new:${t.id}:${hex}`, profileId: '', name: `${colourName(hex)} ${t.label.toLowerCase()}`, typeId: t.id, colours: [{ hex, share: 1 }], pattern: 'plain',
        fabric: t.tags?.includes('denim') ? 'Denim' : 'Cotton', fit: t.slot === 'blouse' ? 'fitted' : prefs.fit === 'any' ? 'regular' : prefs.fit,
        formality: t.formality, warmth: t.warmth, tags, laundry: 'clean', status: 'owned', createdAt: 0,
      }
      if (prefs.avoidFabrics.includes(item.fabric)) item.fabric = 'Other'
      if (codes.some((c) => fitsCode(item, c, types))) out.push(item)
    }
  }
  return out
}

interface Node { picks: Item[]; got: number[]; spent: number; love: number }

/**
 * Beam search for the fewest purchases that reach every target. Keeps the most promising partial plans at each
 * step, so it is close to the minimum but not proven to be it.
 */
export function planGaps(all: Item[], targets: GapTarget[], allCodes: DressCode[], prefs: Preferences, groups: string[], types: TypeMap, budget: number, priceFor: PriceFor, maxPicks = 10): GapPlan {
  const goals = targets.filter((t) => t.count > 0).map((t) => ({ ...t, code: allCodes.find((c) => c.id === t.codeId)! })).filter((t) => t.code)
  const codes = goals.map((g) => g.code), owned = all.filter((i) => i.status === 'owned')
  const pool = candidates(groups, codes, prefs, types)
  const price = new Map(pool.map((i) => [i.id, priceFor(typeOf(i, types))]))
  const love = new Map(pool.map((i) => [i.id, prefs.loved.some((h) => distance(h, main(i)) < 0.12) ? 1 : 0]))
  const layersOwned = owned.filter((i) => typeOf(i, types).slot === 'layer')
  const memo = new Map<string, number>()
  // How many new outfits `i` makes with one other piece, or alone.
  const pair = (i: Item, o: Item | null, g: number) => {
    const key = `${g}|${i.id}|${o?.id ?? ''}`
    let v = memo.get(key)
    if (v === undefined) memo.set(key, (v = listCores(o ? [i, o] : [i], codes[g]!, prefs, types, i).length ? 1 : withLayer(i, o, g)))
    return v
  }
  // coreWorks needs to see owned layers when arms have to be covered.
  const withLayer = (i: Item, o: Item | null, g: number) => (layersOwned.length && listCores([i, ...(o ? [o] : []), ...layersOwned], codes[g]!, prefs, types, i).some((m) => !o || m.includes(o)) ? 1 : 0)
  const ownGain = new Map<string, number>()
  const gain = (i: Item, picks: Item[], g: number) => {
    const key = `${g}|${i.id}`, alone = pair(i, null, g)
    let base = ownGain.get(key)
    if (base === undefined) {
      base = alone
      if (!alone) for (const o of owned) if (MAINS.has(typeOf(o, types).slot)) base += pair(i, o, g)
      ownGain.set(key, base)
    }
    return alone ? base : base + picks.reduce((n, o) => n + pair(i, o, g), 0)
  }
  const missing = (picks: Item[], g: number) => missingRequired([...owned, ...picks], codes[g]!, prefs, types)
  const progress = (n: Node) => goals.reduce((s, g, k) => s + Math.min(g.count, n.got[k]!) - missing(n.picks, k).length * 1.5, 0)
  const done = (n: Node) => goals.every((g, k) => n.got[k]! >= g.count && !missing(n.picks, k).length)
  // Potential: pieces that make nothing yet but complete a missing half are still worth exploring.
  const potential = (n: Node) => {
    const slots = new Set([...owned, ...n.picks].map((i) => typeOf(i, types).slot))
    return ['top', 'bottom', 'drape', 'blouse'].filter((s) => slots.has(s as Slot)).length * 0.4
  }
  const start: Node = { picks: [], got: goals.map((g) => listCores(owned, g.code, prefs, types).length), spent: 0, love: 0 }
  let beam = [start], best = start, stoppedBy: GapPlan['stoppedBy'], hitBudget = false
  const value = (n: Node) => progress(n) + potential(n) + n.love * 0.05 - n.spent / Math.max(1, budget || 1e9) * 0.5 + tie(n)
  // Prefer light tops over dark bottoms when all else is equal: they are the easiest to combine.
  const tie = (n: Node) => n.picks.reduce((s, i) => { const l = toLab(main(i)).L, sl = typeOf(i, types).slot; return s + (sl === 'top' ? l : sl === 'bottom' || sl === 'footwear' ? 1 - l : 0) * 0.02 }, 0)
  if (!done(start) && goals.length) {
    for (let depth = 0; depth < maxPicks; depth++) {
      const next: { n: Node; v: number }[] = [], seen = new Set<string>()
      for (const n of beam) for (const c of pool) {
        if (n.picks.includes(c)) continue
        const cost = price.get(c.id)!
        if (budget > 0 && n.spent + cost > budget) { hitBudget = true; continue }
        const key = [...n.picks, c].map((i) => i.id).sort().join()
        if (seen.has(key)) continue
        seen.add(key)
        const m: Node = { picks: [...n.picks, c], got: n.got.map((x, g) => x + gain(c, n.picks, g)), spent: n.spent + cost, love: n.love + love.get(c.id)! }
        next.push({ n: m, v: value(m) })
      }
      if (!next.length) break
      next.sort((a, b) => b.v - a.v)
      // Keep variety in the beam: no more than three plans ending in the same garment type.
      const per = new Map<string, number>()
      beam = []
      for (const x of next) {
        const k = x.n.picks.at(-1)!.typeId, c = per.get(k) ?? 0
        if (c >= 3) continue
        per.set(k, c + 1)
        beam.push(x.n)
        if (beam.length >= 12) break
      }
      const finished = beam.filter(done)
      if (finished.length) { best = finished.sort((a, b) => a.spent - b.spent)[0]!; break }
      if (progress(beam[0]!) > progress(best)) best = beam[0]!
    }
    if (!done(best)) stoppedBy = hitBudget ? 'budget' : 'limit'
  }
  return { ...order(best.picks), stoppedBy, reached: done(best) }

  /** Buy the most useful thing first, and drop anything that turned out not to help. */
  function order(picks: Item[]) {
    const totals = (items: Item[]) => goals.map((g) => countOutfits([...owned, ...items], g.code, prefs, types))
    const useful = (t: number[]) => t.reduce((s, x, k) => s + Math.min(x, goals[k]!.count), 0)
    let left = [...picks]
    for (const p of picks) { const without = left.filter((x) => x !== p); if (useful(totals(without)) >= useful(totals(left))) left = without }
    const chosen: Item[] = [], out: GapPick[] = [], ids = (t: number[]) => Object.fromEntries(goals.map((g, k) => [g.codeId, t[k]!]))
    const before = totals([])
    let current = before
    while (left.length) {
      let at = 0, rank = -Infinity
      left.forEach((p, i) => {
        const t = totals([...chosen, p]), fills = goals.reduce((s, _, k) => s + missing(chosen, k).length - missing([...chosen, p], k).length, 0)
        const r = useful(t) + fills * 0.5 + goals.reduce((s, _, k) => s + gain(p, chosen, k), 0) * 0.01
        if (r > rank) { rank = r; at = i }
      })
      const [p] = left.splice(at, 1), requiredFor = goals.filter((_, k) => missing(chosen, k).length > missing([...chosen, p!], k).length).map((g) => g.codeId)
      chosen.push(p!)
      const t = totals(chosen)
      out.push({ item: p!, type: typeOf(p!, types), colourName: colourName(main(p!)), price: price.get(p!.id)!, gains: ids(t.map((x, k) => x - current[k]!)), requiredFor })
      current = t
    }
    return { picks: out, before: ids(before), after: ids(current), spent: out.reduce((s, p) => s + p.price, 0) }
  }
}

import { COUNT_THRESHOLD, PAIR_RULES, REST_DAYS, SCAN_WEIGHT, WEIGHTS, type Selector } from '../data/rules'
import { PATTERNS, STRUCTURES, TYPES } from '../data/taxonomy'
import { chroma, colourName, comboFor, distance, harmony, hue, isDenim, isNeutral, main, matchWada, toLab, type Swatch } from './colour'
import type { DressCode, Feedback, GarmentType, Item, Msg, Outfit, Preferences, Relaxed, Scan, Scores, Slot, Weather } from './types'

export type TypeMap = Map<string, GarmentType>
export const typeMap = (custom: GarmentType[] = []): TypeMap => new Map([...TYPES, ...custom].map((t) => [t.id, t]))

export interface Context {
  types: TypeMap
  code: DressCode
  weather: Weather
  prefs: Preferences
  scan?: Scan
  /** Days since each item was last worn */
  recent?: Map<string, number>
  feedback?: Feedback[]
  /** Item ids that must appear */
  locks?: string[]
  /** Outfit ids to leave out, used by shuffle */
  exclude?: Set<string>
  seed?: number
  now?: number
}

const LOUD = Object.fromEntries(PATTERNS.map((p) => [p.id, p.loud])) as Record<string, number>
const ACCESSORIES = new Set<Slot>(['bag', 'belt', 'jewellery', 'neckwear', 'scarf', 'headwear'])
const fallback: GarmentType = { id: '?', label: 'Item', group: 'everyday', slot: 'top', shape: 'tee', formality: 3, warmth: 0, price: 30 }

export const typeOf = (item: Item, types: TypeMap) => types.get(item.typeId) ?? fallback
export const tagsOf = (item: Item, types: TypeMap) => [...(typeOf(item, types).tags ?? []), ...item.tags]
export const armsOf = (item: Item, types: TypeMap) => item.arms ?? typeOf(item, types).arms ?? 0
export const legsOf = (item: Item, types: TypeMap) => item.legs ?? typeOf(item, types).legs ?? 0
export const outfitKey = (items: Item[]) => items.map((i) => i.id).sort().join('+')

const matches = (s: Selector, item: Item, types: TypeMap) =>
  (!s.tag || tagsOf(item, types).includes(s.tag)) && (!s.shapes || s.shapes.includes(typeOf(item, types).shape)) && (!s.fit || item.fit === s.fit)

export function canPair(a: Item, b: Item, types: TypeMap): boolean {
  for (const [x, y] of [[a, b], [b, a]] as const)
    for (const r of PAIR_RULES) {
      if (!matches(r.when, x, types)) continue
      if (r.needs && !r.needs.some((s) => matches(s, y, types))) return false
      if (r.not?.some((s) => matches(s, y, types))) return false
    }
  return true
}

/** Does this item follow the dress code? `slack` widens the formality range. */
export function fitsCode(item: Item, code: DressCode, types: TypeMap, slack = 0): boolean {
  const t = typeOf(item, types), tags = tagsOf(item, types), accessory = ACCESSORIES.has(t.slot)
  // Faith and cultural headwear is welcome under every dress code.
  if (tags.includes('formal-ok')) return true
  if (code.avoidTypes.includes(item.typeId) || code.avoidTags.some((x) => tags.includes(x))) return false
  if (code.onlyTags.length && !accessory && !code.onlyTags.some((x) => tags.includes(x))) return false
  if (!accessory && LOUD[item.pattern]! > code.maxPattern) return false
  const s = slack + (accessory ? 1 : 0)
  return item.formality >= code.formality[0] - s && item.formality - (tags.includes('versatile') ? 1 : 0) <= code.formality[1] + s
}

/** The formality an item reads as here: versatile pieces lean one step down when that suits the code. */
const readsAs = (i: Item, centre: number, types: TypeMap) => (tagsOf(i, types).includes('versatile') && i.formality > centre ? Math.max(centre, i.formality - 1) : i.formality)

/** How much warmth an outfit should add up to at a temperature. */
export const warmthTarget = (t: number) => (t >= 28 ? 0 : t >= 22 ? 1 : t >= 16 ? 2.5 : t >= 9 ? 4 : t >= 2 ? 5.5 : 7)
const itemWeatherOk = (item: Item, w: Weather, types: TypeMap) =>
  !(w.tempC >= 28 && item.warmth >= 2) && !(w.tempC >= 22 && item.warmth >= 3) && !(w.rain && typeOf(item, types).slot === 'footwear' && tagsOf(item, types).includes('open')) && !(w.tempC < 8 && tagsOf(item, types).includes('shorts'))

const allowed = (item: Item, prefs: Preferences) => !prefs.avoidFabrics.includes(item.fabric)

/** Which main slots an item can fill. A fitted or cropped top also works as a saree blouse. */
export function mainSlots(item: Item, types: TypeMap): Slot[] {
  const t = typeOf(item, types), tags = tagsOf(item, types)
  return t.slot === 'top' && !tags.includes('long-top') && (item.fit === 'fitted' || tags.includes('crop')) ? ['top', 'blouse'] : [t.slot]
}

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const mean = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : 0)

function hash(s: string, seed: number) {
  let h = 2166136261 ^ seed
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

const swatchesOf = (items: Item[], types: TypeMap): Swatch[] => items.map((i) => ({ hex: main(i), itemId: i.id, free: isNeutral(main(i)) || isDenim(i, typeOf(i, types).tags) }))
const seen = (items: Item[], types: TypeMap) => items.filter((i) => !['bag', 'belt', 'jewellery'].includes(typeOf(i, types).slot))
export function colourScore(items: Item[], types: TypeMap) {
  const swatches = swatchesOf(items, types)
  const pairs: number[] = []
  for (let i = 0; i < swatches.length; i++)
    for (let j = i + 1; j < swatches.length; j++) {
      const a = swatches[i]!, b = swatches[j]!
      // Denim takes almost anything, like a neutral does.
      pairs.push(a.free !== b.free || (a.free && b.free) ? Math.max(0.68, harmony(a.hex, b.hex)) : harmony(a.hex, b.hex))
    }
  const base = pairs.length ? 0.5 * mean(pairs) + 0.5 * Math.min(...pairs) : 0.75
  const found = matchWada(swatches)
  if (!found) return { score: base }
  const chromatic = swatches.some((s) => !s.free)
  return { wada: found.match, score: Math.max(base, (chromatic ? 0.8 : 0.72) + (chromatic ? 0.2 : 0.1) * found.closeness) }
}

export function patternScore(items: Item[]): number {
  const loud = items.map((i) => LOUD[i.pattern] ?? 0).filter(Boolean).sort((a, b) => b - a)
  if (!loud.length) return 0.86
  if (loud.length === 1) return 1
  return loud[0]! + loud[1]! >= 5 ? 0.25 : loud[0]! + loud[1]! >= 3 ? 0.48 : 0.66
}

const fitScore = (mains: Item[], prefs: Preferences) => {
  const [a, b] = mains
  let s = 0.85
  if (a && b) s = a.fit === 'relaxed' && b.fit === 'relaxed' ? 0.72 : a.fit === 'fitted' && b.fit === 'fitted' ? 0.78 : a.fit !== b.fit ? 1 : 0.9
  return prefs.fit === 'any' ? s : 0.4 * s + 0.6 * mean(mains.map((i) => (i.fit === prefs.fit ? 1 : 0.45)))
}

function formalityScore(items: Item[], code: DressCode, types: TypeMap) {
  const centre = (code.formality[0] + code.formality[1]) / 2, f = items.map((i) => readsAs(i, centre, types))
  return clamp(1 - mean(f.map((x) => Math.abs(x - centre))) * 0.22 - Math.max(0, Math.max(...f) - Math.min(...f) - 1) * 0.25)
}

function weatherScore(items: Item[], w: Weather, types: TypeMap) {
  const total = items.reduce((n, i) => n + i.warmth, 0)
  const wet = w.rain ? (items.some((i) => tagsOf(i, types).includes('rain')) ? 0.1 : -0.1) : 0
  return clamp(1 - Math.abs(total - warmthTarget(w.tempC)) * 0.17 + wet)
}

/** Likes and rejects, fading over about four months. Pairs count more than single items. */
function learned(feedback: Feedback[] = [], now: number) {
  const item = new Map<string, number>(), pair = new Map<string, number>()
  for (const f of feedback) {
    const v = f.value * Math.exp(-(now - f.at) / 86400000 / 120)
    for (const a of f.itemIds) {
      item.set(a, (item.get(a) ?? 0) + v)
      for (const b of f.itemIds) if (a < b) pair.set(`${a}+${b}`, (pair.get(`${a}+${b}`) ?? 0) + v)
    }
  }
  return (items: Item[]) => {
    let s = 0
    for (const a of items) {
      s += 0.06 * Math.tanh(item.get(a.id) ?? 0)
      for (const b of items) if (a.id < b.id) s += 0.16 * Math.tanh(pair.get(`${a.id}+${b.id}`) ?? 0)
    }
    return Math.max(-0.4, Math.min(0.3, s))
  }
}

function itemPreference(i: Item, ctx: Context) {
  const hex = main(i), days = ctx.recent?.get(i.id), tags = tagsOf(i, ctx.types)
  let s = 0.6
  if (ctx.prefs.loved.some((h) => distance(h, hex) < 0.12)) s += 0.25
  if (ctx.prefs.hated.some((h) => distance(h, hex) < 0.12)) s -= 0.6
  if (ctx.prefs.comfort === 3 && (tags.includes('less-comfy') || i.fit === 'fitted')) s -= 0.2
  if (ctx.code.preferTags.some((x) => tags.includes(x))) s += 0.35
  s += days === undefined ? 0.1 : Math.min(0.1, days / 200)
  return s
}

/** Never more than SCAN_WEIGHT, and only ever a nudge between outfits that already work. */
function scanNudge(mains: Item[], scan?: Scan) {
  if (!scan) return 0
  let s = 0
  const top = mains[0]
  if (scan.undertone && scan.undertone.value !== 'neutral' && top && !isNeutral(main(top))) {
    const c = toLab(main(top)), h = hue(c), warm = h > 20 && h < 130
    if (chroma(c) > 0.05) s += (warm === (scan.undertone.value === 'warm') ? 0.5 : -0.5) * scan.undertone.confidence
  }
  if (scan.proportion && scan.proportion.value !== 'balanced' && mains[1]) {
    const tonal = Math.abs(toLab(main(mains[0]!)).L - toLab(main(mains[1])).L) < 0.22
    s += (tonal === (scan.proportion.value === 'longer-torso') ? 0.5 : -0.5) * scan.proportion.confidence
  }
  return SCAN_WEIGHT * Math.max(-1, Math.min(1, s))
}

export function scoreOutfit(items: Item[], mains: Item[], ctx: Context, learn = learned(ctx.feedback, ctx.now ?? Date.now())) {
  const visible = seen(items, ctx.types)
  const c = colourScore(visible, ctx.types)
  const scores: Scores = {
    colour: c.score,
    formality: formalityScore(visible.filter((i) => typeOf(i, ctx.types).slot !== 'headwear'), ctx.code, ctx.types),
    pattern: patternScore(visible),
    fit: fitScore(mains, ctx.prefs),
    preference: clamp(mean(items.map((i) => itemPreference(i, ctx)))),
    weather: weatherScore(items, ctx.weather, ctx.types),
  }
  const total = (Object.keys(WEIGHTS) as (keyof Scores)[]).reduce((n, k) => n + WEIGHTS[k] * scores[k], 0)
  return { scores, wada: c.wada, score: clamp(total + 0.35 * learn(items) + scanNudge(mains, ctx.scan)) }
}

const STAGES: Relaxed[][] = [[], ['recent'], ['recent', 'weather'], ['recent', 'weather', 'formality'], ['recent', 'weather', 'formality', 'laundry']]
const CAP = 34

export function generateOutfits(all: Item[], ctx: Context, count = 10): Outfit[] {
  const { types, code, weather, prefs, locks = [], seed = 0 } = ctx
  const owned = all.filter((i) => locks.includes(i.id) || (i.status === 'owned' && allowed(i, prefs)))
  const learn = learned(ctx.feedback, ctx.now ?? Date.now())
  for (const relaxed of STAGES) {
    const ok = (i: Item) => {
      if (locks.includes(i.id)) return true
      const slot = typeOf(i, types).slot
      return (relaxed.includes('laundry') || i.laundry === 'clean') &&
        fitsCode(i, code, types, relaxed.includes('formality') ? 1 : 0) &&
        (relaxed.includes('weather') || itemWeatherOk(i, weather, types)) &&
        (relaxed.includes('recent') || (ctx.recent?.get(i.id) ?? 999) >= (REST_DAYS[slot] ?? 0))
    }
    const pool = owned.filter(ok)
    const outfits = build(pool, relaxed, ctx, learn, seed)
    if (outfits.length) return diversify(outfits, count, types)
  }
  return []
}

function build(pool: Item[], relaxed: Relaxed[], ctx: Context, learn: (i: Item[]) => number, seed: number): Outfit[] {
  const { types, code, prefs, locks = [] } = ctx
  const lockedItems = pool.filter((i) => locks.includes(i.id))
  const solo = (i: Item) => itemPreference(i, ctx) - Math.abs(i.formality - (code.formality[0] + code.formality[1]) / 2) * 0.1 + learn([i]) + hash(i.id, seed) * 0.35
  const bySlot = new Map<Slot, Item[]>()
  for (const i of pool) for (const s of mainSlots(i, types)) bySlot.set(s, [...(bySlot.get(s) ?? []), i])
  const mainsAll = new Set(STRUCTURES.flatMap((s) => s.main))
  const lockedMain = lockedItems.filter((i) => mainsAll.has(typeOf(i, types).slot))
  const pick = (slot: Slot) => {
    const list = bySlot.get(slot) ?? [], held = list.filter((i) => locks.includes(i.id))
    if (held.length) return held
    return list.length <= CAP ? list : list.map((i) => [solo(i), i] as const).sort((a, b) => b[0] - a[0]).slice(0, CAP).map((x) => x[1])
  }
  const minLegs = Math.max(prefs.minLegs, code.minLegs), minArms = Math.max(prefs.minArms, code.minArms)
  const layers = bySlot.get('layer') ?? []
  const cores: { mains: Item[]; slots: Slot[]; rank: number }[] = []
  for (const st of STRUCTURES) {
    const lists = st.main.map(pick)
    for (const a of lists[0]!) for (const b of st.main.length > 1 ? lists[1]! : [undefined]) {
      const mains = b ? [a, b] : [a]
      if (a === b || lockedMain.some((l) => !mains.includes(l)) || (b && !canPair(a, b, types))) continue
      if (Math.max(...mains.map((i) => legsOf(i, types))) < minLegs) continue
      if (Math.max(...mains.map((i) => armsOf(i, types))) < minArms && !layers.some((l) => armsOf(l, types) >= minArms)) continue
      cores.push({ mains, slots: st.main, rank: scoreOutfit(mains, mains, ctx, learn).score + hash(outfitKey(mains), seed) * (seed ? 0.08 : 0.01) })
    }
  }
  cores.sort((a, b) => b.rank - a.rank)
  const out: Outfit[] = []
  for (const core of cores.slice(0, 48)) {
    const o = complete(core.mains, core.slots, bySlot, relaxed, ctx, learn)
    if (o && !ctx.exclude?.has(o.id)) { o.score = clamp(o.score + (seed ? hash(o.id, seed) * 0.05 : 0)); out.push(o) }
  }
  return out.sort((a, b) => b.score - a.score)
}

function complete(mains: Item[], slots: Slot[], bySlot: Map<Slot, Item[]>, relaxed: Relaxed[], ctx: Context, learn: (i: Item[]) => number): Outfit | null {
  const { types, code, weather, prefs, locks = [] } = ctx
  const items: Partial<Record<Slot, Item>> = {}
  slots.forEach((s, i) => { items[s] = mains[i] })
  const now = () => Object.values(items)
  const best = (slot: Slot, test: (i: Item) => boolean = () => true) => {
    const list = bySlot.get(slot) ?? [], held = list.find((i) => locks.includes(i.id))
    if (held) return held
    let top: Item | undefined, rank = -1
    for (const i of list) {
      if (!test(i)) continue
      const have = [...now(), i], r = scoreOutfit(have, mains, ctx, learn).score
      if (r > rank) { rank = r; top = i }
    }
    return top
  }
  const add = (slot: Slot, want: boolean, test?: (i: Item) => boolean) => {
    if (!want && !(bySlot.get(slot) ?? []).some((i) => locks.includes(i.id))) return
    const i = best(slot, test)
    if (i) items[slot] = i
  }
  const minArms = Math.max(prefs.minArms, code.minArms)
  const bare = Math.max(...mains.map((i) => armsOf(i, types))) < minArms
  const warmth = mains.reduce((n, i) => n + i.warmth, 0), cold = warmthTarget(weather.tempC) - warmth
  const tailored = code.formality[0] >= 4 && weather.tempC < 28 && slots[0] === 'top'
  const over = (i: Item) => mains.every((m) => canPair(m, i, types))
  add('layer', bare || cold >= 1.2 || tailored || weather.rain || code.requires.includes('layer'), (i) =>
    over(i) && (!bare || armsOf(i, types) >= minArms) && (bare || cold >= 1.2 || code.requires.includes('layer') || (tailored && tagsOf(i, types).includes('tailored')) || (weather.rain && tagsOf(i, types).includes('rain'))))
  add('footwear', true)
  add('headwear', prefs.coverHead, (i) => !!typeOf(i, types).head)
  const festive = mains.some((i) => tagsOf(i, types).includes('long-top') || typeOf(i, types).shape === 'lehenga')
  add('scarf', weather.tempC < 10 || festive, (i) => (weather.tempC < 10 ? i.warmth > 0 : i.typeId === 'dupatta'))
  const shirt = items.top && typeOf(items.top, types).shape === 'shirt', trousers = items.bottom && ['trousers', 'jeans', 'wide'].includes(typeOf(items.bottom, types).shape)
  add('neckwear', !!shirt && !!trousers && code.formality[0] >= 4)
  add('belt', !!shirt && !!trousers)
  add('bag', true)
  add('jewellery', true)

  // Coverage is a promise, so an outfit that misses it is dropped rather than shown.
  if (Math.max(...now().map((i) => armsOf(i, types))) < minArms) return null
  if (locks.some((id) => !now().some((i) => i.id === id))) return null
  const notes: Msg[] = []
  if (!items.footwear) notes.push({ text: 'No suitable shoes in your wardrobe yet, so add your own.' })
  if (prefs.coverHead && !items.headwear) notes.push({ text: 'Add a head covering to your wardrobe and it will be included.' })
  if (cold >= 1.2 && !items.layer) notes.push({ text: 'It is cool out and there is no suitable layer, so take one if you can.' })
  if (code.requires.some((s) => s !== 'footwear' && !items[s])) notes.push({ text: 'This dress code usually asks for more than you own so far.' })
  const s = scoreOutfit(now(), mains, ctx, learn)
  const missing = code.requires.filter((r) => !items[r]).length
  return { id: outfitKey(now()), items, notes, relaxed: actuallyRelaxed(now(), relaxed, ctx), ...s, wada: comboFor(swatchesOf(seen(now(), types), types)), score: clamp(s.score - missing * 0.05), reason: explain(mains, items, s, ctx) }
}

/** Only mention rules this particular outfit really bends. */
function actuallyRelaxed(items: Item[], relaxed: Relaxed[], ctx: Context): Relaxed[] {
  const free = items.filter((i) => !ctx.locks?.includes(i.id))
  const bends: Record<Relaxed, (i: Item) => boolean> = {
    recent: (i) => (ctx.recent?.get(i.id) ?? 999) < (REST_DAYS[typeOf(i, ctx.types).slot] ?? 0),
    weather: (i) => !itemWeatherOk(i, ctx.weather, ctx.types),
    formality: (i) => !fitsCode(i, ctx.code, ctx.types),
    laundry: (i) => i.laundry === 'wash',
  }
  return relaxed.filter((r) => free.some(bends[r]))
}

/** One or two plain sentences about colour. Parameters starting with C or c are colour names, translated when shown. */
function explain(mains: Item[], items: Partial<Record<Slot, Item>>, s: { scores: Scores; wada?: Outfit['wada'] }, ctx: Context): Msg {
  const by = new Map(Object.values(items).map((i) => [i.id, i])), name = (i: Item) => colourName(main(i))
  const [a, b] = mains, second = b ?? items.layer ?? items.footwear
  const vivid = (s.wada?.colours.map((c) => c.itemId && by.get(c.itemId)).filter((i): i is Item => !!i) ?? []).filter((i) => !isNeutral(main(i))).sort((x, y) => Number(mains.includes(y)) - Number(mains.includes(x)))
  if (vivid.length >= 2 && name(vivid[0]!) !== name(vivid[1]!)) return { text: '{Ca} and {cb} belong to the same colour combination.', params: { Ca: name(vivid[0]!), cb: name(vivid[1]!) } }
  if (!second) return { text: 'One piece does all the work here, so nothing has to match.' }
  const quiet = (i: Item) => isNeutral(main(i)) || isDenim(i, typeOf(i, ctx.types).tags), na = quiet(a!), nb = quiet(second)
  const p = { Ca: name(a!), cb: name(second) }
  if (p.Ca === p.cb) return { text: 'Two shades of {ca} look calm together.', params: { ca: p.Ca } }
  if (na && nb) return Math.abs(toLab(main(a!)).L - toLab(main(second)).L) > 0.3
    ? { text: '{Ca} and {cb} are both quiet. Light against dark keeps it crisp.', params: p }
    : { text: '{Ca} and {cb} are close in tone, so it looks calm.', params: p }
  if (na !== nb) return { text: '{Ca} is the only loud colour. The {cb} lets it lead.', params: na ? { Ca: p.cb, cb: p.Ca } : p }
  if (s.scores.colour > 0.6) return { text: '{Ca} and {cb} are near each other in colour, so they blend easily.', params: p }
  return { text: '{Ca} and {cb} make a bold contrast.', params: p }
}

/** Best first, but avoid showing the same trousers five times in a row. */
function diversify(list: Outfit[], count: number, types: TypeMap): Outfit[] {
  const left = [...list], out: Outfit[] = [], used = new Map<string, number>()
  while (left.length && out.length < count) {
    let at = 0, rank = -9
    left.forEach((o, i) => {
      const r = o.score - Object.values(o.items).reduce((n, x) => n + (REST_DAYS[typeOf(x, types).slot] ? 0.05 : 0.008) * Math.min(4, used.get(x.id) ?? 0), 0)
      if (r > rank) { rank = r; at = i }
    })
    const [o] = left.splice(at, 1)
    for (const i of Object.values(o!.items)) used.set(i.id, (used.get(i.id) ?? 0) + 1)
    out.push(o!)
  }
  return out
}

// ---- Counting ----
/** Can these main pieces be worn together under a dress code? Weather, laundry and history are ignored on purpose. */
export function coreWorks(mains: Item[], code: DressCode, prefs: Preferences, types: TypeMap, layers: Item[]): boolean {
  if (mains.some((i) => !fitsCode(i, code, types) || !allowed(i, prefs))) return false
  if (mains[1] && !canPair(mains[0]!, mains[1], types)) return false
  if (Math.max(...mains.map((i) => legsOf(i, types))) < Math.max(prefs.minLegs, code.minLegs)) return false
  const arms = Math.max(prefs.minArms, code.minArms)
  if (Math.max(...mains.map((i) => armsOf(i, types))) < arms && !layers.some((l) => armsOf(l, types) >= arms && fitsCode(l, code, types))) return false
  return patternScore(mains) >= COUNT_THRESHOLD.pattern && colourScore(mains, types).score >= COUNT_THRESHOLD.colour
}

/** Every distinct set of main pieces that works. Pass `only` to list just the sets that use one item. */
export function listCores(items: Item[], code: DressCode, prefs: Preferences, types: TypeMap, only?: Item): Item[][] {
  const bySlot = new Map<Slot, Item[]>()
  for (const i of items) for (const s of mainSlots(i, types)) bySlot.set(s, [...(bySlot.get(s) ?? []), i])
  const layers = bySlot.get('layer') ?? [], out: Item[][] = []
  for (const st of STRUCTURES) {
    const [as = [], bs] = st.main.map((s) => bySlot.get(s) ?? [])
    for (const a of as) for (const b of bs ?? [undefined]) {
      if (a === b || (only && a !== only && b !== only)) continue
      const m = b ? [a, b] : [a]
      if (coreWorks(m, code, prefs, types, layers)) out.push(m)
    }
  }
  return out
}

export const missingRequired = (items: Item[], code: DressCode, prefs: Preferences, types: TypeMap) =>
  code.requires.filter((s) => !items.some((i) => typeOf(i, types).slot === s && fitsCode(i, code, types) && allowed(i, prefs)))

/** Outfits that can be worn for a dress code: zero until every required slot can be filled. */
export const countOutfits = (items: Item[], code: DressCode, prefs: Preferences, types: TypeMap) =>
  missingRequired(items, code, prefs, types).length ? 0 : listCores(items, code, prefs, types).length

/** Rebuild an outfit from saved item ids, for plans and history. Deleted pieces are simply left out. */
export function outfitFrom(ids: string[], all: Item[], ctx: Context): Outfit | null {
  const found = ids.map((id) => all.find((i) => i.id === id)).filter((i): i is Item => !!i)
  if (!found.length) return null
  const items: Partial<Record<Slot, Item>> = {}, drape = found.some((i) => typeOf(i, ctx.types).slot === 'drape')
  for (const i of found) { const s = typeOf(i, ctx.types).slot; items[drape && s === 'top' ? 'blouse' : s] = i }
  const main = STRUCTURES.map((st) => st.main).find((m) => m.every((s) => items[s])) ?? (Object.keys(items) as Slot[]).slice(0, 1), mains = main.map((s) => items[s]!)
  const s = scoreOutfit(Object.values(items), mains, ctx)
  return { id: outfitKey(Object.values(items)), items, notes: [], relaxed: [], ...s, wada: comboFor(swatchesOf(seen(Object.values(items), ctx.types), ctx.types)), reason: explain(mains, items, s, ctx) }
}

/** Everything that could take one slot while the rest stays, best first, including what is there now. */
export function swapOptions(outfit: Pick<Outfit, 'items'>, slot: Slot, all: Item[], ctx: Context): Outfit[] {
  const { types, code, prefs } = ctx, current = outfit.items[slot], rest = (Object.entries(outfit.items) as [Slot, Item][]).filter(([s]) => s !== slot)
  const mainSlotsAll = new Set(STRUCTURES.flatMap((s) => s.main)), arms = Math.max(prefs.minArms, code.minArms), legs = Math.max(prefs.minLegs, code.minLegs)
  const suits = (i: Item, slack: number) => i.status === 'owned' && i.laundry === 'clean' && mainSlots(i, types).includes(slot) && !rest.some(([, r]) => r.id === i.id) && allowed(i, prefs) && fitsCode(i, code, types, slack) && itemWeatherOk(i, ctx.weather, types)
  const works = (i: Item) => {
    const mains = [...(mainSlotsAll.has(slot) ? [i] : []), ...rest.filter(([s]) => mainSlotsAll.has(s)).map(([, r]) => r)], now = [i, ...rest.map(([, r]) => r)]
    if (slot === 'headwear' && prefs.coverHead && !typeOf(i, types).head) return false
    if (mains.some((m) => m !== i && !canPair(m, i, types))) return false
    return Math.max(...now.map((x) => armsOf(x, types))) >= arms && Math.max(...mains.map((x) => legsOf(x, types))) >= legs
  }
  let pool = all.filter((i) => suits(i, 0) && works(i))
  if (!pool.some((i) => i.id !== current?.id)) pool = all.filter((i) => suits(i, 1) && works(i))
  if (current && !pool.some((i) => i.id === current.id)) pool = [current, ...pool]
  return pool.map((i) => { const o = outfitFrom([...rest.map(([, r]) => r.id), i.id], all, ctx)!; return o }).filter(Boolean).sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1))
}

/** Dress codes that every piece of an outfit fits. */
export const codesMet = (items: Item[], codes: DressCode[], types: TypeMap) => codes.filter((c) => !c.onlyTags.includes('uniform') && items.every((i) => fitsCode(i, c, types)) && c.requires.every((s) => items.some((i) => typeOf(i, types).slot === s)))

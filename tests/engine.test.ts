import { describe, expect, it } from 'vitest'
import { DRESS_CODES } from '../src/data/dresscodes'
import { sampleWardrobe } from '../src/data/sample'
import { TYPES } from '../src/data/taxonomy'
import { COMBOS, colourName, distance, harmony, isNeutral, main, matchWada, near, toLab, TOLERANCE, WADA } from '../src/engine/colour'
import { defaultPrefs, makeItem } from '../src/engine/make'
import { armsOf, countOutfits, generateOutfits, legsOf, typeOf } from '../src/engine/outfit'
import { buyCheck, defaultPrice, planGaps } from '../src/engine/shop'
import { big, code, ctx, five, menswear, modest, modestPrefs, noShoes, sarees, types, womenswear } from './fixtures'

describe('colour', () => {
  it('converts to OKLab', () => {
    expect(toLab('#ffffff').L).toBeCloseTo(1, 2)
    expect(toLab('#000000').L).toBeCloseTo(0, 5)
    const red = toLab('#ff0000')
    expect([red.L, red.a, red.b].map((n) => +n.toFixed(3))).toEqual([0.628, 0.225, 0.126])
  })
  it('knows wardrobe neutrals from colours', () => {
    for (const h of ['#141414', '#fafafa', '#85888b', '#d8c3a0', '#1b2545', '#3d281b']) expect(isNeutral(h), h).toBe(true)
    for (const h of ['#c8202c', '#2f8a45', '#f3d02f', '#17757a', '#efa3b7', '#2563b8']) expect(isNeutral(h), h).toBe(false)
  })
  it('names colours plainly', () => {
    expect(colourName('#15203f')).toBe('Navy')
    expect(colourName('#c0111f')).toBe('Red')
  })
  it('has all 348 combinations', () => expect(COMBOS.size).toBe(348))
  it('matches real combinations exactly', () => {
    for (const [, colours] of [...COMBOS].slice(0, 60)) {
      const m = matchWada(colours.map((c, i) => ({ hex: c.hex, itemId: String(i) })))
      expect(m).not.toBeNull()
      expect(m!.match.colours.filter((c) => c.itemId).length).toBe(colours.length)
    }
  })
  it('never shows a combination that leaves out a chromatic garment', () => {
    const hexes = WADA.map((c) => c.hex)
    for (let i = 0; i < 150; i++) {
      const s = [0, 1, 2].map((k) => ({ hex: hexes[(i * 7 + k * 31) % hexes.length]!, itemId: String(k), free: false }))
      const m = matchWada(s)
      if (!m) continue
      for (const x of s) {
        const c = m.match.colours.find((c) => c.itemId === x.itemId)
        expect(c).toBeTruthy()
        expect(distance(c!.hex, x.hex)).toBeLessThanOrEqual(TOLERANCE)
      }
    }
  })
  it('respects tolerance', () => { for (const list of near('#17757a').values()) for (const n of list) expect(n.d).toBeLessThanOrEqual(TOLERANCE) })
  it('rates a clash below a neutral pairing', () => expect(harmony('#e0202c', '#30c040')).toBeLessThan(harmony('#e0202c', '#fafafa')))
})

describe('outfits', () => {
  const run = (items: typeof five, o = {}) => generateOutfits(items, ctx(o))
  it('works with five items', () => {
    const out = run(five)
    expect(out.length).toBeGreaterThanOrEqual(3)
    expect(out[0]!.items.footwear).toBeTruthy()
    expect(out[0]!.reason.text).toBeTruthy()
  })
  it.each([['menswear', menswear, 'business-formal'], ['womenswear', womenswear, 'smart-casual'], ['sarees', sarees, 'festive'], ['no shoes', noShoes, 'casual']])('dresses %s', (_, items, id) => {
    const out = run(items, { code: code(id) })
    expect(out.length).toBeGreaterThan(0)
    for (const o of out) expect(new Set(Object.values(o.items).map((i) => i.id)).size).toBe(Object.values(o.items).length)
  })
  it('puts a saree with a blouse, not with trousers', () => {
    for (const o of run(sarees, { code: code('festive') })) { expect(o.items.drape).toBeTruthy(); expect(o.items.blouse).toBeTruthy(); expect(o.items.bottom).toBeUndefined() }
  })
  it('never breaks a coverage preference, even when nothing else fits', () => {
    for (const c of DRESS_CODES) for (const tempC of [2, 20, 35])
      for (const o of run(modest, { prefs: modestPrefs, code: c, weather: { tempC, rain: false } })) {
        const list = Object.values(o.items)
        expect(Math.max(...list.map((i) => armsOf(i, types)))).toBe(3)
        expect(Math.max(...list.map((i) => legsOf(i, types)))).toBe(3)
        expect(o.items.headwear?.typeId).toBe('hijab')
      }
    expect(run(modest, { prefs: modestPrefs }).length).toBeGreaterThan(0)
  })
  it('never uses a fabric to avoid', () => {
    const prefs = { ...defaultPrefs(), avoidFabrics: ['Denim'] }
    for (const o of run(five, { prefs })) expect(Object.values(o.items).some((i) => i.fabric === 'Denim')).toBe(false)
  })
  it('says so when there are no shoes', () => expect(run(noShoes)[0]!.notes.some((n) => n.text.includes('shoes'))).toBe(true))
  it('skips laundry, then admits it when there is nothing else', () => {
    const half = five.map((i) => (i.typeId === 'jeans' ? { ...i, laundry: 'wash' as const } : i))
    for (const o of run(half)) expect(o.items.bottom!.typeId).toBe('chinos')
    expect(run(five.map((i) => ({ ...i, laundry: 'wash' as const })))[0]!.relaxed).toContain('laundry')
  })
  it('rests recently worn tops', () => { for (const o of run(five, { recent: new Map([[five[0]!.id, 1]]) })) expect(o.items.top!.typeId).toBe('shirt') })
  it('keeps locked items while shuffling the rest', () => {
    const lock = menswear[2]!, first = run(menswear, { locks: [lock.id] })
    expect(first.every((o) => o.items.top!.id === lock.id)).toBe(true)
    const next = run(menswear, { locks: [lock.id], exclude: new Set([first[0]!.id]), seed: 4 })
    expect(next.some((o) => o.id === first[0]!.id)).toBe(false)
    expect(next.every((o) => o.items.top!.id === lock.id)).toBe(true)
  })
  it('adds a layer in the cold and leaves it off in the heat', () => {
    expect(run(womenswear, { weather: { tempC: 8, rain: false } })[0]!.items.layer).toBeTruthy()
    expect(run(womenswear, { weather: { tempC: 33, rain: false } })[0]!.items.layer).toBeUndefined()
  })
  it('learns from rejects', () => {
    const first = run(five)[0]!, ids = Object.values(first.items).map((i) => i.id)
    const feedback = [0, 1, 2].map((n) => ({ id: `${n}`, profileId: '', itemIds: ids, value: -1 as const, at: 1e12 }))
    expect(run(five, { feedback })[0]!.id).not.toBe(first.id)
  })
  it('lets a scan nudge but not decide', () => {
    const scan = { at: 0, undertone: { value: 'warm' as const, confidence: 1 }, proportion: { value: 'longer-legs' as const, confidence: 1 } }
    const a = new Map(run(menswear).map((o) => [o.id, o.score]))
    for (const o of run(menswear, { scan })) if (a.has(o.id)) expect(Math.abs(o.score - a.get(o.id)!)).toBeLessThanOrEqual(0.0301)
  })
  it('only uses uniform or sport pieces for those codes', () => {
    expect(run(menswear, { code: code('uniform') })).toEqual([])
    for (const o of run(big, { code: code('gym') })) for (const s of ['top', 'bottom', 'footwear'] as const) if (o.items[s]) expect(typeOf(o.items[s]!, types).tags).toContain('active')
  })
  it('handles an empty wardrobe', () => expect(run([])).toEqual([]))
  it('handles 300 items quickly and with variety', () => {
    run(big)
    const t = performance.now(), out = run(big), ms = performance.now() - t
    expect(ms).toBeLessThan(400)
    expect(out.length).toBe(10)
    expect(new Set(out.map((o) => (o.items.top ?? o.items.onepiece ?? o.items.drape)!.id)).size).toBeGreaterThan(5)
  })
  it('finds something for every dress code in the sample wardrobe that has pieces for it', () => {
    for (const id of ['casual', 'smart-casual', 'business-casual', 'business-formal', 'interview', 'campus', 'festive', 'travel']) expect(run(sampleWardrobe(), { code: code(id) }).length, id).toBeGreaterThan(0)
  })
})

describe('buy check', () => {
  const codes = ['casual', 'smart-casual', 'business-casual'].map(code)
  const check = (item: ReturnType<typeof makeItem>, items = five, prefs = defaultPrefs()) => buyCheck(item, items, codes, prefs, types, 4)
  it('spots a near duplicate', () => {
    const r = check(makeItem('tshirt', '#f7f7f5', { price: 10 }))
    expect(r.duplicates[0]!.typeId).toBe('tshirt')
    expect(r.score).toBeLessThan(check(makeItem('polo', '#1c4a32', { price: 10 })).score)
  })
  it('never says buy for something you already own', () => { for (const i of [...five, ...menswear]) expect(buyCheck({ ...i, id: 'new', price: 1 }, [...five, ...menswear], codes, defaultPrefs(), types, 20).verdict, i.name).not.toBe('buy') })
  it('only lists partners that can be worn together', () => {
    const r = buyCheck(makeItem('tshirt', '#1c4a32'), [...five, ...womenswear, ...sarees], codes, defaultPrefs(), types, 4)
    expect(r.matches.length).toBeGreaterThan(0)
    for (const m of r.matches) expect(typeOf(m, types).slot).toBe('bottom')
    const dress = buyCheck(makeItem('dress', '#1c4a32'), [...five, ...womenswear], codes, defaultPrefs(), types, 4)
    for (const m of dress.matches) expect(['layer', 'footwear']).toContain(typeOf(m, types).slot)
  })
  it('counts new outfits, and works out cost per wear', () => {
    const r = check(makeItem('polo', '#1b2545', { price: 48 }))
    expect(r.totalUnlocked).toBe(2)
    expect(r.costPerWear).toBeCloseTo(0.5)
    expect(r.verdict).toBe('buy')
  })
  it('says skip for a fabric to avoid', () => expect(check(makeItem('shirt', '#fafafa', { fabric: 'Wool' }), five, { ...defaultPrefs(), avoidFabrics: ['Wool'] }).verdict).toBe('skip'))
  it('does not guess with an empty wardrobe', () => expect(check(makeItem('shirt', '#fafafa'), []).verdict).toBe('maybe'))
  it('warns when a saree has no blouse to go with it', () => expect(check(makeItem('saree', '#7a1f3a'), [five[2]!]).totalUnlocked).toBe(0))
  it('finds a saree useful when blouses exist', () => expect(buyCheck(makeItem('saree', '#fafafa'), sarees, [code('festive')], defaultPrefs(), types, 1).totalUnlocked).toBeGreaterThan(0))
})

describe('gap planner', () => {
  const groups = ['everyday', 'tailored', 'layers', 'shoes'], price = defaultPrice('USD')
  const plan = (items: typeof five, t: [string, number][], budget = 0, g = groups, prefs = defaultPrefs()) => planGaps(items, t.map(([codeId, count]) => ({ codeId, count })), DRESS_CODES, prefs, g, types, budget, price)
  it('buys nothing when the target is already met', () => { const p = plan(five, [['casual', 2]]); expect(p.reached).toBe(true); expect(p.picks).toEqual([]) })
  it('reaches a target, and its counts are the real counts', () => {
    const p = plan(five, [['business-casual', 5]])
    expect(p.reached).toBe(true)
    expect(p.after['business-casual']).toBe(countOutfits([...five, ...p.picks.map((x) => x.item)], code('business-casual'), defaultPrefs(), types))
    expect(p.before['business-casual']).toBe(countOutfits(five, code('business-casual'), defaultPrefs(), types))
  })
  it('uses a single purchase when one is enough', () => {
    const p = plan(five, [['casual', 6]])
    expect(p.reached).toBe(true)
    expect(p.picks.length).toBe(1)
  })
  it('starts from nothing', () => { const p = plan([], [['casual', 4]]); expect(p.reached).toBe(true); expect(p.picks.length).toBeLessThanOrEqual(4) })
  it('adds the shoes a formal dress code needs', () => {
    const p = plan(noShoes, [['business-formal', 2]])
    expect(p.before['business-formal']).toBe(0)
    expect(p.picks[0]!.type.slot).toBe('footwear')
    expect(p.reached).toBe(true)
  })
  it('stays within budget and says so', () => {
    const p = plan(five, [['business-formal', 12]], 60)
    expect(p.spent).toBeLessThanOrEqual(60)
    expect(p.reached).toBe(false)
    expect(p.stoppedBy).toBe('budget')
  })
  it('plans sarees and respects modest coverage', () => {
    const s = plan([], [['festive', 3]], 0, ['saree', 'shoes'])
    expect(s.reached).toBe(true)
    expect(s.picks.some((p) => p.type.slot === 'drape' || p.type.slot === 'bottom')).toBe(true)
    const m = plan(modest, [['business-casual', 12]], 0, ['modest', 'everyday', 'layers', 'shoes'], modestPrefs)
    for (const p of m.picks) if (p.type.slot === 'onepiece') { expect(p.type.arms).toBe(3); expect(p.type.legs).toBe(3) }
  })
  it('stays quick with 300 items and three targets', () => {
    const t = performance.now()
    plan(big, [['business-formal', 60], ['casual', 80], ['festive', 60]])
    expect(performance.now() - t).toBeLessThan(6000)
  })
})

describe('data', () => {
  it('has unique type ids and known colours on every sample', () => {
    expect(new Set(TYPES.map((t) => t.id)).size).toBe(TYPES.length)
    for (const i of sampleWardrobe()) expect(main(i)).toMatch(/^#[0-9a-f]{6}$/)
  })
})

import { describe, expect, it } from 'vitest'
import { distance, main } from '../src/engine/colour'
import { codesMet, generateOutfits, swapOptions } from '../src/engine/outfit'
import { sampleWardrobe } from '../src/data/sample'
import { DRESS_CODES } from '../src/data/dresscodes'
import { OCCASIONS, FAMILIES } from '../src/data/taxonomy'
import { NAMES } from '../src/engine/colour'
import { layoutOutfit, stageOf } from '../src/ui/layout'
import { clearGaps } from '../src/vision/mask'
import { differs } from '../src/vision/client'
import { ctx, five, menswear, sarees, types, womenswear } from './fixtures'

describe('swap', () => {
  it('changes one slot, keeps the rest and goes round to where it started', () => {
    for (const set of [five, menswear, womenswear]) for (const o of generateOutfits(set, ctx(), 3)) for (const slot of Object.keys(o.items) as (keyof typeof o.items)[]) {
      const all = swapOptions(o, slot, set, ctx())
      expect(all.some((x) => x.items[slot]?.id === o.items[slot]?.id)).toBe(true)
      expect(new Set(all.map((x) => x.items[slot]?.id)).size).toBe(all.length)
      for (const x of all) for (const s of Object.keys(o.items) as (keyof typeof o.items)[]) if (s !== slot) expect(x.items[s]?.id).toBe(o.items[s]?.id)
    }
  })
  it('never offers something in the wash or not owned', () => {
    const set = menswear.map((i, n) => ({ ...i, laundry: n % 2 ? 'wash' as const : 'clean' as const })), o = generateOutfits(set, ctx(), 1)[0]!
    for (const x of swapOptions(o, 'top', set, ctx())) expect(x.items.top!.laundry === 'clean' || x.items.top!.id === o.items.top!.id).toBe(true)
  })
})

describe('the stage', () => {
  const looks = [five, menswear, womenswear, sarees, sampleWardrobe()].flatMap((s) => generateOutfits(s, ctx(), 12))
  it('keeps every garment on the page and every block filled', () => {
    for (const o of looks) {
      const { blocks, boxes } = layoutOutfit(o.items, o.id)
      expect(boxes.length).toBeGreaterThanOrEqual(Math.min(4, Object.keys(o.items).length))
      for (const b of boxes) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.w).toBeLessThanOrEqual(100); expect(b.y + b.h).toBeLessThanOrEqual(100) }
      expect(blocks.reduce((n, b) => n + b.w * b.h, 0)).toBeCloseTo(10000, 0)
    }
  })
  it('only uses colours from the combination it names', () => {
    for (const o of looks) { const s = stageOf(o); if (o.wada) for (const c of s.paint) expect(o.wada.colours.map((x) => x.hex)).toContain(c); else expect(new Set(s.paint)).toEqual(new Set(['var(--tile)'])) }
  })
  it('stands main pieces apart from the block behind them when the combination allows it', () => {
    let close = 0, all = 0
    for (const o of looks) if (o.wada) {
      const s = stageOf(o), b = s.boxes.find((x) => x.slot === 'top' || x.slot === 'onepiece' || x.slot === 'drape')!, at = s.blocks.findIndex((k) => b.x + b.w / 2 >= k.x && b.x + b.w / 2 <= k.x + k.w && b.y + b.h / 2 >= k.y && b.y + b.h / 2 <= k.y + k.h)
      all++; if (distance(s.paint[at]!, main(b.item)) < 0.1 && o.wada.colours.some((c) => distance(c.hex, main(b.item)) > 0.2)) close++
    }
    expect(all).toBeGreaterThan(20); expect(close / all).toBeLessThan(0.1)
  })
})

describe('labels', () => {
  it('has a dress code behind every occasion and one filter for every colour name', () => {
    for (const o of OCCASIONS) expect(DRESS_CODES.some((c) => c.id === o.code)).toBe(true)
    for (const [name] of NAMES) expect(FAMILIES.filter((f) => f.names.includes(name)).length, name).toBe(1)
  })
  it('lists only the dress codes every piece fits', () => {
    const o = generateOutfits(five, ctx(), 1)[0]!, met = codesMet(Object.values(o.items), DRESS_CODES, types).map((c) => c.id)
    expect(met).toContain('casual'); expect(met).not.toContain('gym'); expect(met).not.toContain('business-formal')
  })
})

describe('cut-out clean-up', () => {
  const W = 200, H = 200, make = (garment: number[], wall: number[]) => {
    const px = new Uint8ClampedArray(W * H * 4), mask = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, inside = x > 50 && x < 150 && y > 20 && y < 180, gap = inside && x > 90 && x < 110 && y > 80, c = inside && !gap ? garment : wall
      px.set([...c, 255], i * 4); mask[i] = inside ? 255 : 0
    }
    return { px, mask }
  }
  it('opens the gap between trouser legs', () => {
    const { px, mask } = make([40, 60, 120], [210, 200, 180]), out = clearGaps(px, mask, W, H)
    expect(out[150 * W + 100]).toBe(0); expect(out[150 * W + 70]).toBe(255); expect(out[40 * W + 100]).toBe(255)
  })
  it('leaves a white garment on a white wall alone', () => { const { px, mask } = make([236, 235, 232], [240, 240, 238]); expect(clearGaps(px, mask, W, H)).toBe(mask) })
  it('knows a blank wall from a garment', () => { expect(differs(make([210, 200, 180], [210, 200, 180]).px, make([0, 0, 0], [0, 0, 0]).mask)).toBe(false); const g = make([40, 60, 120], [210, 200, 180]); expect(differs(g.px, g.mask)).toBe(true) })
})

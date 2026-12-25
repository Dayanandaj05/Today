import 'fake-indexeddb/auto'
import { strToU8, zipSync } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { DRESS_CODES } from '../src/data/dresscodes'
import { sampleWardrobe } from '../src/data/sample'
import { exportBackup, importBackup } from '../src/db/backup'
import { AlmiDB } from '../src/db/db'
import { defaultPrefs, makeItem } from '../src/engine/make'
import { outfitFrom, typeOf } from '../src/engine/outfit'
import { mainsOf, packTrip, planWeek } from '../src/engine/plan'
import { dominantColours } from '../src/lib/images'
import { addDays, daysBetween } from '../src/lib/dates'
import { guessesFrom, plausible, proportionFrom } from '../src/vision/client'
import { cleanMask, combine } from '../src/vision/mask'
import { code, ctx, five, types } from './fixtures'
import { colourName } from '../src/engine/colour'

describe('backup', () => {
  let n = 0, db: AlmiDB
  beforeEach(async () => {
    db = new AlmiDB(`t${n++}`)
    await db.profiles.add({ id: 'p', name: 'Asha', groups: ['saree'], prefs: defaultPrefs(), createdAt: 1 })
    await db.items.bulkAdd(sampleWardrobe().map((i, k) => ({ ...i, id: `i${k}`, profileId: 'p', ...(k === 0 ? { imageId: 'pic' } : {}) })))
    await db.images.add({ id: 'pic', profileId: 'p', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }), original: new Blob([new Uint8Array([9])], { type: 'image/webp' }) })
  })
  it('round-trips everything including pictures, and undoes', async () => {
    const { blob } = await exportBackup(db), other = new AlmiDB(`o${n}`)
    await other.profiles.add({ id: 'x', name: 'Old', groups: [], prefs: defaultPrefs(), createdAt: 1 })
    const undo = await importBackup(blob, other)
    expect((await other.profiles.toArray()).map((p) => p.name)).toEqual(['Asha'])
    expect(await other.items.toArray()).toEqual(await db.items.toArray())
    const pic = (await other.images.get('pic'))!
    expect([...new Uint8Array(await pic.blob.arrayBuffer())]).toEqual([1, 2, 3])
    expect(pic.blob.type).toBe('image/webp')
    expect(pic.original!.size).toBe(1)
    await undo()
    expect((await other.profiles.toArray()).map((p) => p.name)).toEqual(['Old'])
    expect(await other.items.count()).toBe(0)
  })
  it.each([
    ['junk', new Blob(['hello'])],
    ['another zip', new Blob([zipSync({ 'a.txt': strToU8('hi') }) as BlobPart])],
    ['a newer version', new Blob([zipSync({ 'data.json': strToU8(JSON.stringify({ format: 'almi-backup', version: 99, images: [], tables: {} })) }) as BlobPart])],
    ['missing tables', new Blob([zipSync({ 'data.json': strToU8(JSON.stringify({ format: 'almi-backup', version: 1, images: [], tables: {} })) }) as BlobPart])],
  ])('refuses %s and changes nothing', async (_, file) => {
    await expect(importBackup(file, db)).rejects.toThrow()
    expect(await db.items.count()).toBe(sampleWardrobe().length)
  })
})

describe('planning', () => {
  const wardrobe = sampleWardrobe(), casual = code('casual'), c = ctx()
  it('plans a week without repeating tops, dresses or sarees', () => {
    const days = planWeek(wardrobe, '2026-01-01', Array.from({ length: 7 }, () => ({ code: casual })), c)
    const tops = days.flatMap((d) => mainsOf(d.outfit!).filter((i) => typeOf(i, types).slot !== 'bottom').map((i) => i.id))
    expect(new Set(tops).size).toBe(7)
    expect(days[6]!.date).toBe('2026-01-07')
  })
  it('says when it has to repeat', () => {
    const days = planWeek(five, '2026-01-01', Array.from({ length: 5 }, () => ({ code: casual })), c)
    expect(days.every((d) => d.outfit)).toBe(true)
    expect(days[0]!.repeats).toBe(false)
    expect(days[4]!.repeats).toBe(true)
  })
  it('keeps days that are already planned', () => {
    const days = planWeek(five, '2026-01-01', [{ code: casual, keep: [five[0]!.id, five[2]!.id] }, { code: casual }], c)
    expect(days[0]!.outfit).toBeUndefined()
    expect(mainsOf(days[1]!.outfit!).map((i) => i.id)).not.toContain(five[0]!.id)
  })
  it('packs light and gives a different outfit each day', () => {
    const { days, pack } = packTrip(wardrobe, [casual, casual, casual, code('smart-casual'), code('smart-casual')], { tempC: 24, rain: false }, c)
    expect(new Set(days.map((d) => mainsOf(d.outfit!).map((i) => i.id).join())).size).toBe(5)
    expect(pack.filter((i) => typeOf(i, types).slot === 'footwear').length).toBeLessThanOrEqual(2)
    expect(pack.length).toBeLessThan(days.reduce((s, d) => s + Object.keys(d.outfit!.items).length, 0))
  })
  it('leaves impossible days empty instead of inventing one', () => expect(packTrip(five, [code('uniform')], { tempC: 24, rain: false }, c).days[0]!.outfit).toBeUndefined())
  it('rebuilds a saved outfit after a piece is deleted', () => {
    expect(outfitFrom([five[0]!.id, 'gone', five[2]!.id], five, c)!.items.bottom!.id).toBe(five[2]!.id)
    expect(outfitFrom(['gone'], five, c)).toBeNull()
  })
  it('counts days across a clock change', () => { expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); expect(addDays('2026-02-28', 1)).toBe('2026-03-01') })
})

describe('photos', () => {
  const pixels = (...runs: [number, number, number, number, number][]) => new Uint8ClampedArray(runs.flatMap(([n, ...c]) => Array.from({ length: n }, () => c).flat()))
  it('finds main and accent colours and ignores see-through pixels', () => {
    const c = dominantColours(pixels([700, 27, 37, 69, 255], [300, 200, 32, 44, 255], [2000, 0, 255, 0, 0]))
    expect(c.map((x) => colourName(x.hex))).toEqual(['Navy', 'Red'])
    expect(c[0]!.share).toBeCloseTo(0.7, 1)
  })
  it('treats folds in one fabric as one colour', () => expect(dominantColours(pixels([500, 110, 30, 40, 255], [500, 140, 42, 52, 255])).length).toBe(1))
  it('survives an empty cut-out', () => expect(dominantColours(pixels([10, 0, 0, 0, 0]))).toHaveLength(1))
  const grid = (rows: string[]) => new Uint8Array(rows.join('').split('').map((x) => (x === '#' ? 255 : 0)))
  it('keeps only the piece under the tap', () => {
    const m = cleanMask(grid(['##...', '##...', '....#', '....#', '.....']), 5, 5, 0.1, 0.1)
    expect(m[0]).toBe(255)
    expect(m[14]).toBe(0)
  })
  it('falls back to the largest piece when the tap misses', () => expect(cleanMask(grid(['##...', '##...', '....#', '.....', '.....']), 5, 5, 0.9, 0.9)[0]).toBe(255))
  it('adds and removes selections', () => { const a = grid(['##..']), b = grid(['.##.']); expect([...combine([{ mask: a, keep: true }, { mask: b, keep: true }])]).toEqual([255, 255, 255, 0]); expect([...combine([{ mask: a, keep: true }, { mask: b, keep: false }])]).toEqual([255, 0, 0, 0]) })
  it('doubts a cut-out that fills or misses the frame', () => { expect(plausible(new Uint8Array(10000).fill(255), 100, 100)).toBe(false); expect(plausible(new Uint8Array(10000), 100, 100)).toBe(false) })
  it('maps labels to types, and unknown labels to nothing', () => { expect(guessesFrom([{ label: 'jean, blue jean, denim', score: 0.8 }])[0]!.typeId).toBe('jeans'); expect(guessesFrom([{ label: 'goldfish', score: 0.9 }])).toEqual([]) })
  it('reads proportions coarsely and is never certain', () => {
    const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 1 }))
    for (const [i, y] of [[11, 0.2], [12, 0.2], [23, 0.45], [24, 0.45], [27, 0.95], [28, 0.95]] as const) p[i]!.y = y
    const r = proportionFrom(p)!
    expect(r.value).toBe('longer-legs')
    expect(r.confidence).toBeLessThan(0.9)
  })
})

it('every built-in dress code can be satisfied by drawing on the taxonomy', () => { for (const c of DRESS_CODES) expect(c.formality[0]).toBeLessThanOrEqual(c.formality[1]) })
it('makes readable names', () => expect(makeItem('saree', '#7a1f3a').name).toMatch(/saree$/))

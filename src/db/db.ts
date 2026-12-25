import Dexie, { type EntityTable } from 'dexie'
import { samples } from '../data/sample'
import { iso } from '../lib/dates'
import { defaultPrefs, uid } from '../engine/make'
import type { DressCode, Feedback, GarmentType, Item, Plan, Profile, Wear } from '../engine/types'

export interface StoredImage { id: string; profileId: string; blob: Blob; original?: Blob }
export interface StoredType extends GarmentType { profileId: string }
/** key is `${profileId}:${code.id}`, so each profile can edit built-ins separately */
export interface StoredCode { key: string; profileId: string; code: DressCode; deleted?: boolean }
export interface KV { key: string; value: unknown }

export class AlmiDB extends Dexie {
  profiles!: EntityTable<Profile, 'id'>
  items!: EntityTable<Item, 'id'>
  images!: EntityTable<StoredImage, 'id'>
  types!: EntityTable<StoredType, 'id'>
  codes!: EntityTable<StoredCode, 'key'>
  wears!: EntityTable<Wear, 'id'>
  plans!: EntityTable<Plan, 'id'>
  feedback!: EntityTable<Feedback, 'id'>
  kv!: EntityTable<KV, 'key'>
  constructor(name = 'almi') {
    super(name)
    this.version(1).stores({
      profiles: 'id', items: 'id, profileId', images: 'id, profileId', types: 'id, profileId', codes: 'key, profileId',
      wears: 'id, profileId, date', plans: 'id, profileId, date', feedback: 'id, profileId', kv: 'key',
    })
  }
}
export const db = new AlmiDB()
export const setKV = (key: string, value: unknown) => db.kv.put({ key, value })
export const getKV = async <T>(key: string) => (await db.kv.get(key))?.value as T | undefined

export async function createProfile(name: string, groups: string[], prefs = defaultPrefs()): Promise<Profile> {
  const p: Profile = { id: uid(), name, groups, prefs, createdAt: Date.now() }
  await db.transaction('rw', db.profiles, db.kv, async () => { await db.profiles.add(p); await setKV('activeProfile', p.id) })
  return p
}

type Undo = () => Promise<void>
export async function saveItem(item: Item, image?: { blob: Blob; original?: Blob } | null): Promise<void> {
  await db.transaction('rw', db.items, db.images, async () => {
    const next = { ...item }
    if (image) {
      // A new id each time, so cached picture URLs never show the old cut-out.
      if (item.imageId) await db.images.delete(item.imageId)
      next.imageId = uid()
      await db.images.put({ id: next.imageId, profileId: item.profileId, ...image })
    } else if (image === null && item.imageId) {
      await db.images.delete(item.imageId)
      delete next.imageId
    }
    await db.items.put(next)
  })
  void navigator.storage?.persist?.().catch(() => false)
}
export async function removeItems(ids: string[]): Promise<Undo> {
  const items = (await db.items.bulkGet(ids)).filter((i): i is Item => !!i)
  const images = (await db.images.bulkGet(items.flatMap((i) => (i.imageId ? [i.imageId] : [])))).filter((i): i is StoredImage => !!i)
  await db.transaction('rw', db.items, db.images, async () => { await db.items.bulkDelete(ids); await db.images.bulkDelete(images.map((i) => i.id)) })
  return () => db.transaction('rw', db.items, db.images, async () => { await db.items.bulkPut(items); await db.images.bulkPut(images) })
}
export async function patchItems(ids: string[], patch: Partial<Item>): Promise<Undo> {
  const before = (await db.items.bulkGet(ids)).filter((i): i is Item => !!i)
  await db.items.bulkPut(before.map((i) => ({ ...i, ...patch })))
  return async () => { await db.items.bulkPut(before) }
}
export async function wearOutfit(profileId: string, itemIds: string[], dressCodeId: string, date = iso()): Promise<Undo> {
  const id = uid()
  await db.wears.add({ id, profileId, date, itemIds, dressCodeId })
  return async () => { await db.wears.delete(id) }
}
const TABLES = ['items', 'images', 'types', 'codes', 'wears', 'plans', 'feedback'] as const
export async function removeProfile(id: string): Promise<Undo> {
  const profile = await db.profiles.get(id), active = await getKV<string>('activeProfile'), rows: Record<string, unknown[]> = {}
  await db.transaction('rw', [db.profiles, db.kv, ...TABLES.map((x) => db.table(x))], async () => {
    for (const x of TABLES) { rows[x] = await db.table(x).where('profileId').equals(id).toArray(); await db.table(x).where('profileId').equals(id).delete() }
    await db.profiles.delete(id)
    if (active === id) await setKV('activeProfile', (await db.profiles.toCollection().first())?.id)
  })
  return () => db.transaction('rw', [db.profiles, db.kv, ...TABLES.map((x) => db.table(x))], async () => {
    await db.profiles.put(profile!)
    for (const x of TABLES) await db.table(x).bulkPut(rows[x]!)
    await setKV('activeProfile', active)
  })
}

/** Copies the sample photos into the wardrobe like any other. They are part of the app, so this works offline. */
export async function addSamples(profileId: string, currency: string): Promise<Undo> {
  const now = Date.now(), rows = await Promise.all(samples(currency).map(async ({ pic, item }, n) => {
    const r = await fetch(`${import.meta.env.BASE_URL}sample/${pic}.webp`)
    if (!r.ok) throw new Error('sample')
    return { image: { id: uid(), profileId, blob: new Blob([await r.arrayBuffer()], { type: 'image/webp' }) }, item: { ...item, profileId, createdAt: now - n } }
  }))
  await db.transaction('rw', db.items, db.images, async () => { await db.images.bulkAdd(rows.map((r) => r.image)); await db.items.bulkAdd(rows.map((r) => ({ ...r.item, imageId: r.image.id, whole: false }))) })
  const ids = rows.map((r) => r.item.id)
  return async () => { await removeItems(ids) }
}

/** Pieces saved before the app recorded it: works out from the picture itself whether it is a cut-out. */
export async function markWhole(items: Item[]) {
  for (const i of items) {
    if (!i.imageId || i.whole !== undefined) continue
    const row = await db.images.get(i.imageId)
    if (!row) continue
    try {
      const bmp = await createImageBitmap(row.blob), c = document.createElement('canvas'); c.width = c.height = 48
      const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0, 48, 48); bmp.close()
      const px = g.getImageData(0, 0, 48, 48).data
      let clear = 0
      for (let k = 3; k < px.length; k += 4) if (px[k]! < 40) clear++
      await db.items.update(i.id, { whole: clear < 20 })
    } catch { /* an unreadable picture is left alone */ }
  }
}

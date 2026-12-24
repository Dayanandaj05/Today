import { strFromU8, strToU8, unzip, zip, type Zippable } from 'fflate'
import { iso } from '../lib/dates'
import { PATTERNS } from '../data/taxonomy'
import type { Item, Profile } from '../engine/types'
import { type AlmiDB, db as mainDb, type StoredImage } from './db'

const FORMAT = 'almi-backup', VERSION = 1
const DATA = ['profiles', 'items', 'types', 'codes', 'wears', 'plans', 'feedback', 'kv'] as const
interface Meta { format: string; version: number; at: string; images: { id: string; profileId: string; type: string; original?: string }[]; tables: Record<string, unknown[]> }
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer())

/** One zip file: data.json plus every picture. */
export async function exportBackup(db: AlmiDB = mainDb): Promise<{ blob: Blob; name: string }> {
  const files: Zippable = {}, tables: Meta['tables'] = {}
  for (const x of DATA) tables[x] = await db.table(x).toArray()
  const images = await db.images.toArray(), meta: Meta = { format: FORMAT, version: VERSION, at: new Date().toISOString(), images: [], tables }
  for (const i of images) {
    files[`images/${i.id}`] = [await bytes(i.blob), { level: 0 }]
    if (i.original) files[`originals/${i.id}`] = [await bytes(i.original), { level: 0 }]
    meta.images.push({ id: i.id, profileId: i.profileId, type: i.blob.type, original: i.original?.type })
  }
  files['data.json'] = strToU8(JSON.stringify(meta))
  const out = await new Promise<Uint8Array>((ok, no) => zip(files, (e, d) => (e ? no(e) : ok(d))))
  return { blob: new Blob([out as BlobPart], { type: 'application/zip' }), name: `almi-backup-${iso()}.zip` }
}

export class BackupError extends Error {}
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
function validate(raw: unknown): Meta {
  if (!isObj(raw) || raw.format !== FORMAT || !isObj(raw.tables) || !Array.isArray(raw.images)) throw new BackupError('This file is not an Almi backup.')
  if (typeof raw.version !== 'number' || raw.version > VERSION) throw new BackupError('This backup was made by a newer version of Almi. Update the app, then try again.')
  const tables = raw.tables
  for (const x of DATA) {
    const rows = tables[x]
    if (!Array.isArray(rows) || rows.some((r) => !isObj(r) || typeof r[x === 'kv' || x === 'codes' ? 'key' : 'id'] !== 'string')) throw new BackupError('This backup is damaged, so nothing was changed.')
  }
  const okProfile = (p: Partial<Profile>) => typeof p.name === 'string' && Array.isArray(p.groups) && isObj(p.prefs)
  const okItem = (i: Partial<Item>) => typeof i.name === 'string' && typeof i.typeId === 'string' && typeof i.formality === 'number' && Array.isArray(i.tags) && Array.isArray(i.colours) && i.colours.length > 0 && i.colours.every((c) => /^#[0-9a-f]{6}$/i.test(c?.hex))
  const patterns = new Set<string>(PATTERNS.map((p) => p.id)), num = (n: unknown, lo: number, hi: number) => typeof n === 'number' && n >= lo && n <= hi
  const okMore = (i: Partial<Item>) => patterns.has(i.pattern ?? '') && num(i.formality, 1, 5) && num(i.warmth, 0, 3) && typeof i.fabric === 'string' && typeof i.profileId === 'string'
  const okDated = (rows: unknown[], dated: boolean) => (rows as { itemIds?: unknown; date?: unknown }[]).every((r) => Array.isArray(r.itemIds) && (!dated || /^\d{4}-\d\d-\d\d$/.test(String(r.date))))
  if (!(tables.items as Partial<Item>[]).every(okMore) || !okDated(tables.wears as unknown[], true) || !okDated(tables.plans as unknown[], true) || !okDated(tables.feedback as unknown[], false)) throw new BackupError('This backup is damaged, so nothing was changed.')
  if (!(tables.profiles as Partial<Profile>[]).every(okProfile) || !(tables.items as Partial<Item>[]).every(okItem)) throw new BackupError('This backup is damaged, so nothing was changed.')
  return raw as unknown as Meta
}

/** Replaces everything on this device. Checks the whole file first and writes in one transaction. Returns an undo. */
export async function importBackup(file: Blob, db: AlmiDB = mainDb): Promise<() => Promise<void>> {
  let files: Record<string, Uint8Array>, meta: Meta
  try {
    const data = await bytes(file)
    files = await new Promise((ok, no) => unzip(data, (e, d) => (e ? no(e) : ok(d))))
    meta = validate(JSON.parse(strFromU8(files['data.json'] ?? new Uint8Array())))
  } catch (e) { throw e instanceof BackupError ? e : new BackupError('This file is not an Almi backup.') }
  const images: StoredImage[] = meta.images.map((i) => {
    const data = files[`images/${i.id}`], original = files[`originals/${i.id}`]
    if (!data) throw new BackupError('This backup is damaged, so nothing was changed.')
    return { id: i.id, profileId: i.profileId, blob: new Blob([data as BlobPart], { type: i.type }), ...(original && i.original ? { original: new Blob([original as BlobPart], { type: i.original }) } : {}) }
  })
  const write = (tables: Record<string, unknown[]>, pics: StoredImage[]) => db.transaction('rw', db.tables, async () => {
    for (const x of DATA) { await db.table(x).clear(); await db.table(x).bulkPut(tables[x]!) }
    await db.images.clear()
    await db.images.bulkPut(pics)
  })
  const before: Record<string, unknown[]> = {}
  for (const x of DATA) before[x] = await db.table(x).toArray()
  const oldImages = await db.images.toArray()
  await write(meta.tables, images)
  return () => write(before, oldImages)
}

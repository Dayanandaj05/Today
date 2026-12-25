import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react'
import { DRESS_CODES } from '../data/dresscodes'
import { db } from '../db/db'
import type { DressCode, Feedback, GarmentType, Item, Plan, Profile, Wear, Weather } from '../engine/types'
import { type TypeMap, typeMap, type Context } from '../engine/outfit'
import { daysBetween, iso } from '../lib/dates'
import { t } from '../lib/i18n'

export interface App {
  profile: Profile
  profiles: Profile[]
  items: Item[]
  /** Everything in the wardrobe, including pieces that still need details */
  shelf: Item[]
  /** Pieces that outfits can use */
  owned: Item[]
  types: TypeMap
  custom: GarmentType[]
  codes: DressCode[]
  wears: Wear[]
  plans: Plan[]
  feedback: Feedback[]
  weather: Weather
  codeId: string
  lastBackup?: number
  tidy?: boolean
  /** Days since each item was last worn */
  recent: Map<string, number>
  context: (code: DressCode, extra?: Partial<Context>) => Context
}
const Ctx = createContext<App | null>(null)
export const useApp = () => useContext(Ctx)!

export function useLoad(): App | 'loading' | 'new' {
  const data = useLiveQuery(async () => {
    const kv = new Map((await db.kv.toArray()).map((r) => [r.key, r.value])), profiles = await db.profiles.toArray()
    const profile = profiles.find((p) => p.id === kv.get('activeProfile')) ?? profiles[0]
    if (!profile) return 'new' as const
    const mine = <T,>(table: string) => db.table<T>(table).where('profileId').equals(profile.id).toArray()
    const [items, custom, codes, wears, plans, feedback] = await Promise.all([mine<Item>('items'), mine<GarmentType>('types'), mine<{ code: DressCode; deleted?: boolean }>('codes'), mine<Wear>('wears'), mine<Plan>('plans'), mine<Feedback>('feedback')])
    return { kv, profiles, profile, items, custom, codes, wears, plans, feedback }
  }, [])
  // A live query waits forever if the database cannot open, so ask directly and let the error screen explain.
  const [blocked, setBlocked] = useState<unknown>(null)
  useEffect(() => { db.open().catch(setBlocked) }, [])
  if (blocked) throw blocked
  // The app can stay open overnight on a phone, so check the date whenever it comes back into view.
  const [today, setToday] = useState(iso)
  useEffect(() => { const f = () => setToday(iso()); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  return useMemo(() => {
    if (!data) return 'loading'
    if (data === 'new') return 'new'
    const { kv, profile } = data
    const saved = new Map(data.codes.map((c) => [c.code.id, c]))
    const codes = [...DRESS_CODES, ...data.codes.filter((c) => c.code.custom).map((c) => c.code)]
      .map((c) => saved.get(c.id)?.code ?? c).filter((c) => !saved.get(c.id)?.deleted)
      .map((c) => ({ ...c, label: c.custom ? c.label : t(c.label) }))
    const recent = new Map<string, number>()
    for (const w of data.wears) { const d = daysBetween(w.date, today); if (d >= 0) for (const id of w.itemIds) recent.set(id, Math.min(d, recent.get(id) ?? 1e6)) }
    const types = typeMap(data.custom), weather = (kv.get(`weather:${profile.id}`) as Weather | undefined) ?? { tempC: 25, rain: false }
    const codeId = codes.find((c) => c.id === kv.get(`code:${profile.id}`))?.id ?? codes[0]!.id
    return {
      profile, profiles: data.profiles, items: data.items.sort((a, b) => b.createdAt - a.createdAt), shelf: data.items.filter((i) => i.status === 'owned'), owned: data.items.filter((i) => i.status === 'owned' && !i.unsorted), types, custom: data.custom, codes,
      wears: data.wears, plans: data.plans, feedback: data.feedback, weather, codeId, recent, lastBackup: kv.get('lastBackup') as number | undefined,
      context: (code, extra) => ({ types, code, weather, prefs: profile.prefs, scan: profile.scan, recent, feedback: data.feedback, ...extra }),
    } satisfies App
  }, [data, today])
}
export const AppProvider = ({ value, children }: { value: App; children: ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>

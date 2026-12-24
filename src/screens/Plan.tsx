import { ChevronLeft, ChevronRight, RefreshCw, Trash2, WandSparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { SLOT_LABELS, SLOTS } from '../data/taxonomy'
import { db, getKV, setKV, wearOutfit } from '../db/db'
import { uid } from '../engine/make'
import { generateOutfits, outfitFrom, typeOf } from '../engine/outfit'
import { packTrip, planWeek, type Packing } from '../engine/plan'
import type { DressCode, Outfit, Plan, Weather } from '../engine/types'
import { addDays, iso } from '../lib/dates'
import { dateText, locale, t, tm, tn } from '../lib/i18n'
import { go, href } from '../lib/router'
import { Button, Choice, cx, Empty, IconButton, Note, Screen, Section, Sheet, Slider, useToast } from '../ui/kit'
import { CodeSheet, WeatherFields } from '../ui/pickers'
import { Picture } from '../ui/picture'
import { Plate } from '../ui/Plate'
import { useApp } from '../ui/store'

type Tab = 'week' | 'history' | 'trip'
export function PlanScreen({ tab = 'week' }: { tab?: string }) {
  const { owned } = useApp()
  return (
    <Screen title={t('Plan')} wide>
      <Choice hideLabel label={t('View')} value={tab as Tab} onChange={(v) => go(`plan/${v}`, true)} options={[{ id: 'week', label: t('Week') }, { id: 'history', label: t('Calendar') }, { id: 'trip', label: t('Trip') }]} />
      <div className="mt-6">{!owned.length ? <Empty title={t('Nothing to plan with yet')} text={t('Add a few pieces first, then plan a week without repeats.')}><Button kind="primary" onClick={() => go('quick')}>{t('Add pieces quickly')}</Button></Empty> : tab === 'history' ? <History /> : tab === 'trip' ? <Trip /> : <Week />}</div>
    </Screen>
  )
}

const idsOf = (o: Outfit) => Object.values(o.items).map((i) => i.id)
function Week() {
  const { plans, wears, codes, codeId, owned, context, profile } = useApp(), notify = useToast(), start = iso(), [edit, setEdit] = useState<string | null>(null), [warn, setWarn] = useState<Set<string>>(new Set())
  const days = Array.from({ length: 7 }, (_, n) => addDays(start, n)), planFor = (d: string) => plans.find((p) => p.date === d), codeFor = (p?: Plan) => codes.find((c) => c.id === p?.dressCodeId) ?? codes.find((c) => c.id === codeId)!
  const write = async (rows: Plan[], replace: string[]) => {
    const before = plans.filter((p) => replace.includes(p.date))
    await db.transaction('rw', db.plans, async () => { await db.plans.bulkDelete(before.map((p) => p.id)); await db.plans.bulkAdd(rows) })
    return async () => { await db.transaction('rw', db.plans, async () => { await db.plans.bulkDelete(rows.map((p) => p.id)); await db.plans.bulkPut(before) }) }
  }
  const fill = async () => {
    const made = planWeek(owned, start, days.map((d) => { const p = planFor(d); return { code: codeFor(p), keep: p?.itemIds } }), context(codes[0]!))
    setWarn(new Set(made.filter((d) => d.repeats).map((d) => d.date)))
    const rows = made.filter((d) => d.outfit).map((d) => ({ id: uid(), profileId: profile.id, date: d.date, itemIds: idsOf(d.outfit!), dressCodeId: d.code.id }))
    if (rows.length) notify(tn('{n} day planned', '{n} days planned', rows.length), await write(rows, [])); else notify(t('Nothing in your wardrobe suits the empty days yet.'))
  }
  /** Prefers pieces that are not already used on another day. */
  const redo = async (date: string, code: DressCode) => {
    const used = new Set(plans.filter((p) => p.date !== date && days.includes(p.date)).flatMap((p) => p.itemIds)), old = planFor(date), ctx = context(code, { seed: Date.now() % 1e6 }), oldId = old && [...old.itemIds].sort().join('+')
    const main = (id: string) => ['top', 'onepiece', 'drape', 'bottom'].includes(typeOf(owned.find((i) => i.id === id)!, ctx.types).slot)
    const list = [owned.filter((i) => !used.has(i.id) || !main(i.id)), owned].flatMap((pool) => generateOutfits(pool, ctx, 6)), o = list.find((x) => x.id !== oldId) ?? list[0]
    if (!o) { notify(t('No outfit for {code} yet', { code: code.label })); return }
    setWarn((w) => { const n = new Set(w); n.delete(date); if (idsOf(o).some((id) => used.has(id) && main(id))) n.add(date); return n })
    notify(t('{day} changed', { day: dateText(date, { weekday: 'long' }) }), await write([{ id: uid(), profileId: profile.id, date, itemIds: idsOf(o), dressCodeId: code.id }], [date]))
  }
  const empty = days.filter((d) => !planFor(d)).length
  return <>
    <div className="flex flex-wrap items-center gap-3"><Button kind="primary" disabled={!empty} onClick={() => void fill()}><WandSparkles size={20} />{empty === 7 ? t('Plan my week') : t('Fill empty days')}</Button>
      {empty < 7 && <Button onClick={async () => { setWarn(new Set()); notify(t('Week cleared'), await write([], days)) }}>{t('Clear week')}</Button>}</div>
    <p className="small mt-3 text-wash">{t('Tops, one-pieces and sarees do not repeat, and neither do bottoms unless you run out.')}</p>
    <ul className="mt-6 grid gap-x-6 gap-y-6 md:grid-cols-2 lg:grid-cols-4">
      {days.map((d) => { const p = planFor(d), code = codeFor(p), o = p && outfitFrom(p.itemIds, owned, context(code)), worn = p && wears.some((w) => w.date === d && w.itemIds.join() === p.itemIds.join()); return (
        <li key={d} className="flex flex-wrap gap-4 md:flex-col md:flex-nowrap md:gap-2">
          <div className="w-[min(8rem,38vw)] shrink-0 md:w-full">{o ? <Plate outfit={o} still small /> : <div className="grid h-24 place-items-center rounded-plate border border-dashed border-edge p-3 text-center"><span className="small text-wash">{t('Nothing planned')}</span></div>}</div>
          <div className="min-w-[7.5rem] flex-1">
            <h2 className="font-semibold">{d === start ? t('Today') : dateText(d)}</h2>
            <button type="button" className="small min-h-12 text-start underline underline-offset-4 md:min-h-10" onClick={() => setEdit(d)}>{code.label}<span className="sr-only">, {t('change dress code')}</span></button>
            {o && <p className="small line-clamp-3 text-wash">{Object.values(o.items).map((i) => i.name).join(', ')}</p>}
            {warn.has(d) && <p className="small mt-1">{t('Repeats a piece, because there was no fresh option.')}</p>}
            <div className="-ms-3 mt-1 flex flex-wrap"><IconButton label={o ? t('Change outfit') : t('Suggest an outfit')} onClick={() => void redo(d, code)}><RefreshCw size={20} /></IconButton>
              {o && <IconButton label={t('Clear day')} onClick={async () => notify(t('Day cleared'), await write([], [d]))}><Trash2 size={20} /></IconButton>}
              {o && d === start && <Button kind="quiet" disabled={worn} onClick={async () => notify(t('Marked as worn today'), await wearOutfit(profile.id, p.itemIds, code.id))}>{worn ? t('Worn') : t('Wear this')}</Button>}</div>
          </div>
        </li>) })}
    </ul>
    <CodeSheet open={!!edit} onClose={() => setEdit(null)} value={codeFor(planFor(edit ?? '')).id} onPick={(c) => void redo(edit!, c)} />
  </>
}

function History() {
  const { wears, plans, owned, codes, context } = useApp(), notify = useToast(), today = iso(), [month, setMonth] = useState(today.slice(0, 7)), [day, setDay] = useState(today)
  const first = new Date(`${month}-01T12:00:00`), count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  // Weeks start on the day the person's region expects.
  const loc = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }, weekStart = (loc.getWeekInfo?.() ?? loc.weekInfo ?? { firstDay: 1 }).firstDay % 7
  const lead = (first.getDay() - weekStart + 7) % 7, shift = (n: number) => setMonth(iso(new Date(first.getFullYear(), first.getMonth() + n, 1, 12)).slice(0, 7))
  const at = (d: string) => wears.filter((w) => w.date === d), show = [...at(day).map((w) => ({ ...w, worn: true })), ...(day >= today ? plans.filter((p) => p.date === day).map((p) => ({ ...p, worn: false })) : [])]
  return (
    <div className="md:grid md:grid-cols-2 md:gap-12">
      <div>
        <div className="flex items-center justify-between"><IconButton label={t('Previous month')} onClick={() => shift(-1)}><ChevronLeft className="rtl:-scale-x-100" /></IconButton><h2 className="title" aria-live="polite">{dateText(`${month}-01`, { month: 'long', year: 'numeric' })}</h2><IconButton label={t('Next month')} onClick={() => shift(1)}><ChevronRight className="rtl:-scale-x-100" /></IconButton></div>
        <div aria-hidden className="small mt-2 grid grid-cols-7 text-center text-wash">{Array.from({ length: 7 }, (_, i) => <span key={i}>{new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(2024, 0, 7 + weekStart + i))}</span>)}</div>
        <div className="grid grid-cols-7">{Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}{Array.from({ length: count }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, '0')}`, w = at(d).length, p = d >= today && plans.some((x) => x.date === d); return (
          <button key={d} type="button" aria-pressed={d === day} aria-current={d === today ? 'date' : undefined} aria-label={[dateText(d, { day: 'numeric', month: 'long' }), w ? t('outfit worn') : '', p ? t('outfit planned') : ''].filter(Boolean).join(', ')} onClick={() => setDay(d)} className={cx('relative grid min-h-12 min-w-0 place-items-center rounded-control text-[min(1rem,5vw)]', d === day && 'bg-indigo text-on-indigo', d === today && d !== day && 'font-bold underline underline-offset-4')}>{i + 1}{(w > 0 || p) && <span className={cx('absolute bottom-1.5 size-1.5 rounded-full border border-current', w > 0 && 'bg-current')} />}</button>) })}</div>
        <p className="small mt-2 text-wash">{t('A filled dot means worn, an open dot means planned.')}</p>
      </div>
      <div className="mt-8 md:mt-0"><h2 className="title">{dateText(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        {!show.length && <p className="mt-2 text-wash">{t('Nothing recorded for this day.')}</p>}
        {show.map((w) => { const code = codes.find((c) => c.id === w.dressCodeId) ?? codes[0]!, o = outfitFrom(w.itemIds, owned, context(code)); return <div key={w.id} className="mt-4 flex gap-4"><div className="w-36 shrink-0">{o ? <Plate outfit={o} still small /> : <Note>{t('These pieces have been deleted.')}</Note>}</div><div><p className="font-medium">{w.worn ? t('Worn') : t('Planned')}</p><p className="small text-wash">{code.label}</p>{o && <p className="small mt-1">{Object.values(o.items).map((i) => i.name).join(', ')}</p>}
          {w.worn && <Button className="mt-2" onClick={async () => { const { worn: _worn, ...row } = w; await db.wears.delete(w.id); notify(t('Removed from your calendar'), () => db.wears.put(row)) }}>{t('Remove')}</Button>}</div></div> })}
      </div>
    </div>
  )
}

interface TripState { weather: Weather; codes: Record<string, number>; packed: string[] }
function Trip() {
  const { owned, codes, context, profile, weather, types } = useApp(), key = `trip:${profile.id}`, [s, setS] = useState<TripState>({ weather, codes: { travel: 1, casual: 3 }, packed: [] }), [made, setMade] = useState<Packing | null>(null), [adding, setAdding] = useState(false), [loaded, setLoaded] = useState(false)
  if (!loaded) { setLoaded(true); void getKV<TripState>(key).then((x) => { if (x) setS(x) }) }
  const update = (x: Partial<TripState>) => { const n = { ...s, ...x }; setS(n); void setKV(key, n) }
  const total = Object.values(s.codes).reduce((a, b) => a + b, 0), rows = codes.filter((c) => s.codes[c.id])
  const build = () => { setMade(packTrip(owned, codes.flatMap((c) => Array.from({ length: s.codes[c.id] ?? 0 }, () => c)), s.weather, context(codes[0]!, { recent: new Map() }))); update({ packed: [] }) }
  const bySlot = useMemo(() => SLOTS.map((x) => ({ slot: x, items: made?.pack.filter((i) => typeOf(i, types).slot === x) ?? [] })).filter((x) => x.items.length), [made, types])
  const missing = made?.days.filter((d) => !d.outfit) ?? []
  return (
    <div className="max-w-2xl">
      <h2 className="title">{t('Pack for a trip')}</h2>
      <p className="mt-1 text-wash">{t('Say what the days are for. Almi reuses bottoms, shoes and layers so you carry less.')}</p>
      <ul className="mt-4 space-y-2">{rows.map((c) => <li key={c.id}><Slider label={c.label} min={0} max={14} value={s.codes[c.id]!} onChange={(n) => { const x = { ...s.codes, [c.id]: n }; if (!n) delete x[c.id]; update({ codes: x }) }} text={tn('{n} day', '{n} days', s.codes[c.id]!)} /></li>)}</ul>
      <Button className="mt-1" onClick={() => setAdding(true)}>{t('Add an occasion')}</Button>
      <div className="mt-5"><WeatherFields value={s.weather} onChange={(w) => update({ weather: w })} /></div>
      <Button kind="primary" className="mt-4 w-full" disabled={!total} onClick={build}>{tn('Make a list for {n} day', 'Make a list for {n} days', total)}</Button>
      {made && <>
        <Section title={tn('Pack {n} piece', 'Pack {n} pieces', made.pack.length)}>
          {missing.length > 0 && <div className="mb-4"><Note>{t('Nothing suitable for: {codes}.', { codes: [...new Set(missing.map((d) => d.code.label))].join(', ') })} <a className="underline underline-offset-4" href={href('gaps')}>{t('See what is missing')}</a></Note></div>}
          {bySlot.map((g) => <fieldset key={g.slot} className="mb-4"><legend className="small text-wash">{t(SLOT_LABELS[g.slot])}</legend>{g.items.map((i) => { const on = s.packed.includes(i.id); return <label key={i.id} className="flex min-h-14 items-center gap-3 border-b border-fold"><input type="checkbox" className="size-6 accent-indigo" checked={on} onChange={() => update({ packed: on ? s.packed.filter((x) => x !== i.id) : [...s.packed, i.id] })} /><Picture item={i} className="size-11" /><span className={cx('flex-1', on && 'text-wash line-through')}>{i.name}{i.laundry === 'wash' && <span className="small block text-wash">{t('In the wash')}</span>}</span></label> })}</fieldset>)}
          <p className="small text-wash">{t('Also pack underwear, socks, nightwear and chargers.')}</p>
        </Section>
        <Section title={t('Day by day')}><ol className="grid grid-cols-2 gap-4 sm:grid-cols-3">{made.days.map((d, n) => d.outfit && <li key={n}><Plate outfit={d.outfit} still small /><p className="small mt-1">{t('Day {n}', { n: n + 1 })}, {d.code.label}</p>{d.outfit.notes.map((x) => <p key={x.text} className="small text-wash">{tm(x)}</p>)}</li>)}</ol></Section>
      </>}
      <Sheet open={adding} onClose={() => setAdding(false)} title={t('Add an occasion')}><ul>{codes.filter((c) => !s.codes[c.id]).map((c) => <li key={c.id}><button type="button" className="min-h-12 w-full px-2 text-start" onClick={() => { update({ codes: { ...s.codes, [c.id]: 1 } }); setAdding(false) }}>{c.label}</button></li>)}</ul></Sheet>
    </div>
  )
}

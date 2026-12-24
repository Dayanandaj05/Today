import { Droplets, ListChecks, Plus, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { SLOT_LABELS, SLOTS } from '../data/taxonomy'
import { patchItems, removeItems } from '../db/db'
import { colourName, main } from '../engine/colour'
import { typeOf } from '../engine/outfit'
import type { Slot } from '../engine/types'
import { t, tn } from '../lib/i18n'
import { go, href } from '../lib/router'
import { FormBar } from '../ui/item-form'
import { Button, Choice, cx, Empty, IconButton, Screen, useToast } from '../ui/kit'
import { Picture } from '../ui/picture'
import { useApp } from '../ui/store'

export function Wardrobe() {
  const { owned, types, recent } = useApp(), notify = useToast(), [slot, setSlot] = useState<Slot | 'all' | 'wash'>('all'), [q, setQ] = useState(''), [sort, setSort] = useState('new'), [picked, setPicked] = useState<Set<string> | null>(null)
  const text = useDeferredValue(q.trim().toLowerCase())
  const slots = SLOTS.filter((s) => owned.some((i) => typeOf(i, types).slot === s)), washing = owned.filter((i) => i.laundry === 'wash').length
  const shown = useMemo(() => {
    const l = owned.filter((i) => (slot === 'all' || (slot === 'wash' ? i.laundry === 'wash' : typeOf(i, types).slot === slot)) && (!text || `${i.name} ${t(typeOf(i, types).label)} ${t(colourName(main(i)))} ${i.fabric}`.toLowerCase().includes(text)))
    return l.sort((a, b) => sort === 'new' ? b.createdAt - a.createdAt : sort === 'name' ? a.name.localeCompare(b.name) : (recent.get(b.id) ?? 1e6) - (recent.get(a.id) ?? 1e6))
  }, [owned, types, slot, text, sort, recent])
  const samples = owned.filter((i) => i.sample).map((i) => i.id)
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const bulk = async (f: (ids: string[]) => Promise<() => Promise<void>>, msg: string) => { const ids = [...picked!]; setPicked(null); notify(msg, await f(ids)) }
  return (
    <Screen title={t('Wardrobe')} wide action={<><IconButton label={picked ? t('Stop selecting') : t('Select several')} aria-pressed={!!picked} onClick={() => setPicked(picked ? null : new Set())} className={picked ? 'bg-fold' : ''}><ListChecks /></IconButton><Button kind="primary" onClick={() => go('add')}><Plus size={20} />{t('Add')}</Button></>}>
      {!owned.length ? <Empty title={t('Nothing here yet')} text={t('Five pieces are enough for a first outfit: two tops, two bottoms and a pair of shoes, or any mix you wear.')}><Button kind="primary" onClick={() => go('quick')}>{t('Add pieces quickly')}</Button><Button onClick={() => go('add')}>{t('Use photos')}</Button></Empty> : <>
        <div className="mb-3 flex flex-wrap gap-2">
          <input type="search" className="field min-w-32 !w-auto flex-1" placeholder={t('Search')} aria-label={t('Search your wardrobe')} value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field !w-auto" aria-label={t('Sort by')} value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">{t('Newest')}</option><option value="name">{t('Name')}</option><option value="rest">{t('Least worn')}</option></select>
        </div>
        <Choice scroll hideLabel label={t('Show')} value={slot} onChange={setSlot} options={[{ id: 'all' as const, label: t('All') }, ...(washing ? [{ id: 'wash' as const, label: t('In the wash') }] : []), ...slots.map((s) => ({ id: s, label: t(SLOT_LABELS[s]) }))]} />
        {samples.length > 0 && <p className="small mt-3 flex flex-wrap items-center gap-x-3 text-wash">{t('Sample pieces are included.')}<button type="button" className="min-h-12 font-medium text-indigo underline underline-offset-4" onClick={async () => notify(t('Sample wardrobe removed'), await removeItems(samples))}>{t('Remove samples')}</button></p>}
        <p role="status" className="sr-only">{tn('{n} piece shown', '{n} pieces shown', shown.length)}</p>
        {!shown.length && <Empty title={t('No matches')} text={t('Try another word or show everything.')}><Button onClick={() => { setQ(''); setSlot('all') }}>{t('Show everything')}</Button></Empty>}
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-x-3 gap-y-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {shown.map((i) => {
            const on = picked?.has(i.id), body = <><Picture item={i} className={cx('h-32 w-full transition-opacity duration-150 md:h-40', i.laundry === 'wash' && 'opacity-45')} /><span className="small mt-2 line-clamp-2 text-center">{i.name}</span>{i.laundry === 'wash' && <span className="small flex items-center justify-center gap-1 text-wash"><Droplets size={14} aria-hidden />{t('In the wash')}</span>}</>
            return <li key={i.id} className="[contain-intrinsic-size:auto_190px] [content-visibility:auto]">{picked ? <button type="button" aria-pressed={on} onClick={() => toggle(i.id)} className={cx('w-full rounded-control p-1', on ? 'bg-cloth ring-3 ring-indigo ring-inset' : 'ring-1 ring-fold ring-inset')}>{body}</button> : <a href={href(`item/${i.id}`)} className="block rounded-control p-1">{body}</a>}</li>
          })}
        </ul>
        {picked && <FormBar><p role="status" className="flex-1 self-center">{tn('{n} selected', '{n} selected', picked.size)}</p>
          <IconButton label={t('Delete selected')} disabled={!picked.size} onClick={() => void bulk(removeItems, tn('{n} piece deleted', '{n} pieces deleted', picked.size))}><Trash2 /></IconButton>
          <Button disabled={!picked.size} onClick={() => void bulk((ids) => patchItems(ids, { laundry: 'clean' }), t('Marked as clean'))}>{t('Clean')}</Button>
          <Button disabled={!picked.size} onClick={() => void bulk((ids) => patchItems(ids, { laundry: 'wash' }), t('Put in the wash'))}>{t('Wash')}</Button></FormBar>}
      </>}
    </Screen>
  )
}

import { Droplets, ListChecks, Search, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { FAMILIES, SLOTS, TAB_LABELS } from '../data/taxonomy'
import { patchItems, removeItems } from '../db/db'
import { colourName, main } from '../engine/colour'
import { typeOf } from '../engine/outfit'
import type { Item, Slot } from '../engine/types'
import { t, tn } from '../lib/i18n'
import { morph } from '../lib/morph'
import { go, href } from '../lib/router'
import { FormBar } from '../ui/item-form'
import { Button, cx, Empty, IconButton, Screen, useToast } from '../ui/kit'
import { Tile, tileLabel } from '../ui/picture'
import { useApp } from '../ui/store'
import { NoClothes } from './Today'

type Tab = Slot | 'all' | 'wash'
export function Wardrobe() {
  const { shelf, types, recent } = useApp(), notify = useToast(), [slot, setSlot] = useState<Tab>('all'), [family, setFamily] = useState<string | null>(null), [finding, setFinding] = useState(false), [q, setQ] = useState(''), [sort, setSort] = useState('new'), [picked, setPicked] = useState<Set<string> | null>(null)
  const text = useDeferredValue(q.trim().toLowerCase())
  const slots = SLOTS.filter((s) => shelf.some((i) => !i.unsorted && typeOf(i, types).slot === s)), washing = shelf.some((i) => i.laundry === 'wash')
  const names = useMemo(() => new Map(shelf.map((i) => [i.id, colourName(main(i))])), [shelf]), families = FAMILIES.filter((f) => [...names.values()].some((n) => f.names.includes(n)))
  const shown = useMemo(() => {
    const only = FAMILIES.find((f) => f.id === family)?.names
    const l = shelf.filter((i) => (slot === 'all' || (slot === 'wash' ? i.laundry === 'wash' : !i.unsorted && typeOf(i, types).slot === slot)) && (!only || only.includes(names.get(i.id)!)) && (!text || `${i.name} ${t(typeOf(i, types).label)} ${t(names.get(i.id)!)} ${t(i.fabric)}`.toLowerCase().includes(text)))
    return l.sort((a, b) => sort === 'new' ? b.createdAt - a.createdAt : sort === 'name' ? a.name.localeCompare(b.name) : (recent.get(b.id) ?? 1e6) - (recent.get(a.id) ?? 1e6))
  }, [shelf, types, slot, family, names, text, sort, recent])
  if (!shelf.length) return <NoClothes title={t('Wardrobe')} />
  const samples = shelf.filter((i) => i.sample).map((i) => i.id), tabs: [Tab, string][] = [['all', t('All')], ...slots.map((s): [Tab, string] => [s, t(TAB_LABELS[s])]), ...(washing ? [['wash', t('In the wash')] as [Tab, string]] : [])]
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const bulk = async (f: (ids: string[]) => Promise<() => Promise<void>>, msg: string) => { const ids = [...picked!]; setPicked(null); notify(msg, await f(ids)) }
  const reset = () => { setQ(''); setSlot('all'); setFamily(null) }
  const said = (i: Item) => `${tileLabel(i, types)}: ${i.name}`
  const body = (i: Item) => <><Tile item={i} label className={cx('size-full', i.laundry === 'wash' && 'opacity-45')} />{i.laundry === 'wash' && <span className="absolute end-1.5 top-1.5 text-[#241e18]"><Droplets size={18} aria-label={t('In the wash')} /></span>}</>
  return (
    <Screen title={t('Wardrobe')} wide action={<>
      <p role="status" className="small text-muted">{tn('{n} item', '{n} items', shown.length)}</p>
      <IconButton label={finding ? t('Close search') : t('Search and sort')} aria-expanded={finding} onClick={() => { setFinding(!finding); setQ('') }}><Search size={21} strokeWidth={1.7} /></IconButton>
      <IconButton label={picked ? t('Stop selecting') : t('Select several')} aria-pressed={!!picked} onClick={() => setPicked(picked ? null : new Set())} className={cx('-me-3', picked && 'bg-btn text-on-btn')}><ListChecks size={21} strokeWidth={1.7} /></IconButton>
    </>}>
      {finding && <div className="mb-2 flex flex-wrap gap-2">
        <input autoFocus type="search" className="field min-w-32 !w-auto flex-1" placeholder={t('Search')} aria-label={t('Search your wardrobe')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field !w-auto" aria-label={t('Sort by')} value={sort} onChange={(e) => setSort(e.target.value)}><option value="new">{t('Newest')}</option><option value="name">{t('Name')}</option><option value="rest">{t('Least worn')}</option></select>
      </div>}
      <fieldset className="-mx-5 min-w-0 border-b border-line md:mx-0"><legend className="sr-only">{t('Type')}</legend>
        <div className="no-bar flex gap-[22px] overflow-x-auto px-5 md:px-0">{tabs.map(([id, label]) => <label key={id} className="tab relative"><input type="radio" name="type" className="absolute inset-0 opacity-0" checked={slot === id} onChange={() => setSlot(id)} />{label}</label>)}</div>
      </fieldset>
      {families.length > 1 && <div role="group" aria-label={t('Colour')} className="no-bar -mx-5 flex overflow-x-auto px-[9px] py-2 md:mx-0 md:px-0">
        {families.map((f) => <button key={f.id} type="button" title={t(f.label)} aria-label={t(f.label)} aria-pressed={family === f.id} onClick={() => setFamily(family === f.id ? null : f.id)} className="grid size-12 shrink-0 place-items-center"><span className={cx('size-[26px] border border-line', family === f.id && 'outline-2 outline-offset-3 outline-ink')} style={{ background: f.hex }} /></button>)}
      </div>}
      {!shown.length && <Empty title={t('No matches')} text={t('Try another word or show everything.')}><Button onClick={reset}>{t('Show everything')}</Button></Empty>}
      <ul className="-mx-4 grid grid-cols-6 gap-1 md:mx-0 md:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
        {shown.map((i, n) => {
          const on = picked?.has(i.id), large = n % 8 < 2
          return <li key={i.id} className={cx('relative [content-visibility:auto] md:col-span-1 md:h-60', large ? 'col-span-3 h-[214px]' : 'col-span-2 h-[178px]')}>{picked
            ? <button type="button" aria-label={said(i)} aria-pressed={on} onClick={() => toggle(i.id)} className="block size-full">{body(i)}{on && <span aria-hidden className="absolute inset-0 grid place-items-start border-3 border-btn"><span className="grid size-7 place-items-center bg-btn text-on-btn">✓</span></span>}</button>
            : <a href={href(`item/${i.id}`)} aria-label={said(i)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); morph(e.currentTarget.querySelector('img'), () => go(`item/${i.id}`)) }} className="block size-full">{body(i)}</a>}</li>
        })}
      </ul>
      {samples.length > 0 && !picked && <p className="small mt-4 flex flex-wrap items-center gap-x-3 text-muted">{t('Sample clothes are included.')}<button type="button" className="min-h-12 font-medium text-ink underline underline-offset-4" onClick={async () => notify(t('Sample clothes removed'), await removeItems(samples))}>{t('Remove samples')}</button></p>}
      {picked && <FormBar><p role="status" className="flex-1 self-center">{tn('{n} selected', '{n} selected', picked.size)}</p>
        <IconButton label={t('Delete selected')} disabled={!picked.size} onClick={() => void bulk(removeItems, tn('{n} piece deleted', '{n} pieces deleted', picked.size))}><Trash2 size={21} strokeWidth={1.7} /></IconButton>
        <Button className="!px-3" disabled={!picked.size} onClick={() => void bulk((ids) => patchItems(ids, { laundry: 'clean' }), t('Marked as clean'))}>{t('Clean')}</Button>
        <Button className="!px-3" disabled={!picked.size} onClick={() => void bulk((ids) => patchItems(ids, { laundry: 'wash' }), t('Put in the wash'))}>{t('Wash')}</Button></FormBar>}
    </Screen>
  )
}

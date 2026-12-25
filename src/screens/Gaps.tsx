import { Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { db, getKV, setKV } from '../db/db'
import { countOutfits, listCores, missingRequired } from '../engine/outfit'
import { defaultPrice, type GapPlan } from '../engine/shop'
import type { GapRequest } from '../engine/gap.worker'
import { list, money, num, t, tn } from '../lib/i18n'
import { SLOT_LABELS } from '../data/taxonomy'
import { go } from '../lib/router'
import { colourName, main } from '../engine/colour'
import { ShopTabs } from './Shop'
import { Busy, Button, Field, cx, IconButton, Note, Screen, Section, Sheet, Swatch, useToast } from '../ui/kit'
import { useApp } from '../ui/store'

interface Saved { targets: Record<string, number>; prices: Record<string, number>; budget?: number }
export function Gaps() {
  const { profile, items, owned, codes, types, custom } = useApp(), { prefs } = profile, notify = useToast(), storeKey = `gaps:${profile.id}`
  const now = useMemo(() => new Map(codes.map((c) => [c.id, countOutfits(owned, c, prefs, types)])), [codes, owned, prefs, types])
  const [saved, setSaved] = useState<Saved | null>(null), [plan, setPlan] = useState<GapPlan | null>(null), [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle'), [adding, setAdding] = useState(false)
  useEffect(() => { void getKV<Saved>(storeKey).then((s) => setSaved(s ?? { targets: { 'smart-casual': Math.max(5, Math.min(20, (now.get('smart-casual') ?? 0) + 3)) }, prices: {}, budget: prefs.budget || undefined })) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const update = (s: Saved) => { setSaved(s); void setKV(storeKey, s) }
  const price = defaultPrice(prefs.currency), budget = saved?.budget ?? 0
  useEffect(() => {
  if (!saved) return
    setState('busy')
    const w = new Worker(new URL('../engine/gap.worker.ts', import.meta.url), { type: 'module' })
    const wait = setTimeout(() => w.postMessage({ items, targets: Object.entries(saved.targets).map(([codeId, count]) => ({ codeId, count })), codes, prefs, groups: profile.groups, custom, budget: saved.budget ?? 0, prices: saved.prices } satisfies GapRequest), 250)
    w.onmessage = (e: MessageEvent<GapPlan>) => { setPlan(e.data); setState('idle') }
    w.onerror = () => setState('failed')
    return () => { clearTimeout(wait); w.terminate() }
  }, [saved, items, codes, prefs, profile.groups, custom])
  /** Colours of the pieces you own that this one makes outfits with. */
  const partners = (p: GapPlan['picks'][number]) => [...new Set(codes.filter((c) => saved?.targets[c.id]).flatMap((c) => listCores([...owned, p.item], c, prefs, types, p.item)).flat().filter((i) => i.id !== p.item.id).map(main))].slice(0, 6)
  if (!saved) return <Screen title={t('Shop')}><ShopTabs at="gaps" /><Busy label={t('Loading')} /></Screen>
  const rows = codes.filter((c) => saved.targets[c.id] !== undefined), label = (id: string) => codes.find((c) => c.id === id)?.label ?? id
  const set = (id: string, n?: number) => { const targets = { ...saved.targets }; if (n === undefined) delete targets[id]; else targets[id] = Math.max(0, Math.min(60, n)); update({ ...saved, targets }) }
  return (
    <Screen title={t('Shop')}><ShopTabs at="gaps" />
      <h2 className="section">{t('How many outfits do you want?')}</h2><p className="mt-2 text-muted">{t('Outfits count as different when the top, bottom, one-piece or saree changes. Shoes and layers do not count.')}</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {rows.map((c) => { const miss = missingRequired(owned, c, prefs, types); return (
          <li key={c.id} className="flex flex-wrap items-center gap-1 py-2">
            <div className="min-w-[7rem] flex-1"><p className="font-medium">{c.label}</p><p className="small text-muted">{miss.length ? t('You have 0 now, because it needs {slot}', { slot: list(miss.map((s) => t(SLOT_LABELS[s]).toLowerCase())) }) : tn('You have {n} now', 'You have {n} now', now.get(c.id) ?? 0)}</p></div>
            <IconButton label={saved.targets[c.id]! > 0 ? t('Fewer {code} outfits', { code: c.label }) : t('Remove {code}', { code: c.label })} onClick={() => set(c.id, saved.targets[c.id]! > 0 ? saved.targets[c.id]! - 1 : undefined)}><Minus size={20} /></IconButton>
            <input aria-label={t('{code} outfits wanted', { code: c.label })} className="field !w-16 !px-1 text-center" type="number" inputMode="numeric" min={0} max={60} value={saved.targets[c.id]} onChange={(e) => set(c.id, Number(e.target.value) || 0)} />
            <IconButton label={t('More {code} outfits', { code: c.label })} onClick={() => set(c.id, saved.targets[c.id]! + 1)}><Plus size={20} /></IconButton>
          </li>) })}
      </ul>
      <Button className="mt-3" onClick={() => setAdding(true)}><Plus size={18} />{t('Add a dress code')}</Button>
      <div className="mt-6"><Field label={t('Budget in {currency}', { currency: prefs.currency })} hint={t('Leave empty for no limit.')}><input className="field" type="number" inputMode="decimal" min={0} value={saved.budget ?? ''} onChange={(e) => update({ ...saved, budget: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })} /></Field></div>

      <Section title={t('What to buy, most useful first')}>
        <div aria-live="polite">
          {state === 'busy' && <Busy label={t('Working out the shortest list')} />}
          {state === 'failed' && <Note tone="error">{t('The planner stopped. Change a number to try again.')}</Note>}
          {state === 'idle' && plan && (!rows.some((c) => saved.targets[c.id]! > 0) ? <p className="text-muted">{t('Add a dress code to start.')}</p> : !plan.picks.length ? <p>{plan.reached ? t('You already have enough. Nothing to buy.') : budget ? t('Nothing useful fits this budget. Raise it, or edit the prices below when a list appears.') : t('No single piece in your chosen categories gets you closer. Try switching on more categories in Preferences.')}</p> : <>
            <p>{plan.reached ? tn('One piece gets you there, for about {cost}.', '{n} pieces get you there, for about {cost}.', plan.picks.length, { cost: money(plan.spent, prefs.currency) }) : plan.stoppedBy === 'budget' ? t('This is as far as your budget goes, for about {cost}.', { cost: money(plan.spent, prefs.currency) }) : t('This gets you closer, but not all the way.')}</p>
            <ul className="mt-4 border-t border-line">{rows.filter((c) => plan.after[c.id] !== undefined).map((c) => <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-3"><span className="font-medium">{c.label}</span><span>{t('You have {x}, you would have {y}', { x: num(plan.before[c.id]!), y: num(plan.after[c.id]!) })}</span></li>)}</ul>
            <ol className="mt-6 border-t border-line">{plan.picks.map((p) => { const up = Object.entries(p.gains).filter(([, g]) => g > 0), total = up.reduce((n, [, g]) => n + g, 0), mates = partners(p); return (
              <li key={p.item.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 border-b border-line py-4">
                <Swatch hex={main(p.item)} className="!size-14" />
                <div className="min-w-[9rem] flex-1"><h3 className="font-semibold">{t(p.colourName)} {(p.type.custom ? p.type.label : t(p.type.label)).toLowerCase()}</h3>
                  <p className={cx(total > 0 && 'font-medium text-accent')}>{total > 0 ? tn('+{n} outfit', '+{n} outfits', total) : p.requiredFor.length ? t('Needed for {code}', { code: list(p.requiredFor.map(label)) }) : t('Works together with the next piece')}</p>
                  {rows.length > 1 && total > 0 && <p className="small text-muted">{list(up.map(([id, g]) => `${label(id)} +${num(g)}`))}</p>}
                  {mates.length > 0 && <p className="small mt-1.5 flex flex-wrap items-center gap-1.5 text-muted">{t('Works with your')} {mates.map((h) => <span key={h} title={t(colourName(h))}><Swatch hex={h} /><span className="sr-only">{t(colourName(h))}, </span></span>)}</p>}
                </div>
                <div className="flex w-full flex-wrap items-center gap-2"><label className="small flex flex-1 items-center gap-2">{t('Price')}<input className="field !w-28" type="number" inputMode="decimal" min={0} key={p.price} defaultValue={p.price} onBlur={(e) => Number(e.target.value) !== p.price && update({ ...saved, prices: { ...saved.prices, [p.type.id]: Math.max(0, Number(e.target.value)) } })} /></label>
                  <Button className="!min-h-12" aria-label={t('Check {name}', { name: p.item.name })} onClick={() => go(`buy?type=${encodeURIComponent(p.type.id)}&hex=${encodeURIComponent(main(p.item))}&price=${p.price}`)}>{t('Check')}</Button></div>
              </li>) })}</ol>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button onClick={async () => { const add = plan.picks.map((p) => ({ ...p.item, id: crypto.randomUUID(), profileId: profile.id, price: p.price, status: 'considering' as const, createdAt: Date.now() })); await db.items.bulkAdd(add); notify(t('Saved under Shop'), () => db.items.bulkDelete(add.map((i) => i.id))) }}>{t('Save this list')}</Button>
              {Object.keys(saved.prices).length > 0 && <Button kind="quiet" onClick={() => update({ ...saved, prices: {} })}>{t('Reset prices')}</Button>}
            </div>
            <p className="small mt-4 text-muted">{t('Prices are rough guesses to edit, not live prices. For example, a shirt starts at {cost}. The colours are suggestions: a similar quiet shade works too. The list is close to the shortest possible, not proven to be.', { cost: money(price(types.get('shirt')!), prefs.currency) })}</p>
          </>)}
        </div>
      </Section>
      <Sheet open={adding} onClose={() => setAdding(false)} title={t('Add a dress code')}><ul>{codes.filter((c) => saved.targets[c.id] === undefined).map((c) => <li key={c.id}><button type="button" className="flex min-h-12 w-full items-center justify-between px-2 text-start" onClick={() => { set(c.id, Math.max(5, (now.get(c.id) ?? 0) + 3)); setAdding(false) }}>{c.label}<span className="small text-muted">{tn('You have {n} now', 'You have {n} now', now.get(c.id) ?? 0)}</span></button></li>)}</ul><Button className="mt-3" onClick={() => go('codes')}>{t('Edit dress codes')}</Button></Sheet>
    </Screen>
  )
}

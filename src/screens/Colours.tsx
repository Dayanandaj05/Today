import { useMemo, useState } from 'react'
import { COMBOS, main, near } from '../engine/colour'
import { t, tn } from '../lib/i18n'
import { href } from '../lib/router'
import { Button, Choice, cx, Empty, Screen, Sheet, Swatch } from '../ui/kit'
import { Picture } from '../ui/picture'
import { useApp } from '../ui/store'

type Show = 'all' | 'ready' | 'one'
export function Colours({ start }: { start?: number }) {
  const { owned } = useApp(), [show, setShow] = useState<Show>(owned.length ? 'ready' : 'all'), [size, setSize] = useState(0), [open, setOpen] = useState<number | null>(start ?? null), [limit, setLimit] = useState(36)
  // For every combination: which of its colours do I own, and in which pieces?
  const rows = useMemo(() => {
    const own = new Map<number, Map<string, typeof owned>>()
    for (const i of owned) for (const [id, hits] of near(main(i))) for (const { colour } of hits) { const c = own.get(id) ?? new Map<string, typeof owned>(); c.set(colour.name, [...(c.get(colour.name) ?? []), i]); own.set(id, c) }
    return [...COMBOS].map(([id, colours]) => ({ id, colours, own: own.get(id) ?? new Map<string, typeof owned>() })).sort((a, b) => b.own.size / b.colours.length - a.own.size / a.colours.length || b.colours.length - a.colours.length || a.id - b.id)
  }, [owned])
  const list = rows.filter((r) => (!size || r.colours.length === size) && (show === 'all' || r.colours.length - r.own.size === (show === 'ready' ? 0 : 1))), pick = rows.find((r) => r.id === open)
  return (
    <Screen title={t('Colour combinations')} back wide>
      <p className="mb-4 max-w-prose text-wash">{t('348 combinations collected by Sanzo Wada in the 1930s, matched to the main colour of each piece you own.')}</p>
      <Choice scroll hideLabel label={t('Show')} value={show} onChange={(v) => { setShow(v); setLimit(36) }} options={[{ id: 'ready', label: t('I own every colour') }, { id: 'one', label: t('One colour away') }, { id: 'all', label: t('All') }]} />
      <div className="mt-2"><Choice scroll hideLabel label={t('Number of colours')} value={size} onChange={(v) => { setSize(v); setLimit(36) }} options={[{ id: 0, label: t('Any size') }, ...[2, 3, 4].map((n) => ({ id: n, label: tn('{n} colour', '{n} colours', n) }))]} /></div>
      <p role="status" className="small mt-3 text-wash">{tn('{n} combination', '{n} combinations', list.length)}</p>
      {!list.length && <Empty title={t('None yet')} text={t('Add more pieces, or look at every combination for ideas.')}><Button onClick={() => { setShow('all'); setSize(0) }}>{t('Show all')}</Button></Empty>}
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{list.slice(0, limit).map((r) => (
        <li key={r.id}><button type="button" onClick={() => setOpen(r.id)} className="w-full text-start">
          <span aria-hidden className="flex h-36 flex-col overflow-hidden rounded-plate">{r.colours.map((c) => <span key={c.name} className="flex-1" style={{ background: c.hex }} />)}</span>
          <span className="small mt-2 block font-medium">{t('Combination {n}', { n: r.id })}</span><span className="small line-clamp-2 text-wash">{r.colours.map((c) => c.name).join(', ')}</span></button></li>))}</ul>
      {list.length > limit && <Button className="mt-6 w-full" onClick={() => setLimit(limit + 60)}>{t('Show more')}</Button>}
      {pick && <Sheet open onClose={() => setOpen(null)} title={t('Combination {n}', { n: pick.id })}>
        <ul className="space-y-4">{pick.colours.map((c) => { const mine = pick.own.get(c.name) ?? []; return <li key={c.name}><div className="flex items-center gap-3"><Swatch hex={c.hex} className="!size-12" /><div><p className="font-medium">{c.name}</p><p className={cx('small', 'text-wash')}>{mine.length ? tn('{n} piece you own is close', '{n} pieces you own are close', mine.length) : t('Nothing close in your wardrobe')}</p></div></div>
          {mine.length > 0 && <ul className="no-bar mt-2 flex gap-2 overflow-x-auto">{mine.slice(0, 12).map((i) => <li key={i.id} className="shrink-0"><a href={href(`item/${i.id}`)} aria-label={i.name} className="block"><Picture item={i} className="h-20 w-16" /></a></li>)}</ul>}</li> })}</ul>
      </Sheet>}
    </Screen>
  )
}

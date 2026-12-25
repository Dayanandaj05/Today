import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { addSamples, setKV } from '../db/db'
import { generateOutfits, outfitFrom } from '../engine/outfit'
import type { Slot } from '../engine/types'
import { iso } from '../lib/dates'
import { t, tm } from '../lib/i18n'
import { go, href } from '../lib/router'
import { Button, cx, Empty, IconButton, Screen, useToast } from '../ui/kit'
import { keepLayout } from '../ui/layout'
import { DaySheet, occasionOf, weatherText } from '../ui/pickers'
import { Pieces } from '../ui/Pieces'
import { outfitPath, readSession, writeSession } from '../ui/session'
import { Combo, Stage } from '../ui/Stage'
import { useApp } from '../ui/store'
import { idsOf, remarks, useOutfitActions } from '../ui/use-outfit'

/** The first thing anyone sees with no clothes added: one sentence and two ways on. */
export function NoClothes({ title }: { title: string }) {
  const { profile } = useApp(), notify = useToast(), [busy, setBusy] = useState(false)
  return (
    <Screen title={title}>
      <div className="grid min-h-[60dvh] place-content-center bg-tile p-8 text-center text-[#241e18]">
        <p className="mx-auto max-w-[18rem] text-[1.25rem] font-semibold leading-[1.2]">{t('Add a top, a bottom and shoes to see your first outfit.')}</p>
        <div className="mx-auto mt-6 grid w-full max-w-[16rem] gap-2">
          <Button className="!bg-[#241e18] !text-[#fff]" onClick={() => go('add')}>{t('Add clothes')}</Button>
          <Button className="!border-[#241e18]" disabled={busy} onClick={async () => { setBusy(true); try { notify(t('Sample clothes added'), await addSamples(profile.id, profile.prefs.currency)) } catch { notify(t('Could not load the sample clothes. Try again.')) } finally { setBusy(false) } }}>{t('Try sample clothes')}</Button>
        </div>
      </div>
    </Screen>
  )
}

export function Today({ withItem }: { withItem?: string }) {
  const app = useApp(), { owned, items, profile, codes, codeId, weather, types, plans } = app
  const code = codes.find((c) => c.id === codeId)!, today = iso(), sessionKey = [profile.id, code.id, withItem, today].join('|'), old = useRef(readSession(sessionKey)).current
  const [at, setAt] = useState(old?.at ?? 0), [seed, setSeed] = useState(old?.seed ?? 0), [seen, setSeen] = useState(old?.seen ?? new Set<string>()), [hidden] = useState(old?.hidden ?? new Set<string>()), [swaps, setSwaps] = useState(old?.swaps ?? new Map<string, string[]>())
  const [sheet, setSheet] = useState(false), [swapping, setSwapping] = useState(false), [dir, setDir] = useState(1)
  // Likes and what was worn today shape the next set, not the one on screen, so nothing jumps under your thumb.
  const latest = useRef(app)
  useEffect(() => { latest.current = app })
  useEffect(() => { writeSession({ key: sessionKey, at, seed, seen, hidden, swaps }) }, [sessionKey, at, seed, seen, hidden, swaps])
  useEffect(() => { document.title = `${t('Today')} - Tana` }, [])
  const outfits = useMemo(() => {
    const a = latest.current.items === items ? latest.current : app, locks = withItem ? [withItem] : []
    const recent = new Map([...a.recent].filter(([, d]) => d > 0)), ctx = a.context(code, { weather, locks, seed, exclude: seen, recent })
    const fresh = generateOutfits(owned, ctx, 12)
    // Seen everything? Start again rather than running dry.
    const made = fresh.length || !seen.size ? fresh : generateOutfits(owned, { ...ctx, exclude: undefined }, 12)
    const plan = seed || withItem ? undefined : plans.find((p) => p.date === today && p.dressCodeId === code.id), planned = plan && outfitFrom(plan.itemIds, owned, ctx)
    return planned ? [planned, ...made.filter((o) => o.id !== planned.id)] : made
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `app` is read through a ref on purpose
  }, [owned, code, weather, seed, seen, plans, today, withItem, profile.prefs, profile.scan, types])
  const shown = outfits.filter((o) => !hidden.has(o.id)), index = Math.min(at, Math.max(0, shown.length - 1)), base = shown[index]
  const outfit = useMemo(() => { const ids = base && swaps.get(base.id); return (ids && outfitFrom(ids, owned, latest.current.context(code))) || base }, [base, swaps, owned, code])
  const act = useOutfitActions(outfit), with_ = withItem ? items.find((i) => i.id === withItem) : undefined

  const move = (n: 1 | -1) => {
    if (shown.length < 2) return
    setDir(n)
    // Past the last one there is a fresh set, so "next" never runs out.
    if (n === 1 && index === shown.length - 1 && shown.length >= 12) { setSeen(new Set([...seen, ...shown.map((o) => o.id)])); setSeed(seed + 1); setAt(0) } else setAt((index + n + shown.length) % shown.length)
  }
  const swap = (slot: Slot) => { const next = act.swap(slot); if (!next || !base) return; keepLayout(outfit!.id, next.id); setDir(0); setSwaps(new Map(swaps).set(base.id, idsOf(next))) }
  const occasion = occasionOf(code), under = with_ ? t('With {name}', { name: with_.name }) : `${weatherText(weather)}${occasion === code.label ? '' : ` · ${code.label}`}`
  const sheets = (
    <DaySheet open={sheet} onClose={() => setSheet(false)} value={code.id} onPick={(c) => { if (c.id === code.id) return; void setKV(`code:${profile.id}`, c.id); setAt(0); setSeed(0); setSeen(new Set()); setSwaps(new Map()); setSwapping(false) }}>
      {with_ && <Button className="mb-5 w-full" onClick={() => { setSheet(false); go('today', true) }}>{t('Show outfits without {name} too', { name: with_.name })}</Button>}
    </DaySheet>
  )
  if (!owned.length && !app.shelf.length) return <NoClothes title={t('Today')} />
  const header = (
    <header className="flex flex-wrap items-center gap-x-2 px-5 pb-2.5 pt-3 md:px-0">
      <div className="min-w-0 flex-[1_1_9rem]">
        <h1 className="title"><button type="button" onClick={() => setSheet(true)} className="-my-2 flex min-h-12 max-w-full items-center gap-2 py-2 text-start"><span className="min-w-0">{occasion}</span><ChevronDown size={20} strokeWidth={1.7} aria-hidden className="shrink-0" /><span className="sr-only">{t('Change occasion and weather')}</span></button></h1>
        <p className="small line-clamp-2 text-muted">{under}</p>
      </div>
      {outfit && <div className="-me-3 flex shrink-0 items-center">
        <IconButton label={t('Previous outfit')} disabled={shown.length < 2} onClick={() => move(-1)} className="!w-12"><ChevronLeft size={20} strokeWidth={1.7} className="rtl:-scale-x-100" /></IconButton>
        <p role="status" className="small -mx-2 text-muted"><span className="sr-only">{t('Outfit')} </span>{t('{n} of {total}', { n: index + 1, total: shown.length })}<span className="sr-only">: {Object.values(outfit.items).map((i) => i.name).join(', ')}</span></p>
        <IconButton label={t('Next outfit')} disabled={shown.length < 2} onClick={() => move(1)} className="!w-12"><ChevronRight size={20} strokeWidth={1.7} className="rtl:-scale-x-100" /></IconButton>
      </div>}
    </header>
  )
  if (!outfit) return (
    <div className="mx-auto max-w-2xl pb-28 md:px-10 md:pt-6">{header}
      <div className="px-5 md:px-0"><Empty title={hidden.size ? t('That was the last one') : t('No outfit for this yet')} text={hidden.size ? t('You have passed on every option for this occasion.') : with_ ? t('Nothing goes with {name} here. Try another occasion.', { name: with_.name }) : t('An outfit needs a top and a bottom, a one-piece, or a saree and blouse that suit the occasion.')}>
        <Button kind="primary" onClick={() => setSheet(true)}>{t('Change occasion')}</Button><Button onClick={() => go('add')}>{t('Add clothes')}</Button><Button onClick={() => go('gaps')}>{t('See what is missing')}</Button>
      </Empty></div>{sheets}
    </div>
  )
  const detail = outfitPath(act.ids), notes = remarks(outfit)
  return (
    <div data-onescreen className="flex min-h-[calc(100dvh-4rem-env(safe-area-inset-bottom))] flex-col md:grid md:h-dvh md:min-h-0 md:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] md:grid-rows-[auto_auto_1fr] md:gap-x-10 md:pe-10">
      <div className="md:col-start-2 md:row-start-1 md:pt-6">{header}</div>
      <section aria-roledescription={t('carousel')} aria-label={t('Outfit suggestions')} className="flex min-h-72 flex-1 flex-col md:col-start-1 md:row-span-3 md:row-start-1 md:min-h-0">
        <Stage outfit={outfit} group={base!.id} dir={dir} className="flex-1" onSwipe={shown.length > 1 ? move : undefined} onTap={(slot) => (swapping ? swap(slot) : go(detail))} tapLabel={(_, name) => (swapping ? t('Swap {name}', { name }) : t('{name}, see outfit details', { name }))} />
      </section>
      <div className="md:col-start-2 md:row-start-2">
        <a href={href(detail)} className="block px-5 pb-3 pt-3.5 md:px-0">
          <p aria-live="polite" className="reason">{swapping ? t('Tap a piece to change it. The rest stays.') : tm(outfit.reason)}</p>
          {!swapping && notes.length > 0 && <p className="small mt-1 text-muted">{notes[0]}</p>}
          <Combo wada={outfit.wada} className="mt-2" /><span className="sr-only">{t('See outfit details')}</span>
        </a>
        <div className="flex flex-wrap gap-2 px-5 pb-3.5 md:px-0">
          <Button kind="primary" className="flex-1" aria-pressed={act.worn} onClick={() => void act.wear()}>{act.worn ? <><Check size={20} aria-hidden />{t('Wearing this')}</> : t('Wear this')}</Button>
          <Button className={cx('!min-w-[6.5rem]', swapping && '!border-ink')} aria-pressed={swapping} onClick={() => setSwapping(!swapping)}>{swapping ? t('Done') : t('Swap')}</Button>
        </div>
      </div>
      <div className="hidden overflow-y-auto pb-8 md:col-start-2 md:row-start-3 md:block"><Pieces outfit={outfit} onSwap={swap} /></div>
      {sheets}
    </div>
  )
}

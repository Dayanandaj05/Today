import { Check, ChevronDown, ChevronLeft, ChevronRight, Heart, Lock, LockOpen, Share2, Shuffle, ThumbsDown } from 'lucide-react'
import { LazyMotion, m, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SLOT_LABELS } from '../data/taxonomy'
import { db, setKV, wearOutfit } from '../db/db'
import { uid } from '../engine/make'
import { generateOutfits, outfitFrom } from '../engine/outfit'
import type { Outfit, Relaxed, Slot } from '../engine/types'
import { iso } from '../lib/dates'
import { t, tm } from '../lib/i18n'
import { go, href } from '../lib/router'
import { Button, cx, Empty, IconButton, Note, Screen, Sheet, Swatch, useToast } from '../ui/kit'
import { CodeSheet, WeatherLabel, WeatherSheet } from '../ui/pickers'
import { Picture } from '../ui/picture'
import { Plate } from '../ui/Plate'
import { shareOutfit } from '../ui/share'
import { useApp } from '../ui/store'

const features = () => import('../ui/motion').then((x) => x.default)
const RELAXED: Record<Relaxed, string> = {
  recent: 'Includes something you wore recently, because there was no fresh option.', weather: 'Not ideal for this weather, but the closest you have.',
  formality: 'A little off this dress code, but the closest you have.', laundry: 'Something here is in the wash.',
}

export function Today({ withItem }: { withItem?: string }) {
  const app = useApp(), { owned, items, profile, codes, codeId, weather, types, wears, plans, feedback } = app, notify = useToast(), calm = useReducedMotion()
  const code = codes.find((c) => c.id === codeId)!, today = iso()
  const [at, setAt] = useState(0), [seed, setSeed] = useState(0), [locks, setLocks] = useState<string[]>(() => (withItem ? [withItem] : [])), [seen, setSeen] = useState<Set<string>>(new Set()), [hidden, setHidden] = useState<Set<string>>(new Set())
  const [sheet, setSheet] = useState<'code' | 'weather' | 'wada' | null>(null), dir = useRef(1)
  // Likes and what was worn today shape the next set, not the one on screen, so nothing jumps under your thumb.
  const latest = useRef(app)
  useEffect(() => { latest.current = app })
  const outfits = useMemo(() => {
    const a = latest.current.items === items ? latest.current : app
    const recent = new Map([...a.recent].filter(([, d]) => d > 0)), ctx = a.context(code, { weather, locks, seed, exclude: seen, recent })
    const fresh = generateOutfits(owned, ctx, 12)
    // Shuffled through everything? Start again rather than running dry.
    const made = fresh.length || !seen.size ? fresh : generateOutfits(owned, { ...ctx, exclude: undefined }, 12)
    const plan = seed || locks.length ? undefined : plans.find((p) => p.date === today && p.dressCodeId === code.id), planned = plan && outfitFrom(plan.itemIds, owned, ctx)
    return planned ? [planned, ...made.filter((o) => o.id !== planned.id)] : made
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `app` is read through a ref on purpose
  }, [owned, code, weather, locks, seed, seen, plans, today, profile.prefs, profile.scan, types])
  const shown = outfits.filter((o) => !hidden.has(o.id)), index = Math.min(at, Math.max(0, shown.length - 1)), outfit = shown[index]
  const restart = () => { setAt(0); setSeed(0); setSeen(new Set()) }
  const move = (n: number) => { dir.current = n; setAt((index + n + shown.length) % shown.length) }
  const shuffle = () => { dir.current = 1; setSeen(new Set(shown.slice(0, index + 1).map((o) => o.id).concat(locks.length ? [...seen] : []))); setSeed((s) => s + 1); setAt(0) }
  const ids = outfit ? Object.values(outfit.items).map((i) => i.id) : [], key = (x: string[]) => [...x].sort().join('+')
  const worn = wears.find((w) => w.date === today && key(w.itemIds) === key(ids)), liked = feedback.find((f) => f.value === 1 && key(f.itemIds) === key(ids))
  const rate = async (value: 1 | -1) => { const id = uid(); await db.feedback.add({ id, profileId: profile.id, itemIds: ids, value, at: Date.now() }); return id }

  const chips = (
    <div className="no-bar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1 md:mb-5">
      <button type="button" className="chip" onClick={() => setSheet('code')}><span className="sr-only">{t('Dress code')}</span>{code.label}<ChevronDown size={18} aria-hidden /></button>
      <button type="button" className="chip" onClick={() => setSheet('weather')}><span className="sr-only">{t('Weather')}</span><WeatherLabel w={weather} /><ChevronDown size={18} aria-hidden /></button>
    </div>
  )
  const sheets = <>
    <CodeSheet open={sheet === 'code'} onClose={() => setSheet(null)} value={code.id} onPick={(c) => { void setKV(`code:${profile.id}`, c.id); restart() }} />
    <WeatherSheet open={sheet === 'weather'} onClose={() => setSheet(null)} />
  </>
  if (!owned.length) return <Screen title={t('Today')}><Empty title={t('Your outfits will appear here')} text={t('Add two tops, two bottoms and a pair of shoes, or any five pieces you wear. It takes about two minutes.')}><Button kind="primary" onClick={() => go('quick')}>{t('Add pieces quickly')}</Button><Button onClick={() => go('add')}>{t('Use photos')}</Button></Empty></Screen>
  if (!outfit) return (
    <Screen title={t('Today')}>{chips}
      <Empty title={hidden.size ? t('That was the last one') : t('No outfit for {code} yet', { code: code.label })} text={hidden.size ? t('You have passed on every option for this dress code.') : locks.length ? t('Nothing goes with the locked piece here. Unlock it, or try another dress code.') : t('An outfit needs a top and a bottom, a one-piece, or a saree and blouse that suit this dress code.')}>
        {locks.length > 0 && <Button kind="primary" onClick={() => { setLocks([]); restart() }}>{t('Unlock')}</Button>}
        {hidden.size > 0 && <Button kind="primary" onClick={() => { setHidden(new Set()); restart() }}>{t('Show them again')}</Button>}
        <Button onClick={() => setSheet('code')}>{t('Change dress code')}</Button><Button onClick={() => go('gaps')}>{t('See what is missing')}</Button>
      </Empty>{sheets}
    </Screen>
  )
  return (
    <Screen title={t('Today')} wide>
      <div className="md:grid md:grid-cols-[minmax(0,min(26rem,38vw))_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:items-start md:gap-x-12">
        <div className="md:col-start-2 md:row-start-1">{chips}</div>
        <div className="md:col-start-1 md:row-span-2 md:row-start-1">
          <section aria-roledescription={t('carousel')} aria-label={t('Outfit suggestions')} className="relative">
            <LazyMotion features={features}>
              <m.div key={outfit.id} initial={calm ? false : { opacity: 0, x: 40 * dir.current }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                drag={shown.length > 1 ? 'x' : false} dragDirectionLock dragSnapToOrigin dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 70 || Math.abs(i.velocity.x) > 500) move(i.offset.x < 0 ? 1 : -1) }} style={{ touchAction: 'pan-y' }}>
                <Plate outfit={outfit} still={!!calm} className="max-h-[43dvh] min-h-56 w-full md:max-h-none" />
              </m.div>
            </LazyMotion>
          </section>
          <div className="flex items-center justify-between">
            <IconButton label={t('Previous outfit')} disabled={shown.length < 2} onClick={() => move(-1)} className="-ms-2"><ChevronLeft className="rtl:-scale-x-100" /></IconButton>
            <p role="status" className="small text-wash"><span className="sr-only">{t('Outfit')} </span>{t('{n} of {total}', { n: index + 1, total: shown.length })}<span className="sr-only">: {Object.values(outfit.items).map((i) => i.name).join(', ')}</span></p>
            <IconButton label={t('Next outfit')} disabled={shown.length < 2} onClick={() => move(1)} className="-me-2"><ChevronRight className="rtl:-scale-x-100" /></IconButton>
          </div>
        </div>
        <div className="md:col-start-2 md:row-start-2">
          <p className="text-lg leading-snug font-medium">{tm(outfit.reason)}</p>
          {(outfit.notes.length > 0 || outfit.relaxed.length > 0) && <div className="mt-2"><Note>{[...outfit.relaxed.map((r) => t(RELAXED[r])), ...outfit.notes.map(tm)].map((x) => <p key={x}>{x}</p>)}</Note></div>}
          <div className="mt-3 flex flex-wrap items-center gap-1">
            <Button kind="primary" className="flex-1 md:flex-none md:px-8" aria-pressed={!!worn} onClick={async () => { if (worn) { await db.wears.delete(worn.id); notify(t('No longer marked as worn')) } else notify(t('Marked as worn today'), await wearOutfit(profile.id, ids, code.id)) }}>{worn ? <><Check size={20} />{t('Wearing this')}</> : t('Wear this')}</Button>
            <IconButton label={t('Shuffle')} onClick={shuffle}><Shuffle /></IconButton>
            <IconButton label={t('Like this outfit')} aria-pressed={!!liked} onClick={async () => { if (liked) await db.feedback.delete(liked.id); else { await rate(1); notify(t('Liked. You will see more like this.')) } }}><Heart className={cx('transition-transform duration-150', liked && 'scale-110 fill-current')} /></IconButton>
            <IconButton label={t('Not for me')} onClick={async () => { const o = outfit, id = await rate(-1); setHidden((h) => new Set(h).add(o.id)); notify(t('You will see less like this.'), async () => { await db.feedback.delete(id); setHidden((h) => { const n = new Set(h); n.delete(o.id); return n }) }) }}><ThumbsDown /></IconButton>
            <IconButton label={t('Share as an image')} onClick={async () => { try { if ((await shareOutfit(outfit, types)) === 'saved') notify(t('Image saved')) } catch { notify(t('Could not make the image. Try again.')) } }}><Share2 /></IconButton>
          </div>
          {outfit.wada && <button type="button" onClick={() => setSheet('wada')} className="small mt-2 flex min-h-12 items-center gap-2 text-start text-wash underline underline-offset-4"><span aria-hidden className="flex">{outfit.wada.colours.map((c) => <span key={c.name} className="h-5 w-4" style={{ background: c.hex }} />)}</span>{t('Combination {n}', { n: outfit.wada.id })}</button>}
          <h2 className="title mt-5">{t('In this outfit')}</h2>
          <p className="small text-wash">{t('Lock a piece to keep it when you shuffle.')}</p>
          <ul className="mt-2 divide-y divide-fold">{(Object.entries(outfit.items) as [Slot, Outfit['items'][Slot]][]).map(([slot, i]) => { const on = locks.includes(i!.id); return (
            <li key={slot} className="flex items-center gap-3 py-1.5">
              <a href={href(`item/${i!.id}`)} className="flex min-w-0 flex-1 items-center gap-3 rounded-control"><Picture item={i!} className="size-12 shrink-0" /><span className="min-w-0"><span className="block truncate font-medium">{i!.name}</span><span className="small text-wash">{t(SLOT_LABELS[slot])}</span></span></a>
              <IconButton label={on ? t('Unlock {name}', { name: i!.name }) : t('Lock {name}', { name: i!.name })} aria-pressed={on} className={on ? 'bg-indigo text-on-indigo' : ''} onClick={() => { const next = on ? locks.filter((x) => x !== i!.id) : [...locks, i!.id]; setLocks(next); setSeen(new Set()); setAt(0) }}>{on ? <Lock size={20} /> : <LockOpen size={20} />}</IconButton>
            </li>) })}</ul>
        </div>
      </div>
      {sheets}
      {outfit.wada && <Sheet open={sheet === 'wada'} onClose={() => setSheet(null)} title={t('Combination {n}', { n: outfit.wada.id })} hint={t('From A Dictionary of Colour Combinations by Sanzo Wada, 1930s Japan. Matches are close, not exact.')}>
        <ul className="divide-y divide-fold">{outfit.wada.colours.map((c) => { const i = Object.values(outfit.items).find((x) => x.id === c.itemId); return <li key={c.name} className="flex items-center gap-4 py-2"><Swatch hex={c.hex} className="!size-12" /><span><span className="block font-medium">{c.name}</span><span className="small text-wash">{i ? t('Close to your {name}', { name: i.name }) : t('Not in this outfit')}</span></span></li> })}</ul>
        <Button className="mt-4" onClick={() => go(`colours?id=${outfit.wada!.id}`)}>{t('Browse combinations')}</Button>
      </Sheet>}
    </Screen>
  )
}

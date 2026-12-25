import { Check, Shuffle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { generateOutfits, outfitFrom } from '../engine/outfit'
import type { Slot } from '../engine/types'
import { list, t, tm } from '../lib/i18n'
import { back, go } from '../lib/router'
import { Button, cx, Empty, Screen, Section, Swatch } from '../ui/kit'
import { Pieces } from '../ui/Pieces'
import { carry, outfitPath } from '../ui/session'
import { Combo, Stage } from '../ui/Stage'
import { useApp } from '../ui/store'
import { idsOf, remarks, useOutfitActions } from '../ui/use-outfit'
import { useToast } from '../ui/kit'

export function OutfitPage({ ids }: { ids: string[] }) {
  const app = useApp(), { owned, codes, codeId, context } = app, notify = useToast(), code = codes.find((c) => c.id === codeId)!, key = ids.join('+')
  const outfit = useMemo(() => outfitFrom(key.split('+'), owned, context(code)) ?? undefined, [key, owned, context, code])
  const act = useOutfitActions(outfit), [locks, setLocks] = useState<string[]>([]), [group] = useState(key), [seed, setSeed] = useState(1)
  if (!outfit) return <Screen title={t('Outfit')} back><Empty title={t('This outfit is gone')} text={t('One of its pieces may have been deleted.')}><Button onClick={() => go('today', true)}>{t('Go to Today')}</Button></Empty></Screen>
  const change = (to: string[]) => { carry(act.ids, to); go(outfitPath(to), true, true) }
  const swap = (slot: Slot) => { const next = act.swap(slot); if (next) change(idsOf(next)) }
  const rest = () => {
    const next = generateOutfits(owned, context(code, { locks, seed, exclude: new Set([outfit.id]) }), 1)[0]
    setSeed(seed + 1)
    if (next) change(idsOf(next)); else notify(t('Nothing else goes with the locked pieces.'))
  }
  const meets = act.meets(), notes = remarks(outfit), quiet = '!min-h-12 flex-1 !px-2'
  return (
    <Screen title={t('Outfit')} back wide>
      <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] md:items-start md:gap-10">
        <Stage outfit={outfit} group={group} dir={0} className="-mx-5 h-[min(54dvh,30rem)] min-h-72 md:sticky md:top-6 md:mx-0 md:h-[min(80dvh,46rem)]" onTap={swap} tapLabel={(_, name) => t('Swap {name}', { name })} />
        <div>
          <p aria-live="polite" className="reason mt-3.5 md:mt-0">{tm(outfit.reason)}</p>
          <Combo wada={outfit.wada} className="mt-2" />
          <div className="mt-4"><Pieces outfit={outfit} onSwap={swap} locks={locks} onLock={(id) => setLocks(locks.includes(id) ? locks.filter((x) => x !== id) : [...locks, id])} /></div>
          <Button className="mt-3 w-full" disabled={!locks.length || locks.length >= act.ids.length} onClick={rest}><Shuffle size={18} strokeWidth={1.7} aria-hidden />{locks.length ? t('Change everything else') : t('Lock a piece to change the rest')}</Button>
          <Section title={t('Why it works')}>
            <ul className="space-y-2">
              <li>{meets.length ? t('Fits {codes}.', { codes: list(meets.map((c) => c.label)) }) : t('It does not fully meet any of your dress codes.')}</li>
              {notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
            {outfit.wada && <ul className="mt-4 border-t border-line">{outfit.wada.colours.map((c) => { const i = Object.values(outfit.items).find((x) => x.id === c.itemId); return <li key={c.name} className="flex min-h-14 items-center gap-3 border-b border-line py-2"><Swatch hex={c.hex} className="!size-9" /><span><span className="block font-medium">{c.name}</span><span className="small text-muted">{i ? t('Close to your {name}', { name: i.name }) : t('Not in this outfit, only behind it')}</span></span></li> })}</ul>}
            <p className="small mt-3 text-muted">{outfit.wada ? (outfit.wada.partial ? t('Only part of this outfit is in the combination. It is the closest one in the book.') : t('From A Dictionary of Colour Combinations by Sanzo Wada, 1930s Japan. Matches are close, not exact.')) : t('No combination in the book is close to these colours, so the background stays plain.')}</p>
            {outfit.wada && <Button kind="quiet" className="-ms-3" onClick={() => go(`colours?id=${outfit.wada!.id}`)}>{t('Browse combinations')}</Button>}
          </Section>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button className={cx(quiet, act.liked && '!border-ink')} aria-pressed={act.liked} onClick={() => void act.like()}>{act.liked ? <><Check size={18} aria-hidden />{t('Liked')}</> : t('Like')}</Button>
            <Button className={quiet} onClick={async () => { await act.reject(); back() }}>{t('Not for me')}</Button>
            <Button className={quiet} onClick={() => void act.share()}>{t('Share')}</Button>
          </div>
          <div data-formbar className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 mt-4 border-t border-line bg-bg px-5 py-3 md:bottom-0 md:mx-0 md:px-0">
            <Button kind="primary" className="w-full" aria-pressed={act.worn} onClick={() => void act.wear()}>{act.worn ? <><Check size={20} aria-hidden />{t('Wearing this')}</> : t('Wear this')}</Button>
          </div>
        </div>
      </div>
    </Screen>
  )
}

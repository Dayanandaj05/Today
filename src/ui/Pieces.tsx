import { Lock, LockOpen, RefreshCw } from 'lucide-react'
import { SLOT_LABELS } from '../data/taxonomy'
import { main, colourName } from '../engine/colour'
import type { Item, Outfit, Slot } from '../engine/types'
import { t } from '../lib/i18n'
import { href } from '../lib/router'
import { Button, IconButton } from './kit'
import { Tile } from './picture'

/** Every piece of an outfit, with a way to change one while the rest stays. */
export function Pieces({ outfit, onSwap, locks, onLock }: { outfit: Pick<Outfit, 'items'>; onSwap: (s: Slot) => void; locks?: string[]; onLock?: (id: string) => void }) {
  return (
    <ul className="border-t border-line">{(Object.entries(outfit.items) as [Slot, Item][]).map(([slot, i]) => { const on = !!locks?.includes(i.id); return (
      <li key={slot} className="flex items-center gap-1 border-b border-line py-2">
        <a href={href(`item/${i.id}`)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3"><Tile item={i} thumb className="size-14 shrink-0" /><span className="min-w-0"><span className="line-clamp-2 font-medium">{i.name}</span><span className="small text-muted">{t(SLOT_LABELS[slot])}, {t(colourName(main(i))).toLowerCase()}</span></span></a>
        {onLock && <IconButton label={on ? t('Unlock {name}', { name: i.name }) : t('Lock {name}', { name: i.name })} aria-pressed={on} className={on ? 'bg-btn text-on-btn' : ''} onClick={() => onLock(i.id)}>{on ? <Lock size={20} strokeWidth={1.7} /> : <LockOpen size={20} strokeWidth={1.7} />}</IconButton>}
        <Button aria-label={t('Swap {name}', { name: i.name })} disabled={on} onClick={() => onSwap(slot)} className="!min-h-12 !px-3"><RefreshCw size={16} strokeWidth={1.7} aria-hidden />{t('Swap')}</Button>
      </li>) })}</ul>
  )
}

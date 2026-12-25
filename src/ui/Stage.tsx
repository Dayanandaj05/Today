import { AnimatePresence, LazyMotion, m, useReducedMotion } from 'motion/react'
import { useMemo, useRef } from 'react'
import type { Outfit, Slot, WadaMatch } from '../engine/types'
import { list, t } from '../lib/i18n'
import { cx } from './kit'
import { type Box, stageOf } from './layout'
import { Picture } from './picture'

const features = () => import('./motion').then((x) => x.default)
type Look = Pick<Outfit, 'items' | 'wada'> & { id?: string }
const box = (b: { x: number; y: number; w: number; h: number }) => ({ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` })
const said = (o: Look) => t('Outfit: {items}', { items: list(Object.values(o.items).map((i) => i.name)) })
/** A photo that was never cut out fills its block. Cut-outs stand in front of it. */
const place = (b: Box, blocks: { x: number; y: number; w: number; h: number }[]) => (b.item.whole && b.home !== undefined ? { ...box(blocks[b.home]!), zIndex: 0 } : { ...box(b), zIndex: b.z })

/** An outfit standing on its colour combination, without motion. Used for small previews. */
export function Plate({ outfit, className }: { outfit: Look; className?: string }) {
  const s = useMemo(() => stageOf(outfit), [outfit])
  return (
    <div role="img" aria-label={said(outfit)} className={cx('relative aspect-[5/7] overflow-hidden', className)}>
      {s.blocks.map((b, i) => <span key={i} className="absolute" style={{ ...box(b), background: s.paint[i] }} />)}
      {s.boxes.map((b) => <span key={b.slot} className="absolute" style={place(b, s.blocks)}><Picture item={b.item} worn bare eager className="size-full" /></span>)}
    </div>
  )
}

const LEAVE = { leave: ({ dir, calm }: { dir: number; calm: boolean | null }) => ({ opacity: 0, x: calm ? 0 : -dir * 60, transition: { duration: calm ? 0 : 0.3, ease: [0.4, 0, 1, 1] as const } }) }
const ENTER = [0.22, 1, 0.36, 1] as const
/**
 * The outfit on Today and on its own page. Going to the next one, the blocks slide in first and the garments
 * follow. A swipe moves the outfit with the finger. Buttons do the same job, so nothing depends on the gesture.
 */
export function Stage({ outfit, dir = 1, group, className, onSwipe, onTap, tapLabel }: { outfit: Look; /** 1 next, -1 previous, 0 when one piece was swapped */ dir?: number; /** Stays the same while pieces of one outfit are swapped */ group?: string; className?: string; onSwipe?: (n: 1 | -1) => void; /** Tapping a garment, when that does something */ onTap?: (slot: Slot) => void; tapLabel?: (slot: Slot, name: string) => string }) {
  const s = useMemo(() => stageOf(outfit), [outfit]), calm = useReducedMotion(), moved = useRef(false), key = outfit.id ?? ''
  const still = dir === 0, gid = group ?? key
  return (
    <LazyMotion features={features}>
      <m.div className={cx('relative overflow-hidden', className)} drag={onSwipe && !calm ? 'x' : false} dragDirectionLock dragSnapToOrigin dragElastic={0.9} dragConstraints={{ left: 0, right: 0 }} dragTransition={{ bounceStiffness: 420, bounceDamping: 42 }} style={{ touchAction: 'pan-y' }}
        onPointerDown={() => { moved.current = false }} onDragStart={() => { moved.current = true }} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 60 || Math.abs(i.velocity.x) > 450) onSwipe?.(i.offset.x < 0 ? 1 : -1) }}>
        {!onTap && <p className="sr-only" role="img" aria-label={said(outfit)} />}
        <AnimatePresence initial={false}>
          <m.div key={`b${key}`} aria-hidden className="absolute inset-0" exit={{ opacity: 0.999 }} transition={{ duration: 0.42 }}>
            {s.blocks.map((b, i) => <m.span key={i} className="absolute" style={{ ...box(b), background: s.paint[i] }} initial={calm ? false : still ? { opacity: 0 } : { x: dir >= 0 ? '110vw' : '-110vw' }} animate={{ x: 0, opacity: 1 }} transition={{ duration: still ? 0.22 : 0.42, ease: still ? 'easeOut' : ENTER, delay: calm || still ? 0 : i * 0.03 }} />)}
          </m.div>
        </AnimatePresence>
        <AnimatePresence initial={false} custom={{ dir, calm }}>
          {s.boxes.map((b, i) => {
            const inside = <Picture item={b.item} worn eager className="pointer-events-none size-full" />
            return (
              <m.div key={`${gid}${b.slot}${b.item.id}`} className="absolute" style={place(b, s.blocks)} initial={calm ? { opacity: 0 } : { opacity: 0, x: still ? 0 : dir * 90, y: still ? -14 : 0 }} animate={{ opacity: 1, x: 0, y: 0 }} variants={LEAVE} custom={{ dir, calm }} exit="leave" transition={{ duration: calm ? 0 : 0.42, ease: ENTER, delay: calm || still ? 0 : 0.08 + i * 0.04 }}>
                {onTap ? <button type="button" className="size-full min-h-12 min-w-12" aria-label={tapLabel?.(b.slot, b.item.name) ?? b.item.name} onClick={() => { if (!moved.current) onTap(b.slot) }}>{inside}</button> : inside}
              </m.div>
            )
          })}
        </AnimatePresence>
      </m.div>
    </LazyMotion>
  )
}

/** The matched colours and their number. Says so when only part of the outfit is in the combination. */
export const Combo = ({ wada, className }: { wada?: WadaMatch; className?: string }) => wada ? (
  <span className={cx('flex flex-wrap items-center gap-x-2.5 gap-y-1', className)}><span aria-hidden className="flex h-4 w-[88px] shrink-0">{wada.colours.map((c) => <i key={c.name} className="flex-1" style={{ background: c.hex }} />)}</span><span className="small min-w-0 text-muted">{wada.partial ? t('Closest to colour combination {n}', { n: wada.id }) : t('Colour combination {n}', { n: wada.id })}</span></span>
) : <span className={cx('small text-muted', className)}>{t('No combination in the book is close to these colours')}</span>

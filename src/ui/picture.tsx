import { type CSSProperties, useEffect, useState } from 'react'
import { shortLabel } from '../data/taxonomy'
import { db } from '../db/db'
import { colourName, distance, main, toLab } from '../engine/colour'
import { typeOf, type TypeMap } from '../engine/outfit'
import type { Item } from '../engine/types'
import { t } from '../lib/i18n'
import { cx } from './kit'
import { useApp } from './store'

/** Object URLs for stored pictures. Kept for the session, oldest dropped first. */
const urls = new Map<string, string>(), pending = new Map<string, Promise<string | null>>()
export function pictureUrl(id: string): Promise<string | null> {
  const hit = urls.get(id)
  if (hit) return Promise.resolve(hit)
  let p = pending.get(id)
  if (!p) {
    p = db.images.get(id).then((r) => {
      pending.delete(id)
      if (!r) return null
      const u = URL.createObjectURL(r.blob)
      urls.set(id, u)
      if (urls.size > 600) { const [k, v] = urls.entries().next().value!; URL.revokeObjectURL(v); urls.delete(k) }
      return u
    })
    pending.set(id, p)
  }
  return p
}
/** Lets a picture that is not saved yet be shown like any other. */
export const lendPicture = (id: string, url: string) => { urls.set(id, url) }

/** undefined while loading, null when there is no photo. */
export function usePicture(item: Pick<Item, 'imageId'>): string | null | undefined {
  const id = item.imageId, [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let live = true
    void pictureUrl(id).then((url) => { if (live) setLoaded({ id, url }) })
    return () => { live = false }
  }, [id])
  return id ? (urls.get(id) ?? (loaded?.id === id ? loaded.url : undefined)) : null
}

const LIGHT = ['#e6dfd2', '#cfc3af'], DARK = ['#cfc3af', '#6a5a4b']
/** Whichever tile colour stands out more from the garment, worked out for both themes. */
export function tileStyle(hex: string): CSSProperties {
  const pick = ([a, b]: string[]) => (distance(b!, hex) > distance(a!, hex) + 0.04 && toLab(hex).L > 0.7 || distance(a!, hex) < 0.12 ? b : a)
  return { '--tl': pick(LIGHT), '--td': pick(DARK) } as CSSProperties
}

/**
 * A piece without a photo: a plain sample of its colour with its name. Never a drawing of the garment.
 * `bare` leaves out the words where there is no room for them.
 */
export function NoPhoto({ item, className, bare }: { item: Item; className?: string; bare?: boolean }) {
  const { types } = useApp(), hex = main(item), type = typeOf(item, types)
  return (
    <span className={cx('flex flex-col justify-end overflow-hidden text-start ring-1 ring-black/15 ring-inset', className)} style={{ background: hex, color: toLab(hex).L > 0.62 ? '#241e18' : '#ffffff' }}>
      {!bare && <span aria-hidden className="tag p-1.5">{type.custom ? type.label : t(shortLabel(type))}<br />{t(colourName(hex))}</span>}
    </span>
  )
}

/** The garment on its own: a cut-out, or a colour sample when there is no photo. Fills its box without cropping. */
export function Picture({ item, className, alt = '', eager, worn, bare, name }: { item: Item; className?: string; alt?: string; eager?: boolean; worn?: boolean; bare?: boolean; name?: string }) {
  const url = usePicture(item)
  if (url === undefined) return <span className={cx('block', className)} />
  if (!url) return <span role={alt ? 'img' : undefined} aria-label={alt || undefined} className={cx('grid place-items-center', className)}><NoPhoto item={item} bare={bare} className={bare ? 'size-full' : 'aspect-[3/4] h-full max-w-full'} /></span>
  return <img src={url} alt={alt} loading={eager ? undefined : 'lazy'} decoding="async" draggable={false} style={name ? { viewTransitionName: name } : undefined} data-morph={name} className={cx(item.whole ? 'object-cover' : cx('object-contain', worn ? 'worn' : 'garment'), className)} />
}

export const tileLabel = (item: Item, types: TypeMap) => { const x = typeOf(item, types); return item.unsorted ? t('Needs details') : x.custom ? x.label : t(shortLabel(x)) }
/** A garment on its linen tile. A photo that was never cut out fills the whole tile instead. */
export function Tile({ item, className, alt, eager, label, thumb, name }: { item: Item; className?: string; alt?: string; eager?: boolean; label?: boolean; thumb?: boolean; name?: string }) {
  const { types } = useApp(), full = item.whole || !item.imageId
  return (
    <span className={cx('tile relative block overflow-hidden', className)} style={tileStyle(main(item))}>
      {full && !item.imageId ? <NoPhoto item={item} bare className="absolute inset-0" /> : <Picture item={item} alt={alt} eager={eager} name={name} className={cx('absolute', full ? 'inset-0 size-full' : thumb ? 'inset-[6%] size-[88%]' : 'inset-[7%] size-[86%]')} />}
      {label && <span className="tag absolute bottom-0 start-0 max-w-full truncate bg-bg pe-1.5 ps-1 leading-5 text-ink">{tileLabel(item, types)}</span>}
    </span>
  )
}

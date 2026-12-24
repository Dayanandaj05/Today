import { useEffect, useState } from 'react'
import { db } from '../db/db'
import { typeOf, type TypeMap } from '../engine/outfit'
import type { Item } from '../engine/types'
import { garmentUrl } from './garments'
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
export const itemUrl = async (item: Item, types: TypeMap) => (item.imageId && (await pictureUrl(item.imageId))) || garmentUrl(typeOf(item, types).shape, item)

export function Picture({ item, className, alt = '', eager }: { item: Item; className?: string; alt?: string; eager?: boolean }) {
  const { types } = useApp(), id = item.imageId, [loaded, setLoaded] = useState<{ id: string; url: string | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let live = true
    void pictureUrl(id).then((url) => { if (live) setLoaded({ id, url }) })
    return () => { live = false }
  }, [id])
  const url = id ? (urls.get(id) ?? (loaded?.id === id ? loaded.url : undefined)) : null
  if (id && url === undefined) return <span className={cx('skeleton block', className)} />
  return <img src={url ?? garmentUrl(typeOf(item, types).shape, item)} alt={alt} loading={eager ? undefined : 'lazy'} decoding="async" draggable={false} className={cx('garment object-contain', className)} />
}

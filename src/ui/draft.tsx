import { Camera, Images, Scissors } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { applyMask, coloursOf, loadPhoto, ownOutline, toBlob } from '../lib/images'
import { t } from '../lib/i18n'
import { makeItem } from '../engine/make'
import { typeMap } from '../engine/outfit'
import type { Item } from '../engine/types'
import { type Guess, segmentAt, suggestTypes, SURE } from '../vision/client'
import { CutOutEditor } from './cutout'
import { Button, cx, Note } from './kit'
import { NoPhoto, tileStyle } from './picture'
import { withType } from './item-form'

export interface Draft {
  item: Item
  photo?: HTMLCanvasElement
  mask?: Uint8Array
  cut?: HTMLCanvasElement
  guesses?: Guess[]
  needsType?: boolean
  /** Why the app is asking for help, if it is */
  doubt?: 'shape' | 'tools'
}
const BUILT_IN = typeMap()

export async function draftFromFile(file: Blob, profileId: string): Promise<Draft> {
  const photo = await loadPhoto(file)
  let mask: Uint8Array | undefined, cut = photo, guesses: Guess[] = [], doubt: Draft['doubt']
  try {
    const own = ownOutline(photo), r = own ? { mask: own, confident: true } : await segmentAt(photo, 0.5, 0.5)
    // An unsure cut-out is not applied. The whole photo stays and the person is asked to tap the garment.
    if (r.confident) { mask = r.mask; cut = applyMask(photo, mask) } else doubt = 'shape'
    guesses = await suggestTypes(cut)
  } catch { doubt = 'tools' }
  const colours = coloursOf(cut), sure = !doubt && (guesses[0]?.score ?? 0) >= SURE, item = makeItem(sure ? guesses[0]!.typeId : 'tshirt', colours[0]!.hex, { profileId, colours })
  return { item: sure ? item : { ...item, name: '' }, photo, mask, cut, guesses, needsType: !sure, doubt }
}
export async function pictureOf(d: Draft) {
  if (!d.photo || !d.cut) return undefined
  const [blob, original] = await Promise.all([toBlob(d.cut), toBlob(d.photo, 'image/webp', 0.7)])
  return { blob, original }
}
const isCut = (m?: Uint8Array) => !!m && m.some((v) => v < 128)
export const settle = (d: Draft): Item => ({ ...d.item, ...(d.photo ? { whole: !isCut(d.mask) } : {}), name: d.item.name.trim() || makeItem(d.item.typeId, d.item.colours[0]!.hex, {}, BUILT_IN.get(d.item.typeId) ?? BUILT_IN.get('tshirt')).name })

export function DraftPicture({ draft, onChange, tall }: { draft: Draft; onChange: (d: Draft) => void; tall?: boolean }) {
  const [editing, setEditing] = useState(false)
  const src = useMemo(() => draft.cut?.toDataURL('image/webp', 0.8), [draft.cut])
  const done = (mask: Uint8Array) => {
    const cut = applyMask(draft.photo!, mask), colours = coloursOf(cut)
    setEditing(false)
    onChange({ ...draft, mask, cut, doubt: undefined, item: { ...draft.item, colours } })
    // Look again at the type only while it is still a question.
    if (draft.needsType) void suggestTypes(cut).then((guesses) => onChange({ ...draft, mask, cut, doubt: undefined, guesses, item: { ...draft.item, colours } })).catch(() => {})
  }
  return (
    <div>
      <div className={cx('tile relative -mx-5 overflow-hidden md:mx-0', tall ? 'h-[min(52dvh,30rem)] min-h-64' : 'h-64')} style={tileStyle(draft.item.colours[0]!.hex)}>
        {src ? <img src={src} alt={draft.item.name || t('Your photo')} className={cx('absolute', draft.photo && !isCut(draft.mask) ? 'inset-0 size-full object-cover' : 'garment inset-[6%] size-[88%] object-contain')} /> : <NoPhoto item={draft.item} bare className="absolute inset-0" />}
      </div>
      {draft.doubt === 'shape' && <div className="mt-3"><Note>{t('It is not clear which part of the photo is the garment. Tap it to cut it out, or keep the whole photo.')}</Note></div>}
      {draft.doubt === 'tools' && <div className="mt-3"><Note>{t('Photo tools could not load, so the background is still there. You can cut it out by hand or carry on.')}</Note></div>}
      {draft.photo && <Button className="mt-3" onClick={() => setEditing(true)}><Scissors size={18} />{isCut(draft.mask) ? t('Erase or restore') : t('Cut out garment')}</Button>}
      {draft.photo && editing && <CutOutEditor open photo={draft.photo} mask={draft.mask} onClose={() => setEditing(false)} onDone={done} />}
    </div>
  )
}

export function PhotoButtons({ onFiles, multiple }: { onFiles: (f: File[]) => void; multiple?: boolean }) {
  const cam = useRef<HTMLInputElement>(null), pick = useRef<HTMLInputElement>(null)
  const take = (e: React.ChangeEvent<HTMLInputElement>) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }
  return (
    <div className="flex flex-wrap gap-2">
      <Button kind="primary" className="flex-1 !px-3" onClick={() => cam.current?.click()}><Camera size={20} />{t('Take a photo')}</Button>
      <Button className="flex-1 !gap-1.5 !px-2" onClick={() => pick.current?.click()}><Images size={20} />{multiple ? t('Choose photos') : t('Choose a photo')}</Button>
      <input ref={cam} hidden type="file" accept="image/*" capture="environment" onChange={take} data-testid="camera" />
      <input ref={pick} hidden type="file" accept="image/*" multiple={multiple} onChange={take} data-testid="files" />
    </div>
  )
}
/** Warn before leaving the page with photos that have not been saved. */
export function useUnsaved(on: boolean) {
  useEffect(() => {
    if (!on) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', f)
    return () => removeEventListener('beforeunload', f)
  }, [on])
}
export { withType }

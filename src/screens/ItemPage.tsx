import { Droplets, Sparkles, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { db, patchItems, removeItems, saveItem } from '../db/db'
import { loadPhoto } from '../lib/images'
import { dateText, money, t, tn } from '../lib/i18n'
import { back, go } from '../lib/router'
import { type Draft, draftFromFile, DraftPicture, PhotoButtons, pictureOf, settle, useUnsaved } from '../ui/draft'
import { FormBar, ItemForm } from '../ui/item-form'
import { Busy, Button, Empty, Screen, useToast } from '../ui/kit'
import { Picture, tileStyle } from '../ui/picture'
import { useApp } from '../ui/store'

export function ItemPage({ id }: { id: string }) {
  const { items, wears, profile } = useApp(), item = items.find((i) => i.id === id)
  if (!item) return <Screen title={t('Not found')} back><Empty title={t('This piece is gone')} text={t('It may have been deleted.')}><Button onClick={() => go('wardrobe', true)}>{t('Go to wardrobe')}</Button></Empty></Screen>
  const mine = wears.filter((w) => w.itemIds.includes(id)).sort((a, b) => b.date.localeCompare(a.date))
  return <Editor key={id} start={item} times={mine.length} last={mine[0]?.date} currency={profile.prefs.currency} />
}
function Editor({ start, times, last, currency }: { start: Draft['item']; times: number; last?: string; currency: string }) {
  const notify = useToast(), [draft, setDraft] = useState<Draft>({ item: start }), [newPhoto, setNewPhoto] = useState(false), [busy, setBusy] = useState(false), dirty = useRef(false)
  const changed = useMemo(() => newPhoto || JSON.stringify(draft.item) !== JSON.stringify(start), [draft, start, newPhoto])
  useUnsaved(changed)
  // The original photo is only read when someone wants to fix the cut-out.
  const reopen = async () => {
    const row = start.imageId ? await db.images.get(start.imageId) : undefined
    if (!row) return
    const photo = await loadPhoto(row.original ?? row.blob)
    setDraft((d) => ({ ...d, photo, cut: undefined }))
    dirty.current = true
  }
  const replace = async ([f]: File[]) => {
    setBusy(true)
    try { const d = await draftFromFile(f!, start.profileId); setDraft((o) => ({ ...d, needsType: false, item: { ...o.item, colours: d.item.colours } })); setNewPhoto(true) }
    catch { notify(t('This file is not a photo Tana can open. Try a JPEG or PNG.')) } finally { setBusy(false) }
  }
  const save = async () => { await saveItem(settle(draft), newPhoto ? await pictureOf(draft) : undefined); notify(t('Changes saved')); back() }
  const wash = async () => { const next = draft.item.laundry === 'wash' ? 'clean' as const : 'wash' as const; setDraft((d) => ({ ...d, item: { ...d.item, laundry: next } })); const undo = await patchItems([start.id], { laundry: next }); notify(next === 'wash' ? t('Put in the wash') : t('Marked as clean'), async () => { await undo(); setDraft((d) => ({ ...d, item: { ...d.item, laundry: start.laundry } })) }) }
  return (
    <Screen title={start.unsorted ? t('Needs details') : start.name} back>
      {draft.photo ? <DraftPicture draft={draft.cut ? draft : { ...draft, cut: draft.photo }} onChange={(d) => { setDraft(d); setNewPhoto(true) }} />
        : start.imageId ? <div className="tile relative -mx-5 h-[min(48dvh,28rem)] min-h-64 overflow-hidden md:mx-0" style={tileStyle(draft.item.colours[0]!.hex)}><Picture item={start} alt={start.name} eager name="garment" className={start.whole ? 'absolute inset-0 size-full' : 'absolute inset-[6%] size-[88%]'} /></div>
          : <DraftPicture draft={draft} onChange={setDraft} />}
      {busy && <Busy label={t('Cutting out the photo')} />}
      <div className="mt-3 flex flex-wrap gap-2">
        {start.imageId && !draft.photo && <Button onClick={() => void reopen()}>{t('Erase or restore')}</Button>}
        <Button onClick={() => void wash()}><Droplets size={18} />{draft.item.laundry === 'wash' ? t('Mark as clean') : t('Put in the wash')}</Button>
        {start.status === 'owned' && !start.unsorted && <Button onClick={() => go(`today?with=${start.id}`)}><Sparkles size={18} />{t('Style this')}</Button>}
      </div>
      <p className="mt-4 text-muted">{times ? tn('Worn once, on {date}.', 'Worn {n} times, last on {date}.', times, { date: dateText(last!) }) : t('Not worn yet.')} {!!start.price && times > 0 && t('{cost} per wear so far.', { cost: money(start.price / Math.max(1, times), currency) })}</p>
      <div className="mt-6"><ItemForm item={draft.item} needsType={draft.item.unsorted} onChange={(item) => setDraft((d) => ({ ...d, item: d.item.unsorted && item.typeId !== d.item.typeId || item.name !== d.item.name ? { ...item, unsorted: undefined } : item }))} /></div>
      <details className="mt-6 border-t border-line pt-2"><summary className="flex min-h-12 items-center font-medium">{start.imageId ? t('Replace photo') : t('Add a photo')}</summary><PhotoButtons onFiles={(f) => void replace(f)} /></details>
      <FormBar>
        <Button kind="danger" onClick={async () => { const undo = await removeItems([start.id]); notify(t('{name} deleted', { name: start.name }), undo); go('wardrobe', true) }}><Trash2 size={18} />{t('Delete')}</Button>
        <Button kind="primary" className="flex-1" disabled={!changed || busy} onClick={() => void save()}>{t('Save changes')}</Button>
      </FormBar>
    </Screen>
  )
}

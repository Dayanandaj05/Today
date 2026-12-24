import { Check, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { removeItems, saveItem } from '../db/db'
import { t, tn } from '../lib/i18n'
import { go } from '../lib/router'
import { type Draft, draftFromFile, DraftPicture, PhotoButtons, pictureOf, settle, useUnsaved } from '../ui/draft'
import { FormBar, ItemForm, TypePicker, withType } from '../ui/item-form'
import { Busy, Button, IconButton, Note, Screen, Section, useToast } from '../ui/kit'
import { makeItem } from '../engine/make'
import { useApp } from '../ui/store'

interface Row { key: number; file?: File; draft?: Draft; failed?: boolean }
let nextKey = 0
export function Add() {
  const { profile } = useApp(), notify = useToast(), [rows, setRows] = useState<Row[]>([]), [open, setOpen] = useState<number | null>(null), [picking, setPicking] = useState(false), working = useRef(false), [saving, setSaving] = useState(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useUnsaved(rows.length > 0)
  const patch = (key: number, p: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)))

  // One photo at a time keeps memory and heat down on phones.
  useEffect(() => {
    const next = rows.find((r) => r.file && !r.draft && !r.failed)
    if (!next || working.current) return
    working.current = true
    draftFromFile(next.file!, profile.id).then((draft) => { if (alive.current) patch(next.key, { draft, file: undefined }) }, () => { if (alive.current) patch(next.key, { failed: true }) })
      .finally(() => { working.current = false; if (alive.current) setRows((r) => [...r]) })
  }, [rows, profile.id])

  const addFiles = (files: File[]) => {
    const fresh = files.map((file) => ({ key: nextKey++, file }))
    setRows((r) => [...r, ...fresh])
    if (files.length === 1 && !rows.length) setOpen(fresh[0]!.key)
  }
  const save = async (list: Row[]) => {
    setSaving(true)
    const ids: string[] = []
    try {
      for (const r of list) { const item = { ...settle(r.draft!), createdAt: Date.now() }; await saveItem(item, await pictureOf(r.draft!)); ids.push(item.id); setRows((x) => x.filter((y) => y.key !== r.key)) }
    } catch { notify(t('Could not save. This device may be out of storage.')); return } finally { setSaving(false) }
    notify(list.length === 1 ? t('{name} added', { name: settle(list[0]!.draft!).name }) : tn('{n} piece added', '{n} pieces added', list.length), () => removeItems(ids))
    setOpen(null)
    if (list.length === rows.length) go('wardrobe', true)
  }
  const row = rows.find((r) => r.key === open), ready = rows.filter((r) => r.draft && !r.draft.needsType), left = rows.filter((r) => r.file && !r.failed).length
  if (row?.draft) {
    const d = row.draft, change = (draft: Draft) => patch(row.key, { draft })
    return (
      <Screen key={row.key} title={d.needsType ? t('Check this piece') : d.item.name}>
        <DraftPicture draft={d} onChange={change} />
        <div className="mt-6"><ItemForm item={d.item} guesses={d.guesses} needsType={d.needsType} onChange={(item) => change({ ...d, item, needsType: d.needsType && item.typeId === d.item.typeId && item.name === d.item.name })} /></div>
        <FormBar>
          <Button onClick={() => { if (rows.length > 1) setOpen(null); else { setRows([]); setOpen(null) } }}>{rows.length > 1 ? t('Back to list') : t('Cancel')}</Button>
          <Button kind="primary" className="flex-1" disabled={d.needsType || saving} onClick={() => void save([row])}>{d.needsType ? t('Choose what it is first') : t('Add to wardrobe')}</Button>
        </FormBar>
      </Screen>
    )
  }
  return (
    <Screen key="list" title={t('Add clothes')} back>
      {!rows.length && <>
        <p className="mb-5 text-wash">{t('Lay the piece flat or hang it, with a plain background if you can. Several photos at once is fine.')}</p>
        <PhotoButtons multiple onFiles={addFiles} />
        <Section title={t('No photo handy?')} hint={t('Describe it and Almi draws it in your colours.')}>
          <div className="flex flex-wrap gap-2"><Button onClick={() => setPicking(true)}>{t('Describe a piece')}</Button><Button onClick={() => go('quick')}>{t('Add several quickly')}</Button></div>
        </Section>
      </>}
      {rows.length > 0 && <>
        {left > 0 && <Busy label={tn('Cutting out {n} photo. The first one can take longer.', 'Cutting out {n} photos. The first one can take longer.', left)} />}
        <ul className="divide-y divide-fold">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-3">
              {r.draft ? <DraftThumb draft={r.draft} /> : <span className={r.failed ? 'size-16' : 'skeleton size-16'} />}
              <div className="min-w-0 flex-1">
                {r.failed ? <Note tone="error">{t('This file is not a photo Almi can open. Try a JPEG or PNG.')}</Note> : r.draft ? <><p className="truncate font-medium">{r.draft.item.name || t('Needs a type')}</p><p className="small text-wash">{r.draft.needsType ? t('Almi is not sure what this is') : r.draft.doubt ? t('Check the cut-out') : t('Ready')}</p></> : <p className="text-wash">{r.file?.name}</p>}
              </div>
              {r.draft && <Button kind={r.draft.needsType ? 'primary' : 'plain'} onClick={() => setOpen(r.key)}>{r.draft.needsType ? t('Tell Almi') : t('Edit')}</Button>}
              <IconButton label={t('Remove from list')} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><Trash2 size={20} /></IconButton>
            </li>
          ))}
        </ul>
        <FormBar><Button kind="primary" className="flex-1" disabled={!ready.length || saving} onClick={() => void save(ready)}><Check size={20} />{tn('Add {n} ready piece', 'Add {n} ready pieces', ready.length)}</Button></FormBar>
      </>}
      <TypePicker open={picking} onClose={() => setPicking(false)} onPick={(g) => { setPicking(false); const key = nextKey++; setRows([{ key, draft: { item: withType(makeItem('tshirt', '#1b2545', { profileId: profile.id }), g) } }]); setOpen(key) }} />
    </Screen>
  )
}
function DraftThumb({ draft }: { draft: Draft }) {
  const [url] = useState(() => draft.cut?.toDataURL('image/webp', 0.5))
  return <img src={url} alt="" className="garment size-16 object-contain" />
}

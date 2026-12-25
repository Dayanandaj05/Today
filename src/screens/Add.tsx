import { Check, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { removeItems, saveItem } from '../db/db'
import { t, tn } from '../lib/i18n'
import { go } from '../lib/router'
import { type Draft, draftFromFile, DraftPicture, PhotoButtons, pictureOf, settle, useUnsaved } from '../ui/draft'
import { FormBar, ItemForm, TypePicker, withType } from '../ui/item-form'
import { Busy, Button, cx, IconButton, Note, Screen, Section, useToast } from '../ui/kit'
import { makeItem } from '../engine/make'
import { tileStyle } from '../ui/picture'
import { useApp } from '../ui/store'

interface Row { key: number; file?: File; draft?: Draft; failed?: boolean }
let nextKey = 0
export function Add() {
  const { profile } = useApp(), notify = useToast(), [rows, setRows] = useState<Row[]>([]), [open, setOpen] = useState<number | null>(null), [step, setStep] = useState<'cut' | 'details'>('cut'), [picking, setPicking] = useState(false), working = useRef(false), [saving, setSaving] = useState(false)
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
    if (files.length === 1 && !rows.length) { setStep('cut'); setOpen(fresh[0]!.key) }
  }
  const openRow = (r: Row) => { setStep(r.draft?.photo && r.draft.doubt ? 'cut' : 'details'); setOpen(r.key); scrollTo(0, 0) }
  const save = async (list: Row[]) => {
    setSaving(true)
    const ids: string[] = []
    try {
      for (const r of list) { const d = r.draft!, item = { ...settle(d), createdAt: Date.now(), ...(d.needsType ? { unsorted: true, name: d.item.name.trim() || t('New piece') } : {}) }; await saveItem(item, await pictureOf(r.draft!)); ids.push(item.id); setRows((x) => x.filter((y) => y.key !== r.key)) }
    } catch { notify(t('Could not save. This device may be out of storage.')); return } finally { setSaving(false) }
    notify(list.length === 1 ? (list[0]!.draft!.needsType ? t('Saved. Add its details when you like.') : t('{name} added', { name: settle(list[0]!.draft!).name })) : tn('{n} piece added', '{n} pieces added', list.length), () => removeItems(ids))
    setOpen(null)
    if (list.length === rows.length) go('wardrobe', true)
  }
  const row = rows.find((r) => r.key === open), ready = rows.filter((r) => r.draft), left = rows.filter((r) => r.file && !r.failed).length
  if (row?.draft) {
    const d = row.draft, change = (draft: Draft) => patch(row.key, { draft }), leave = () => { if (rows.length > 1) setOpen(null); else { setRows([]); setOpen(null) } }
    const cutting = step === 'cut' && !!d.photo
    return (
      <Screen key={`${row.key}${cutting}`} title={t('Add item')} action={<IconButton label={rows.length > 1 ? t('Back to list') : t('Cancel')} onClick={leave} className="-me-3"><X size={22} strokeWidth={1.7} /></IconButton>}>
        <Steps at={cutting ? 1 : 2} onCut={d.photo ? () => { setStep('cut'); scrollTo(0, 0) } : undefined} onDetails={() => { setStep('details'); scrollTo(0, 0) }} />
        <DraftPicture draft={d} onChange={change} tall={cutting} />
        {cutting ? <FormBar>
          <Button disabled={saving} onClick={() => void save([row])}>{t('Save and finish later')}</Button>
          <Button kind="primary" className="flex-1" onClick={() => { setStep('details'); scrollTo(0, 0) }}>{t('Next')}</Button>
        </FormBar> : <>
          <div className="mt-6"><ItemForm item={d.item} guesses={d.guesses} needsType={d.needsType} onChange={(item) => change({ ...d, item, needsType: d.needsType && item.typeId === d.item.typeId && item.name === d.item.name })} /></div>
          <FormBar><Button kind="primary" className="flex-1" disabled={saving} onClick={() => void save([row])}>{d.needsType ? t('Skip and save') : t('Add to wardrobe')}</Button></FormBar>
        </>}
      </Screen>
    )
  }
  return (
    <Screen key="list" title={t('Add item')}>
      {!rows.length && <>
        <Steps at={0} />
        <div className="-mx-5 grid h-[min(38dvh,22rem)] min-h-52 place-items-center bg-tile p-8 md:mx-0"><p className="reason max-w-[16rem] text-center text-[#241e18]">{t('Lay the piece flat or hang it up, with a plain background if you can.')}</p></div>
        <p className="small mb-3 mt-3 text-muted">{t('Choose one photo or many. The background is removed on this device.')}</p>
        <PhotoButtons multiple onFiles={addFiles} />
        <Section title={t('No photo?')} hint={t('The piece shows as a plain colour until you add one.')}>
          <div className="flex flex-wrap gap-2"><Button onClick={() => setPicking(true)}>{t('Describe a piece')}</Button><Button onClick={() => go('quick')}>{t('Add several quickly')}</Button></div>
        </Section>
      </>}
      {rows.length > 0 && <>
        {left > 0 && <Busy label={tn('Cutting out {n} photo. The first one can take longer.', 'Cutting out {n} photos. The first one can take longer.', left)} />}
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 py-3">
              {r.draft ? <DraftThumb draft={r.draft} /> : <span className={r.failed ? 'size-16' : 'skeleton size-16'} />}
              <div className="min-w-0 flex-1">
                {r.failed ? <Note tone="error">{t('This file is not a photo Tana can open. Try a JPEG or PNG.')}</Note> : r.draft ? <><p className="truncate font-medium">{r.draft.item.name || t('Needs details')}</p><p className="small text-muted">{r.draft.needsType ? t('You can skip this') : r.draft.doubt ? t('Check the cut-out') : t('Ready')}</p></> : <p className="text-muted">{r.file?.name}</p>}
              </div>
              {r.draft && <Button className="!min-h-12 !px-3" onClick={() => openRow(r)}>{t('Edit')}</Button>}
              <IconButton label={t('Remove from list')} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><Trash2 size={20} /></IconButton>
            </li>
          ))}
        </ul>
        <FormBar><Button kind="primary" className="flex-1" disabled={!ready.length || saving} onClick={() => void save(ready)}><Check size={20} />{tn('Add {n} piece', 'Add {n} pieces', ready.length)}</Button></FormBar>
      </>}
      <TypePicker open={picking} onClose={() => setPicking(false)} onPick={(g) => { setPicking(false); const key = nextKey++; setStep('details'); setRows([{ key, draft: { item: withType(makeItem('tshirt', '#1b2545', { profileId: profile.id }), g) } }]); setOpen(key) }} />
    </Screen>
  )
}
/** Where you are in adding a piece. Finished steps can be opened again. */
function Steps({ at, onCut, onDetails }: { at: 0 | 1 | 2; onCut?: () => void; onDetails?: () => void }) {
  const steps = [[t('Camera'), undefined], [t('Cut-out'), onCut], [t('Details'), onDetails]] as const
  return <ol className="-mx-5 grid grid-cols-3 border-b border-line md:mx-0">{steps.map(([label, f], n) => { const c = cx('tab w-full justify-center', n === at && '!font-semibold !text-ink shadow-[inset_0_-2px_var(--accent)]'); return <li key={label}>{f && n !== at ? <button type="button" className={c} onClick={f}>{label}</button> : <span aria-current={n === at ? 'step' : undefined} className={c}>{label}</span>}</li> })}</ol>
}
function DraftThumb({ draft }: { draft: Draft }) {
  const [url] = useState(() => draft.cut?.toDataURL('image/webp', 0.5))
  return <span className="tile grid size-16 shrink-0 place-items-center" style={tileStyle(draft.item.colours[0]!.hex)}><img src={url} alt="" className="garment size-14 object-contain" /></span>
}

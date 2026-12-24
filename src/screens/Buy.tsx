import { useEffect, useMemo, useState } from 'react'
import { patchItems, removeItems, saveItem } from '../db/db'
import { makeItem } from '../engine/make'
import { buyCheck } from '../engine/shop'
import { loadPhoto } from '../lib/images'
import { money, t, tm, tn } from '../lib/i18n'
import { go } from '../lib/router'
import { type Draft, draftFromFile, DraftPicture, PhotoButtons, pictureOf, settle, useUnsaved } from '../ui/draft'
import { FormBar, ItemForm, TypePicker, withType } from '../ui/item-form'
import { Busy, Button, Empty, Field, Screen, Section, Slider, useToast } from '../ui/kit'
import { Picture } from '../ui/picture'
import { useApp } from '../ui/store'
import { db } from '../db/db'

const VERDICT = { buy: 'Buy it', maybe: 'Maybe', skip: 'Skip it' } as const
const WHY = { buy: 'It earns its place with what you already own.', maybe: 'It could work, but there is a catch. Read the reasons first.', skip: 'It would not add much to what you own.' } as const

export function Buy({ id }: { id?: string }) {
  const app = useApp(), { profile, items } = app, saved = id ? items.find((i) => i.id === id) : undefined
  const notify = useToast(), [draft, setDraft] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [picking, setPicking] = useState(false), [editing, setEditing] = useState(true)
  useUnsaved(!!draft && !saved)
  useEffect(() => {
    if (!saved || draft) return
    let live = true
    void (async () => {
      const row = saved.imageId ? await db.images.get(saved.imageId) : undefined, cut = row && (await loadPhoto(row.blob))
      if (live) { setDraft({ item: saved, cut, photo: row?.original && (await loadPhoto(row.original)) }); setEditing(false) }
    })()
    return () => { live = false }
  }, [saved, draft])
  const open = async ([f]: File[]) => {
    setBusy(true)
    try { setDraft(await draftFromFile(f!, profile.id)); setEditing(true) } catch { notify(t('This file is not a photo Almi can open. Try a JPEG or PNG.')) } finally { setBusy(false) }
  }
  if (id && !saved && !draft) return <Screen title={t('Not found')} back><Empty title={t('This piece is gone')} text={t('It may have been deleted.')} /></Screen>
  if (!draft) return (
    <Screen title={t('Is this worth buying?')} back>
      <p className="mb-5 text-wash">{t('Take a photo of the piece, or a screenshot of it. Nothing is uploaded.')}</p>
      {busy ? <Busy label={t('Cutting out the photo. The first one can take longer.')} /> : <><PhotoButtons onFiles={(f) => void open(f)} /><Button className="mt-2" onClick={() => setPicking(true)}>{t('Describe it instead')}</Button></>}
      <TypePicker open={picking} onClose={() => setPicking(false)} onPick={(g) => { setPicking(false); setDraft({ item: withType(makeItem('tshirt', '#1b2545', { profileId: profile.id }), g) }) }} />
    </Screen>
  )
  const store = async (status: 'owned' | 'considering') => {
    const item = { ...settle(draft), status, createdAt: Date.now() }
    if (saved) { const undo = await patchItems([saved.id], item); notify(status === 'owned' ? t('Added to your wardrobe') : t('Saved for later'), undo) }
    else { await saveItem(item, await pictureOf(draft)); notify(status === 'owned' ? t('Added to your wardrobe') : t('Saved for later'), () => removeItems([item.id])) }
    go(status === 'owned' ? 'wardrobe' : 'shop', true)
  }
  if (editing) return (
    <Screen key="form" title={t('Describe the piece')} back>
      <DraftPicture draft={draft} onChange={setDraft} />
      <div className="mt-6 space-y-6">
        <Field label={t('Price in {currency}', { currency: profile.prefs.currency })}><input className="field" type="number" inputMode="decimal" min={0} value={draft.item.price ?? ''} onChange={(e) => setDraft({ ...draft, item: { ...draft.item, price: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) } })} /></Field>
        <ItemForm item={draft.item} guesses={draft.guesses} needsType={draft.needsType} onChange={(item) => setDraft({ ...draft, item, needsType: draft.needsType && item.typeId === draft.item.typeId && item.name === draft.item.name })} />
      </div>
      <FormBar><Button kind="primary" className="flex-1" disabled={draft.needsType} onClick={() => { setDraft({ ...draft, item: settle(draft) }); setEditing(false); scrollTo(0, 0) }}>{draft.needsType ? t('Choose what it is first') : t('Check it')}</Button></FormBar>
    </Screen>
  )
  return <Result draft={draft} onEdit={() => setEditing(true)} onStore={store} onSkip={async () => { if (saved) notify(t('{name} deleted', { name: saved.name }), await removeItems([saved.id])); go('shop', true) }} />
}

function Result({ draft, onEdit, onStore, onSkip }: { draft: Draft; onEdit: () => void; onStore: (s: 'owned' | 'considering') => Promise<void>; onSkip: () => Promise<void> }) {
  const { items, codes, profile, types } = useApp(), [wears, setWears] = useState(4), [src] = useState(() => draft.cut?.toDataURL('image/webp', 0.8)), item = draft.item
  const r = useMemo(() => buyCheck(item, items, codes, profile.prefs, types, wears), [item, items, codes, profile.prefs, types, wears])
  const tiles = (l: typeof items) => <ul className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4">{l.map((i) => <li key={i.id} className="w-24 shrink-0"><Picture item={i} className="h-24 w-full" /><span className="small mt-1 line-clamp-2 text-center">{i.name}</span></li>)}</ul>
  return (
    <Screen title={t(VERDICT[r.verdict])} action={<Button onClick={onEdit}>{t('Edit')}</Button>}>
      <div className="flex gap-5">
        <div className="grid h-44 w-36 shrink-0 place-items-center rounded-plate p-3" style={{ background: `color-mix(in oklab, ${item.colours[0]?.hex} 14%, var(--wall))` }}>{src ? <img src={src} alt={item.name} className="garment max-h-38 object-contain" /> : <Picture item={item} alt={item.name} className="h-38 w-full" />}</div>
        <div><p className="font-medium">{item.name}</p><p className="mt-1 text-wash">{t(WHY[r.verdict])}</p><p className="mt-3"><span className="title">{t('{n} of 100', { n: r.score })}</span> <span className="small text-wash">{t('match with your wardrobe')}</span></p></div>
      </div>
      <Section title={t('Why')}><ul className="list-disc space-y-1 ps-5">{r.reasons.map((m) => <li key={m.text}>{tm(m)}</li>)}</ul></Section>
      {r.matches.length > 0 && <Section title={t('Goes with')}>{tiles(r.matches)}</Section>}
      {r.duplicates.length > 0 && <Section title={t('You already own something close')}>{tiles(r.duplicates.slice(0, 6))}</Section>}
      {r.unlocked.length > 0 && <Section title={t('Outfits it adds')}><table className="w-full"><thead className="small text-start text-wash"><tr><th className="py-1 text-start font-normal">{t('Dress code')}</th><th className="text-end font-normal">{t('Now')}</th><th className="text-end font-normal">{t('With it')}</th></tr></thead><tbody>{r.unlocked.map((u) => <tr key={u.code.id} className="border-t border-fold"><th scope="row" className="py-2.5 text-start font-normal">{u.code.label}</th><td className="text-end tabular-nums">{u.before}</td><td className="text-end font-semibold tabular-nums">{u.after}</td></tr>)}</tbody></table></Section>}
      <Section title={t('Cost per wear')}>
        {r.costPerWear !== undefined ? <p><span className="title">{money(r.costPerWear, profile.prefs.currency)}</span> <span className="text-wash">{t('if it lasts two years')}</span></p> : <p className="text-wash">{t('Add a price to see this.')}</p>}
        <Slider label={t('How often would you wear it?')} min={1} max={20} value={wears} onChange={setWears} text={tn('once a month', '{n} times a month', wears)} />
      </Section>
      <FormBar><Button onClick={() => void onSkip()}>{t('Skip')}</Button><Button onClick={() => void onStore('considering')}>{t('Save for later')}</Button><Button kind="primary" className="flex-1" onClick={() => void onStore('owned')}>{t('I bought it')}</Button></FormBar>
    </Screen>
  )
}

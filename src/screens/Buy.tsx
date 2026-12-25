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
import { lendPicture, Tile } from '../ui/picture'
import { Plate } from '../ui/Stage'
import { SavedPieces, ShopTabs } from './Shop'
import { generateOutfits, outfitFrom } from '../engine/outfit'
import { useApp } from '../ui/store'
import { db } from '../db/db'

const VERDICT = { buy: 'Buy', maybe: 'Maybe', skip: 'Skip' } as const
const WHY = { buy: 'It earns its place with what you already own.', maybe: 'It could work, but there is a catch. Read the reasons first.', skip: 'It would not add much to what you own.' } as const

export function Buy({ id, idea }: { id?: string; /** A suggestion from the gap planner */ idea?: { type: string; hex: string; price?: number } }) {
  const app = useApp(), { profile, items } = app, saved = id ? items.find((i) => i.id === id) : undefined
  const notify = useToast(), [draft, setDraft] = useState<Draft | null>(() => { const g = idea && app.types.get(idea.type); return g ? { item: { ...withType(makeItem('tshirt', idea.hex, { profileId: profile.id }), g), price: idea.price } } : null }), [busy, setBusy] = useState(false), [picking, setPicking] = useState(false), [editing, setEditing] = useState(!idea)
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
    try { setDraft(await draftFromFile(f!, profile.id)); setEditing(true) } catch { notify(t('This file is not a photo Tana can open. Try a JPEG or PNG.')) } finally { setBusy(false) }
  }
  if (id && !saved && !draft) return <Screen title={t('Not found')} back><Empty title={t('This piece is gone')} text={t('It may have been deleted.')} /></Screen>
  if (!draft) return (
    <Screen title={t('Shop')}>
      <ShopTabs at="shop" />
      <h2 className="section">{t('Is it worth buying?')}</h2>
      <p className="mb-5 mt-2 text-muted">{t('Take a photo of the piece, or a screenshot of it. Nothing is uploaded.')}</p>
      {busy ? <Busy label={t('Cutting out the photo. The first one can take longer.')} /> : <><PhotoButtons onFiles={(f) => void open(f)} /><Button className="mt-2" onClick={() => setPicking(true)}>{t('Describe it instead')}</Button></>}
      <SavedPieces />
      <TypePicker open={picking} onClose={() => setPicking(false)} onPick={(g) => { setPicking(false); setDraft({ item: withType(makeItem('tshirt', '#1b2545', { profileId: profile.id }), g) }) }} />
    </Screen>
  )
  const store = async (status: 'owned' | 'considering') => {
    const item = { ...settle(draft), status, createdAt: Date.now() }
    if (saved) { const undo = await patchItems([saved.id], item); notify(status === 'owned' ? t('Added to your wardrobe') : t('Saved for later'), undo) }
    else { await saveItem(item, await pictureOf(draft)); notify(status === 'owned' ? t('Added to your wardrobe') : t('Saved for later'), () => removeItems([item.id])) }
    go(status === 'owned' ? 'wardrobe' : 'shop', true)
    if (status === 'considering') setDraft(null)
  }
  if (editing) return (
    <Screen key="form" title={t('Check a piece')} back>
      <DraftPicture draft={draft} onChange={setDraft} />
      <div className="mt-6 space-y-6">
        <Field label={t('Price in {currency}', { currency: profile.prefs.currency })}><input className="field" type="number" inputMode="decimal" min={0} value={draft.item.price ?? ''} onChange={(e) => setDraft({ ...draft, item: { ...draft.item, price: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) } })} /></Field>
        <ItemForm item={draft.item} guesses={draft.guesses} needsType={draft.needsType} onChange={(item) => setDraft({ ...draft, item, needsType: draft.needsType && item.typeId === draft.item.typeId && item.name === draft.item.name })} />
      </div>
      <FormBar><Button kind="primary" className="flex-1" disabled={draft.needsType} onClick={() => { setDraft({ ...draft, item: settle(draft) }); setEditing(false); scrollTo(0, 0) }}>{draft.needsType ? t('Choose what it is first') : t('Check it')}</Button></FormBar>
    </Screen>
  )
  return <Result draft={draft} onEdit={() => setEditing(true)} onStore={store} onSkip={async () => { if (saved) notify(t('{name} deleted', { name: saved.name }), await removeItems([saved.id])); setDraft(null); go('shop', true) }} />
}

function Result({ draft, onEdit, onStore, onSkip }: { draft: Draft; onEdit: () => void; onStore: (s: 'owned' | 'considering') => Promise<void>; onSkip: () => Promise<void> }) {
  const { owned, codes, profile, types, context } = useApp(), [wears, setWears] = useState(4), [more, setMore] = useState(false)
  // The new piece is not saved yet, so its picture is lent to the outfits below under a temporary name.
  const item = useMemo(() => { const i = settle(draft); if (draft.cut && !i.imageId) { i.imageId = `draft:${i.id}`; lendPicture(i.imageId, draft.cut.toDataURL('image/webp', 0.85)) } return i }, [draft])
  const r = useMemo(() => buyCheck(item, owned, codes, profile.prefs, types, wears), [item, owned, codes, profile.prefs, types, wears])
  const outfits = useMemo(() => {
    const pool = [...owned.filter((i) => i.id !== item.id), { ...item, status: 'owned' as const }]
    return r.outfits.flatMap(({ mains, code }) => { const ids = mains.map((i) => i.id), o = generateOutfits(pool, context(code, { locks: ids }), 1)[0] ?? outfitFrom(ids, pool, context(code)); return o ? [{ o, code }] : [] })
  }, [r.outfits, owned, item, context])
  const tiles = (l: typeof owned) => <ul className="no-bar -mx-5 flex gap-1 overflow-x-auto px-5">{l.map((i) => <li key={i.id} className="w-28 shrink-0"><Tile item={i} className="h-36 w-full" /><span className="small mt-1.5 line-clamp-2">{i.name}</span></li>)}</ul>
  const cur = profile.prefs.currency
  return (
    <Screen title={item.name} back action={<Button kind="quiet" onClick={onEdit}>{t('Edit')}</Button>}>
      <div className="-mx-5 flex min-h-52 md:mx-0">
        <Tile item={item} alt={item.name} eager className="w-1/2" />
        <div className="flex w-1/2 flex-col justify-end border-y border-line p-4">
          <p className="text-[min(2.5rem,12vw)] font-semibold leading-none tracking-tight">{t(VERDICT[r.verdict])}</p>
          <p className="mt-2">{t(WHY[r.verdict])}</p>
          {item.price !== undefined && <p className="small mt-2 text-muted">{money(item.price, cur)}{r.costPerWear !== undefined && `, ${t('{cost} per wear', { cost: money(r.costPerWear, cur) })}`}</p>}
        </div>
      </div>
      <Section title={t('Why')}><ul className="border-t border-line">{r.reasons.map((m) => <li key={m.text} className="border-b border-line py-3">{tm(m)}</li>)}</ul></Section>
      {r.duplicates.length > 0 && <Section title={t('You already own something close')}>{tiles(r.duplicates.slice(0, 6))}</Section>}
      {outfits.length > 0 && <Section title={tn('{n} new outfit', '{n} new outfits', r.totalUnlocked)} hint={r.totalUnlocked > outfits.length ? t('The best ones, with your own clothes.') : t('With your own clothes.')}>
        <ul className="grid grid-cols-2 gap-x-1 gap-y-4 sm:grid-cols-3">{(more ? outfits : outfits.slice(0, 4)).map(({ o, code }) => <li key={o.id}><Plate outfit={o} /><p className="small mt-1.5">{code.label}</p></li>)}</ul>
        {!more && outfits.length > 4 && <Button className="mt-4 w-full" onClick={() => setMore(true)}>{t('Show more')}</Button>}
      </Section>}
      {!outfits.length && r.matches.length > 0 && <Section title={t('Goes with')}>{tiles(r.matches)}</Section>}
      {r.unlocked.length > 0 && <Section title={t('Outfits for each dress code')}><table className="w-full"><thead className="small text-start text-muted"><tr><th className="py-1 text-start font-normal">{t('Dress code')}</th><th className="text-end font-normal">{t('Now')}</th><th className="text-end font-normal">{t('With it')}</th></tr></thead><tbody>{r.unlocked.map((u) => <tr key={u.code.id} className="border-t border-line"><th scope="row" className="py-2.5 text-start font-normal">{u.code.label}</th><td className="text-end tabular-nums">{u.before}</td><td className="text-end font-semibold tabular-nums">{u.after}</td></tr>)}</tbody></table></Section>}
      <Section title={t('Cost per wear')}>
        {r.costPerWear !== undefined ? <p><span className="section">{money(r.costPerWear, cur)}</span> <span className="text-muted">{t('if it lasts two years')}</span></p> : <p className="text-muted">{t('Add a price to see this.')} <button type="button" className="min-h-12 font-medium text-ink underline underline-offset-4" onClick={onEdit}>{t('Add price')}</button></p>}
        <Slider label={t('How often would you wear it?')} min={1} max={20} value={wears} onChange={setWears} text={tn('once a month', '{n} times a month', wears)} />
      </Section>
      <FormBar><Button className="!px-3" onClick={() => void onSkip()}>{t('Skip')}</Button><Button className="!px-3" onClick={() => void onStore('considering')}>{t('Save for later')}</Button><Button kind="primary" className="flex-1 !px-3" onClick={() => void onStore('owned')}>{t('I bought it')}</Button></FormBar>
    </Screen>
  )
}

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { ARM_LABELS, FABRICS, FITS, FORMALITY_LABELS, GROUPS, LEG_LABELS, PATTERNS, SLOT_LABELS, SLOTS, TYPES, WARMTH_LABELS } from '../data/taxonomy'
import { db } from '../db/db'
import { colourName, NAMES } from '../engine/colour'
import { makeItem, uid } from '../engine/make'
import { typeOf } from '../engine/outfit'
import type { GarmentType, Item, Level, Slot } from '../engine/types'
import { t } from '../lib/i18n'
import type { Guess } from '../vision/client'
import { garmentUrl, SHAPES } from './garments'
import { Button, Choice, cx, Field, IconButton, Sheet, Slider, Swatch, Toggle } from './kit'
import { useApp } from './store'

export const typeIcon = (g: Pick<GarmentType, 'shape'>, hex = '#85888b') => <img src={garmentUrl(g.shape, { colours: [{ hex, share: 1 }], pattern: 'plain' })} alt="" loading="lazy" className="garment size-full object-contain" />

/** Changing type also moves the defaults that come with it, unless the item was already saved with its own. */
export function withType(item: Item, type: GarmentType): Item {
  const hex = item.colours[0]?.hex ?? '#85888b', fresh = makeItem(type.id, hex, {}, type)
  return { ...item, typeId: type.id, name: fresh.name, formality: fresh.formality, warmth: fresh.warmth, fabric: fresh.fabric, fit: fresh.fit, arms: undefined, legs: undefined }
}

export function TypePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (g: GarmentType) => void }) {
  const { profile, custom } = useApp(), [q, setQ] = useState(''), [all, setAll] = useState(false), [making, setMaking] = useState(false)
  const groups = GROUPS.filter((g) => all || q || profile.groups.includes(g.id))
  const hits = (g: string) => TYPES.filter((x) => x.group === g && t(x.label).toLowerCase().includes(q.toLowerCase()))
  const cell = (g: GarmentType) => (
    <button key={g.id} type="button" onClick={() => onPick(g)} className="flex flex-col items-center gap-2 rounded-control p-2 text-center active:bg-fold">
      <span className="h-20 w-full">{typeIcon(g)}</span><span className="small">{g.custom ? g.label : t(g.label)}</span>
    </button>
  )
  return (
    <Sheet open={open} onClose={onClose} title={t('What kind of piece is it?')}>
      {making ? <CustomType onDone={(g) => { setMaking(false); if (g) onPick(g) }} /> : <>
        <input className="field mb-4" type="search" placeholder={t('Search, for example kurta')} aria-label={t('Search garment types')} value={q} onChange={(e) => setQ(e.target.value)} />
        {custom.length > 0 && !q && <div className="mb-5"><h3 className="mb-1 font-medium">{t('Your own types')}</h3><div className="grid grid-cols-3 gap-1 sm:grid-cols-4">{custom.map(cell)}</div></div>}
        {groups.map((g) => { const h = hits(g.id); return h.length > 0 && <div key={g.id} className="mb-5"><h3 className="mb-1 font-medium">{t(g.label)}</h3><div className="grid grid-cols-3 gap-1 sm:grid-cols-4">{h.map(cell)}</div></div> })}
        {q && !groups.some((g) => hits(g.id).length) && <p className="py-4 text-wash">{t('Nothing matches. Add your own type below.')}</p>}
        <div className="flex flex-wrap gap-2">
          {!all && !q && profile.groups.length < GROUPS.length && <Button onClick={() => setAll(true)}>{t('Show every category')}</Button>}
          <Button onClick={() => setMaking(true)}><Plus size={18} />{t('Add your own type')}</Button>
        </div>
      </>}
    </Sheet>
  )
}
function CustomType({ onDone }: { onDone: (g?: GarmentType) => void }) {
  const { profile } = useApp(), [label, setLabel] = useState(''), [slot, setSlot] = useState<Slot>('top'), [shape, setShape] = useState('tee')
  const shapes = useMemo(() => [...new Set(TYPES.filter((x) => x.slot === slot).map((x) => x.shape))].filter((s) => SHAPES[s]), [slot])
  const save = async () => {
    const like = TYPES.find((x) => x.slot === slot && x.shape === shape)!
    const g: GarmentType = { ...like, id: `custom-${uid()}`, label: label.trim(), slot, shape, custom: true }
    await db.types.add({ ...g, profileId: profile.id })
    onDone(g)
  }
  return (
    <div className="space-y-5">
      <Field label={t('Name')}><input className="field" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} /></Field>
      <Choice label={t('Where is it worn?')} options={SLOTS.map((s) => ({ id: s, label: t(SLOT_LABELS[s]) }))} value={slot} onChange={(s) => { setSlot(s); setShape(TYPES.find((x) => x.slot === s)!.shape) }} />
      <fieldset><legend className="mb-2 font-medium">{t('Closest shape')}</legend><div className="grid grid-cols-4 gap-2">{shapes.map((s) => (
        <label key={s} className="chip relative !h-24 justify-center !p-2"><input type="radio" name="shape" aria-label={t(TYPES.find((x) => x.shape === s)!.label)} className="absolute inset-0 opacity-0" checked={shape === s} onChange={() => setShape(s)} />{typeIcon({ shape: s })}</label>))}</div></fieldset>
      <div className="flex gap-2"><Button onClick={() => onDone()}>{t('Cancel')}</Button><Button kind="primary" disabled={!label.trim()} onClick={() => void save()}>{t('Save type')}</Button></div>
    </div>
  )
}

export function ColourSheet({ open, onClose, hex, onPick, title }: { open: boolean; onClose: () => void; hex?: string; onPick: (hex: string) => void; title?: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={title ?? t('Choose a colour')}>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-4">
        {NAMES.map(([name, h]) => <button key={h} type="button" onClick={() => onPick(h)} className="small flex min-h-12 items-center gap-2 rounded-control px-2 text-start active:bg-fold"><Swatch hex={h} className="!size-7" />{t(name)}</button>)}
      </div>
      <div className="mt-4"><Field label={t('Or pick an exact colour')}><input type="color" className="h-12 w-full rounded-control border border-edge bg-cloth p-1" value={hex ?? '#85888b'} onChange={(e) => onPick(e.target.value)} /></Field></div>
    </Sheet>
  )
}

export function ItemForm({ item, onChange, guesses, needsType }: { item: Item; onChange: (i: Item) => void; guesses?: Guess[]; needsType?: boolean }) {
  const { types, profile } = useApp(), [picking, setPicking] = useState(false), [colour, setColour] = useState<number | null>(null), more = useId()
  const type = typeOf(item, types), set = (p: Partial<Item>) => onChange({ ...item, ...p })
  const pick = (g: GarmentType) => { onChange(withType(item, g)); setPicking(false) }
  const main = ['top', 'bottom', 'onepiece', 'drape', 'blouse', 'layer'].includes(type.slot)
  const covers = ['top', 'onepiece', 'blouse', 'layer'].includes(type.slot), legs = ['bottom', 'onepiece'].includes(type.slot)
  const setColours = (hexes: string[]) => {
    const n = hexes.length, colours = hexes.map((hex, i) => ({ hex, share: i === 0 ? (n === 1 ? 1 : 0.7) : 0.3 / (n - 1) }))
    // Keep a name in step with the colour until the user writes their own.
    const auto = item.name === `${colourName(item.colours[0]?.hex ?? '')} ${type.label.toLowerCase()}`
    set({ colours, ...(auto ? { name: `${colourName(hexes[0]!)} ${type.label.toLowerCase()}` } : {}) })
  }
  const hexes = item.colours.map((c) => c.hex)
  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-2 font-medium">{needsType ? t('What is it?') : t('Type')}</h2>
        {needsType ? (
          <div className="flex flex-wrap gap-2">
            {guesses?.map((g) => { const x = types.get(g.typeId); return x && <button key={g.typeId} type="button" className="chip" onClick={() => pick(x)}><span className="size-7">{typeIcon(x)}</span>{t(x.label)}</button> })}
            <button type="button" className="chip" onClick={() => setPicking(true)}>{guesses?.length ? t('Something else') : t('Choose type')}</button>
          </div>
        ) : <button type="button" onClick={() => setPicking(true)} className="chip w-full !justify-start"><span className="size-8">{typeIcon(type)}</span><span className="flex-1 text-start">{type.custom ? type.label : t(type.label)}</span><Pencil size={18} aria-hidden /><span className="sr-only">{t('Change type')}</span></button>}
      </div>
      <div>
        <h2 className="mb-2 font-medium">{t('Colours, main one first')}</h2>
        <div className="flex flex-wrap gap-2">
          {hexes.map((h, i) => (
            <span key={i} className="chip !pe-0">
              <button type="button" className="flex min-h-12 items-center gap-2" onClick={() => setColour(i)}><Swatch hex={h} />{t(colourName(h))}<span className="sr-only">{t('Change colour')}</span></button>
              {hexes.length > 1 ? <IconButton label={t('Remove {colour}', { colour: t(colourName(h)) })} onClick={() => setColours(hexes.filter((_, j) => j !== i))}><Trash2 size={18} /></IconButton> : <span className="w-3.5" />}
            </span>
          ))}
          {hexes.length < 4 && <button type="button" className="chip" onClick={() => setColour(hexes.length)}><Plus size={18} />{t('Add colour')}</button>}
        </div>
      </div>
      <Field label={t('Name')}><input className="field" value={item.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Choice label={t('Pattern')} options={PATTERNS.map((p) => ({ id: p.id, label: t(p.label) }))} value={item.pattern} onChange={(pattern) => set({ pattern })} />
      <details className="group border-t border-fold pt-2">
        <summary className="flex min-h-12 items-center justify-between font-medium" aria-describedby={more}>{t('More details')}<span aria-hidden className="text-xl transition-transform duration-150 group-open:rotate-45">+</span></summary>
        <p id={more} className="small mb-5 text-wash">{t('Filled in from the type. Change anything that is not right for this piece.')}</p>
        <div className="space-y-6">
          <Slider label={t('How dressy')} value={item.formality} min={1} max={5} onChange={(formality) => set({ formality })} text={t(FORMALITY_LABELS[item.formality - 1]!)} />
          {main && <Slider label={t('Warmth')} value={item.warmth} min={0} max={3} onChange={(w) => set({ warmth: w as Level })} text={t(WARMTH_LABELS[item.warmth]!)} />}
          {covers && <Slider label={t('Sleeves')} value={item.arms ?? type.arms ?? 0} min={0} max={3} onChange={(n) => set({ arms: n as Level })} text={t(ARM_LABELS[item.arms ?? type.arms ?? 0]!)} />}
          {legs && <Slider label={t('Length')} value={item.legs ?? type.legs ?? 0} min={0} max={3} onChange={(n) => set({ legs: n as Level })} text={t(LEG_LABELS[item.legs ?? type.legs ?? 0]!)} />}
          {main && <Choice label={t('Fit')} options={FITS.map((f) => ({ id: f.id, label: t(f.label) }))} value={item.fit} onChange={(fit) => set({ fit })} />}
          <Field label={t('Fabric')}><select className="field" value={item.fabric} onChange={(e) => set({ fabric: e.target.value })}>{FABRICS.map((f) => <option key={f} value={f}>{t(f)}</option>)}</select></Field>
          <Field label={t('Price in {currency}', { currency: profile.prefs.currency })} hint={t('Optional. Used for cost per wear.')}><input className="field" type="number" inputMode="decimal" min={0} value={item.price ?? ''} onChange={(e) => set({ price: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })} /></Field>
          <Toggle label={t('Part of a uniform')} hint={t('Offered when you choose the Uniform dress code.')} checked={item.tags.includes('uniform')} onChange={(on) => set({ tags: on ? [...item.tags, 'uniform'] : item.tags.filter((x) => x !== 'uniform') })} />
        </div>
      </details>
      <TypePicker open={picking} onClose={() => setPicking(false)} onPick={pick} />
      <ColourSheet open={colour !== null} onClose={() => setColour(null)} hex={hexes[colour ?? 0]} onPick={(h) => { const n = [...hexes]; n[colour!] = h; setColours(n); setColour(null) }} />
    </div>
  )
}
export const FormBar = ({ children }: { children: React.ReactNode }) => <div data-formbar className={cx('sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 mt-8 flex flex-wrap gap-2 border-t border-fold bg-wall px-4 py-3 md:bottom-0')}>{children}</div>

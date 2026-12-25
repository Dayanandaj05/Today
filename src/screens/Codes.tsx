import { ChevronRight, Plus } from 'lucide-react'
import { DRESS_CODES } from '../data/dresscodes'
import { FORMALITY_LABELS, SLOT_LABELS, TYPES } from '../data/taxonomy'
import { db } from '../db/db'
import { uid } from '../engine/make'
import type { DressCode, Level, Slot } from '../engine/types'
import { list, t } from '../lib/i18n'
import { go, href } from '../lib/router'
import { Button, Checks, Choice, Empty, Field, Screen, Slider, useToast } from '../ui/kit'
import { useApp } from '../ui/store'

const TAGS: [string, string][] = [['shorts', 'Shorts and short skirts'], ['denim', 'Denim'], ['open', 'Open shoes'], ['less-comfy', 'Heels']]
const ONLY: [string, string][] = [['active', 'Sportswear only'], ['uniform', 'Uniform pieces only'], ['festive', 'Festive pieces only']]
export function Codes({ id }: { id?: string }) {
  const { codes, profile } = useApp(), notify = useToast()
  const put = (c: DressCode, deleted = false) => db.codes.put({ key: `${profile.id}:${c.id}`, profileId: profile.id, code: c, deleted })
  if (!id) return (
    <Screen title={t('Dress codes')} back action={<Button onClick={async () => { const c: DressCode = { ...DRESS_CODES[1]!, id: uid(), label: t('My dress code'), custom: true }; await put(c); go(`codes/${c.id}`) }}><Plus size={18} />{t('New')}</Button>}>
      <ul className="border-t border-line">{codes.map((c) => <li key={c.id}><a href={href(`codes/${c.id}`)} className="flex min-h-16 items-center border-b border-line py-2"><span className="flex-1"><span className="block font-medium">{c.label}</span><span className="small block text-muted">{t('{from} to {to}', { from: t(FORMALITY_LABELS[Math.round(c.formality[0]) - 1]!), to: t(FORMALITY_LABELS[Math.round(c.formality[1]) - 1]!).toLowerCase() })}{c.requires.length > 0 && `, ${t('needs {slot}', { slot: list(c.requires.map((s) => t(SLOT_LABELS[s]).toLowerCase())) })}`}</span></span><ChevronRight size={20} aria-hidden className="text-muted rtl:-scale-x-100" /></a></li>)}</ul>
    </Screen>
  )
  const c = codes.find((x) => x.id === id)
  if (!c) return <Screen title={t('Not found')} back><Empty title={t('This dress code is gone')} text={t('It may have been deleted.')} /></Screen>
  // Built-in labels are translated on the way out, so store the original text unless it was edited.
  const original = DRESS_CODES.find((x) => x.id === id), set = (p: Partial<DressCode>) => void put({ ...c, ...(original && !p.label ? { label: c.label === t(original.label) ? original.label : c.label } : {}), ...p })
  const known = new Set(TAGS.map((x) => x[0]))
  return (
    <Screen title={c.label} back>
      <p className="mb-6 text-muted">{t('Changes save as you make them.')}</p>
      <div className="space-y-7">
        <Field label={t('Name')}><input className="field" defaultValue={c.label} maxLength={40} onBlur={(e) => { const label = e.target.value.trim(); if (label && label !== c.label) set({ label }) }} /></Field>
        <Slider label={t('Least dressy')} min={1} max={5} step={0.5} value={c.formality[0]} onChange={(n) => set({ formality: [n, Math.max(n, c.formality[1])] })} text={t(FORMALITY_LABELS[Math.floor(c.formality[0]) - 1]!)} />
        <Slider label={t('Most dressy')} min={1} max={5} step={0.5} value={c.formality[1]} onChange={(n) => set({ formality: [Math.min(n, c.formality[0]), n] })} text={t(FORMALITY_LABELS[Math.floor(c.formality[1]) - 1]!)} />
        <Slider label={t('Boldest pattern')} min={0} max={3} value={c.maxPattern} onChange={(n) => set({ maxPattern: n as Level })} text={[t('Plain only'), t('Stripes, dots, borders'), t('Checks too'), t('Anything')][c.maxPattern]!} />
        <Checks label={t('Must include')} options={(['footwear', 'layer', 'headwear', 'neckwear', 'belt'] as Slot[]).map((s) => ({ id: s, label: t(SLOT_LABELS[s]) }))} value={c.requires} onChange={(requires) => set({ requires })} />
        <Checks label={t('Leave out')} options={TAGS.map(([x, label]) => ({ id: x, label: t(label) }))} value={c.avoidTags} onChange={(v) => set({ avoidTags: [...c.avoidTags.filter((x) => !known.has(x)), ...v.filter((x) => known.has(x))] })} />
        <Checks label={t('Only allow')} options={ONLY.map(([x, label]) => ({ id: x, label: t(label) }))} value={c.onlyTags} onChange={(onlyTags) => set({ onlyTags })} />
        <Choice<number> label={t('Sleeves')} value={c.minArms} onChange={(v) => set({ minArms: v as Level })} options={[t('Any'), t('Short or longer'), t('Elbow or longer'), t('Full')].map((label, i) => ({ id: i, label }))} />
        <Choice<number> label={t('Legs')} value={c.minLegs} onChange={(v) => set({ minLegs: v as Level })} options={[t('Any'), t('Knee or longer'), t('Calf or longer'), t('Full')].map((label, i) => ({ id: i, label }))} />
        <details><summary className="flex min-h-12 items-center font-medium underline underline-offset-4">{t('Leave out specific types')}</summary><div className="mt-2"><Checks hideLabel label={t('Leave out specific types')} options={TYPES.filter((x) => profile.groups.includes(x.group) || c.avoidTypes.includes(x.id)).map((x) => ({ id: x.id, label: t(x.label) }))} value={c.avoidTypes} onChange={(avoidTypes) => set({ avoidTypes })} /></div></details>
        <div className="flex flex-wrap gap-2">
          {original && <Button onClick={async () => { const key = `${profile.id}:${c.id}`, old = await db.codes.get(key); await db.codes.delete(key); notify(t('Back to the original rules'), old && (() => db.codes.put(old))) }}>{t('Reset to original')}</Button>}
          {codes.length > 1 && <Button kind="danger" onClick={async () => { await put(c, true); notify(t('{name} deleted', { name: c.label }), () => put(c)); go('codes', true) }}>{t('Delete')}</Button>}
        </div>
      </div>
    </Screen>
  )
}

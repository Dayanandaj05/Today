import { useState } from 'react'
import { samples } from '../data/sample'
import { CURRENCIES, GROUPS } from '../data/taxonomy'
import { addSamples, createProfile } from '../db/db'
import { defaultPrefs } from '../engine/make'
import { outfitFrom, typeMap } from '../engine/outfit'
import { DRESS_CODES } from '../data/dresscodes'
import { t } from '../lib/i18n'
import { go } from '../lib/router'
import { Button, Choice, Field, useToast } from '../ui/kit'
import { lendPicture } from '../ui/picture'
import { Plate } from '../ui/Stage'

const REGION: Record<string, string> = { IN: 'INR', GB: 'GBP', US: 'USD', AE: 'AED', AU: 'AUD', CA: 'CAD', SG: 'SGD', LK: 'LKR', PK: 'PKR', BD: 'BDT', NG: 'NGN', KE: 'KES', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', JP: 'JPY', PH: 'PHP', ID: 'IDR', MY: 'MYR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR' }
const guessCurrency = () => REGION[navigator.language.split('-')[1] ?? ''] ?? 'USD'
const ALL = GROUPS.map((g) => g.id as string)

/** A real outfit from the sample photos, laid out exactly as the app does it. */
const HERO = (() => {
  const items = samples().filter((s) => ['cream', 'brown', 'oxford'].includes(s.pic)).map(({ pic, item }) => { lendPicture(`hero:${pic}`, `${import.meta.env.BASE_URL}sample/${pic}.webp`); return { ...item, id: pic, imageId: `hero:${pic}` } })
  return outfitFrom(items.map((i) => i.id), items, { types: typeMap(), code: DRESS_CODES[1]!, weather: { tempC: 22, rain: false }, prefs: defaultPrefs() })!
})()

export function Onboarding({ onCancel }: { onCancel?: () => void }) {
  const [step, setStep] = useState(onCancel ? 1 : 0), [name, setName] = useState(''), [groups, setGroups] = useState<string[]>([]), [currency, setCurrency] = useState(guessCurrency)
  const [arms, setArms] = useState<0 | 1 | 3>(0), [legs, setLegs] = useState<0 | 1 | 3>(0), [head, setHead] = useState<'no' | 'yes'>('no'), [busy, setBusy] = useState(false), notify = useToast()
  const finish = async (to: string, sample = false, picked = groups) => {
    if (busy) return
    setBusy(true)
    const p = await createProfile(name.trim() || t('Me'), picked.length ? picked : ALL, { ...defaultPrefs(), currency, minArms: arms, minLegs: legs, coverHead: head === 'yes' })
    if (sample) await addSamples(p.id, currency).catch(() => notify(t('Could not load the sample clothes. Try again.')))
    onCancel?.()
    go(to, true)
  }
  if (step === 0) return (
    <main className="flex min-h-dvh flex-col md:grid md:grid-cols-2">
      <div aria-hidden className="relative min-h-64 flex-1"><Plate outfit={HERO} className="!absolute inset-0 !aspect-auto" /></div>
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 md:my-auto md:max-w-md md:px-12">
        <h1 className="title">{t('Know what to wear, from what you own')}</h1>
        <p className="mt-2 text-muted">{t('Photograph your clothes and Tana puts outfits together. Your photos stay on this device, and it works without internet.')}</p>
        <div className="mt-5 grid gap-2">
          <Button kind="primary" onClick={() => setStep(1)}>{t('Set up my wardrobe')}</Button>
          <Button disabled={busy} onClick={() => void finish('today', true, ALL)}>{t('Try sample clothes')}</Button>
          <Button kind="quiet" className="!min-h-12" disabled={busy} onClick={() => void finish('today', false, ALL)}>{t('Skip setup')}</Button>
        </div>
      </div>
    </main>
  )
  return (
    <main className="mx-auto min-h-dvh max-w-2xl p-5 pb-32">
      <p className="small text-muted">{t('Step {n} of 2', { n: step })}</p>
      {step === 1 ? <>
        <h1 className="title mt-1" tabIndex={-1} ref={(e) => e?.focus({ preventScroll: true })}>{t('What do you wear?')}</h1>
        <p className="mt-2 text-muted">{t('Pick any that apply. You can change this later.')}</p>
        <fieldset className="mt-5 border-t border-line"><legend className="sr-only">{t('Clothing categories')}</legend>
          {GROUPS.map((g) => { const on = groups.includes(g.id); return (
            <label key={g.id} className="flex min-h-14 items-center gap-4 border-b border-line py-2 font-medium"><input type="checkbox" className="size-6 shrink-0 accent-accent" checked={on} onChange={() => setGroups(on ? groups.filter((x) => x !== g.id) : [...groups, g.id])} />{t(g.label)}</label>) })}
        </fieldset>
      </> : <>
        <h1 className="title mt-1" tabIndex={-1} ref={(e) => e?.focus({ preventScroll: true })}>{t('Anything to always respect?')}</h1>
        <p className="mt-2 text-muted">{t('All optional. Tana never suggests less coverage than you choose here.')}</p>
        <div className="mt-6 space-y-6">
          <Choice label={t('Sleeves')} value={arms} onChange={setArms} options={[{ id: 0, label: t('Any') }, { id: 1, label: t('At least short sleeves') }, { id: 3, label: t('Full sleeves') }]} />
          <Choice label={t('Legs')} value={legs} onChange={setLegs} options={[{ id: 0, label: t('Any') }, { id: 1, label: t('Knee or longer') }, { id: 3, label: t('Full length') }]} />
          <Choice label={t('Head covering')} value={head} onChange={setHead} options={[{ id: 'no', label: t('Not needed') }, { id: 'yes', label: t('Always include one') }]} />
          <Field label={t('Currency')}><select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label={t('Name for this wardrobe')} hint={t('Several people can share one device, each with their own.')}><input className="field" value={name} maxLength={30} placeholder={t('Me')} onChange={(e) => setName(e.target.value)} /></Field>
        </div>
      </>}
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl flex-wrap gap-2 px-5 py-3">
          <Button onClick={() => (step === 1 ? (onCancel ? onCancel() : setStep(0)) : setStep(1))}>{step === 1 && onCancel ? t('Cancel') : t('Back')}</Button>
          <Button kind="primary" className="flex-1" disabled={busy} onClick={() => (step === 1 ? setStep(2) : void finish('add'))}>{step === 1 ? (groups.length ? t('Continue') : t('Show everything')) : t('Add my first clothes')}</Button>
        </div>
      </div>
    </main>
  )
}

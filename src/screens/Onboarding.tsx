import { useState } from 'react'
import { sampleWardrobe } from '../data/sample'
import { CURRENCIES, GROUPS } from '../data/taxonomy'
import { createProfile, db } from '../db/db'
import { defaultPrefs } from '../engine/make'
import { generateOutfits, typeMap } from '../engine/outfit'
import { DRESS_CODES } from '../data/dresscodes'
import { t } from '../lib/i18n'
import { go } from '../lib/router'
import { garmentUrl } from '../ui/garments'
import { Button, Choice, cx, Field } from '../ui/kit'
import { layoutOutfit } from '../ui/layout'
import { stripOf, wallTint } from '../ui/Plate'

const TYPES = typeMap()
const REGION: Record<string, string> = { IN: 'INR', GB: 'GBP', US: 'USD', AE: 'AED', AU: 'AUD', CA: 'CAD', SG: 'SGD', LK: 'LKR', PK: 'PKR', BD: 'BDT', NG: 'NGN', KE: 'KES', ZA: 'ZAR', BR: 'BRL', MX: 'MXN', JP: 'JPY', PH: 'PHP', ID: 'IDR', MY: 'MYR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR' }
const guessCurrency = () => REGION[navigator.language.split('-')[1] ?? ''] ?? 'USD'
const ALL = GROUPS.map((g) => g.id as string)

const [HERO] = generateOutfits(sampleWardrobe().filter((i) => ['kurta', 'chinos', 'loafers', 'bag'].includes(i.typeId)), { types: TYPES, code: DRESS_CODES[1]!, weather: { tempC: 25, rain: false }, prefs: defaultPrefs() })
function HeroPlate() {
  return (
    <div aria-hidden className="flex aspect-[4/5] max-h-[52dvh] w-full max-w-sm overflow-hidden rounded-plate md:max-h-none md:max-w-md" style={{ background: wallTint(HERO!) }}>
      <div className="relative m-4 flex-1">{layoutOutfit(HERO!.items).map((b, i) => <img key={b.slot} alt="" src={garmentUrl(TYPES.get(b.item.typeId)!.shape, b.item)} className="garment settle absolute object-contain" style={{ insetInlineStart: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, zIndex: b.z, animationDelay: `${i * 70}ms` }} />)}</div>
      <div className="flex w-[14%] flex-col">{stripOf(HERO!).map((c) => <span key={c.hex} className="flex-1" style={{ background: c.hex }} />)}</div>
    </div>
  )
}

export function Onboarding({ onCancel }: { onCancel?: () => void }) {
  const [step, setStep] = useState(onCancel ? 1 : 0), [name, setName] = useState(''), [groups, setGroups] = useState<string[]>([]), [currency, setCurrency] = useState(guessCurrency)
  const [arms, setArms] = useState<0 | 1 | 3>(0), [legs, setLegs] = useState<0 | 1 | 3>(0), [head, setHead] = useState<'no' | 'yes'>('no'), [busy, setBusy] = useState(false)
  const finish = async (to: string, sample = false, picked = groups) => {
    if (busy) return
    setBusy(true)
    const p = await createProfile(name.trim() || t('Me'), picked.length ? picked : ALL, { ...defaultPrefs(), currency, minArms: arms, minLegs: legs, coverHead: head === 'yes' })
    if (sample) await db.items.bulkAdd(sampleWardrobe(currency).map((i, n) => ({ ...i, profileId: p.id, createdAt: Date.now() - n })))
    onCancel?.()
    go(to, true)
  }
  if (step === 0) return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-6 p-5 md:flex-row md:items-center md:gap-16">
      <HeroPlate />
      <div className="max-w-md">
        <h1 className="display md:text-5xl md:leading-[1.05]">{t('Know what to wear, from what you own.')}</h1>
        <p className="mt-3 text-wash">{t('Add five things and Almi puts outfits together. Your photos stay on this device, and it works without internet.')}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button kind="primary" onClick={() => setStep(1)}>{t('Set up my wardrobe')}</Button>
          <Button disabled={busy} onClick={() => void finish('today', true, ALL)}>{t('Explore a sample wardrobe')}</Button>
          <Button kind="quiet" className="sm:-ms-3" disabled={busy} onClick={() => void finish('quick', false, ALL)}>{t('Skip setup')}</Button>
        </div>
      </div>
    </main>
  )
  return (
    <main className="mx-auto min-h-dvh max-w-2xl p-5 pb-32">
      <p className="small text-wash">{t('Step {n} of 2', { n: step })}</p>
      {step === 1 ? <>
        <h1 className="display mt-1" tabIndex={-1} ref={(e) => e?.focus({ preventScroll: true })}>{t('What do you wear?')}</h1>
        <p className="mt-2 text-wash">{t('Pick any that apply. You can change this later.')}</p>
        <fieldset className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.75rem),1fr))] gap-3 sm:grid-cols-3"><legend className="sr-only">{t('Clothing categories')}</legend>
          {GROUPS.map((g) => { const on = groups.includes(g.id); return (
            <label key={g.id} className={cx('relative flex flex-col gap-2 rounded-control border-2 p-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo', on ? 'border-indigo bg-cloth' : 'border-fold')}>
              <input type="checkbox" className="absolute inset-0 opacity-0" checked={on} onChange={() => setGroups(on ? groups.filter((x) => x !== g.id) : [...groups, g.id])} />
              <span aria-hidden className="flex h-20 justify-center gap-1">{g.shapes.map((s, i) => <img key={s} alt="" className="garment h-full min-w-0 flex-1 object-contain" src={garmentUrl(s, { colours: [{ hex: ['#24386b', '#c9b38f'][i]!, share: 1 }], pattern: 'plain' })} />)}</span>
              <span className="flex items-start gap-2 font-medium leading-tight"><span aria-hidden className={cx('mt-0.5 grid size-5 shrink-0 place-items-center rounded border text-sm', on ? 'border-indigo bg-indigo text-on-indigo' : 'border-edge')}>{on && '✓'}</span>{t(g.label)}</span>
            </label>) })}
        </fieldset>
      </> : <>
        <h1 className="display mt-1" tabIndex={-1} ref={(e) => e?.focus({ preventScroll: true })}>{t('Anything to always respect?')}</h1>
        <p className="mt-2 text-wash">{t('All optional. Almi never suggests less coverage than you choose here.')}</p>
        <div className="mt-6 space-y-6">
          <Choice label={t('Sleeves')} value={arms} onChange={setArms} options={[{ id: 0, label: t('Any') }, { id: 1, label: t('At least short sleeves') }, { id: 3, label: t('Full sleeves') }]} />
          <Choice label={t('Legs')} value={legs} onChange={setLegs} options={[{ id: 0, label: t('Any') }, { id: 1, label: t('Knee or longer') }, { id: 3, label: t('Full length') }]} />
          <Choice label={t('Head covering')} value={head} onChange={setHead} options={[{ id: 'no', label: t('Not needed') }, { id: 'yes', label: t('Always include one') }]} />
          <Field label={t('Currency')}><select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label={t('Name for this wardrobe')} hint={t('Several people can share one device, each with their own.')}><input className="field" value={name} maxLength={30} placeholder={t('Me')} onChange={(e) => setName(e.target.value)} /></Field>
        </div>
      </>}
      <div className="fixed inset-x-0 bottom-0 border-t border-fold bg-wall pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl flex-wrap gap-2 p-4">
          <Button onClick={() => (step === 1 ? (onCancel ? onCancel() : setStep(0)) : setStep(1))}>{step === 1 && onCancel ? t('Cancel') : t('Back')}</Button>
          <Button kind="primary" className="flex-1" disabled={busy} onClick={() => (step === 1 ? setStep(2) : void finish('quick'))}>{step === 1 ? (groups.length ? t('Continue') : t('Show everything')) : t('Add my first pieces')}</Button>
        </div>
      </div>
    </main>
  )
}

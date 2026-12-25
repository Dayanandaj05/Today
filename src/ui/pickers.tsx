import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { OCCASIONS } from '../data/taxonomy'
import { setKV } from '../db/db'
import type { DressCode, Weather } from '../engine/types'
import { t } from '../lib/i18n'
import { Button, Sheet } from './kit'
import { useApp } from './store'
import { go } from '../lib/router'

/** People say how the day feels. The engine works in degrees, so each answer stands for a typical day. */
const DAYS = [{ id: 'hot', label: 'Hot', tempC: 32 }, { id: 'mild', label: 'Mild', tempC: 22 }, { id: 'cold', label: 'Cold', tempC: 8 }] as const
const dayOf = (c: number) => (c >= 27 ? DAYS[0] : c >= 15 ? DAYS[1] : DAYS[2])
export const weatherText = (w: Weather) => (w.rain ? { hot: t('Hot, rainy day'), mild: t('Mild, rainy day'), cold: t('Cold, rainy day') } : { hot: t('Hot day'), mild: t('Mild day'), cold: t('Cold day') })[dayOf(w.tempC).id]
/** The occasion that a dress code stands for, or the code itself when it is one of your own. */
export const occasionOf = (code: DressCode) => { const o = OCCASIONS.find((x) => x.code === code.id); return o ? t(o.label) : code.label }

export function CodeSheet({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value: string; onPick: (c: DressCode) => void }) {
  const { codes } = useApp()
  return (
    <Sheet open={open} onClose={onClose} title={t('What is the day for?')}>
      <ul>{codes.map((c) => <li key={c.id}><button type="button" aria-current={c.id === value} onClick={() => { onPick(c); onClose() }} className="flex min-h-12 w-full items-center justify-between px-3 text-start aria-[current=true]:bg-btn aria-[current=true]:text-on-btn">{c.label}{c.id === value && <span aria-hidden>✓</span>}</button></li>)}</ul>
      <Button className="mt-3" onClick={() => { onClose(); go('codes') }}>{t('Edit dress codes')}</Button>
    </Sheet>
  )
}
export function WeatherFields({ value, onChange }: { value: Weather; onChange: (w: Weather) => void }) {
  return (
    <fieldset><legend className="mb-2 font-medium">{t('Weather')}</legend>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((d) => <label key={d.id} className="chip relative"><input type="radio" name="weather" className="absolute inset-0 opacity-0" checked={dayOf(value.tempC).id === d.id} onChange={() => onChange({ ...value, tempC: d.tempC })} />{t(d.label)}</label>)}
        <label className="chip relative"><input type="checkbox" className="absolute inset-0 opacity-0" checked={value.rain} onChange={(e) => onChange({ ...value, rain: e.target.checked })} />{t('Rain')}</label>
      </div>
    </fieldset>
  )
}
/** Occasion and weather together, opened from the title on Today. */
export function DaySheet({ open, onClose, value, onPick, children }: { open: boolean; onClose: () => void; value: string; onPick: (c: DressCode) => void; children?: ReactNode }) {
  const { codes, weather, profile } = useApp()
  const known = OCCASIONS.map((o) => codes.find((c) => c.id === o.code)).filter((c): c is DressCode => !!c), rest = codes.filter((c) => !known.includes(c))
  return (
    <Sheet open={open} onClose={onClose} title={t('What is today like?')}>
      {children}
      <WeatherFields value={weather} onChange={(w) => void setKV(`weather:${profile.id}`, w)} />
      <h3 className="mb-1 mt-6 font-medium">{t('Occasion')}</h3>
      <ul className="border-t border-line">{[...known, ...rest].map((c) => { const name = occasionOf(c), on = c.id === value; return <li key={c.id}><button type="button" aria-current={on} onClick={() => { onPick(c); onClose() }} className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line py-1 text-start"><span className={on ? 'font-semibold' : ''}>{name}{name !== c.label && <span className="small ms-2 font-normal text-muted">{c.label}</span>}</span>{on && <Check size={20} aria-hidden />}</button></li> })}</ul>
      <Button className="mt-4 w-full" onClick={() => { onClose(); go('codes') }}>{t('Edit dress codes')}</Button>
    </Sheet>
  )
}

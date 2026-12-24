import { CloudRain } from 'lucide-react'
import { setKV } from '../db/db'
import type { DressCode, Weather } from '../engine/types'
import { num, t } from '../lib/i18n'
import { Button, Sheet, Slider, Toggle } from './kit'
import { useApp } from './store'
import { go } from '../lib/router'

export const feel = (c: number) => (c >= 32 ? t('Hot') : c >= 25 ? t('Warm') : c >= 18 ? t('Mild') : c >= 10 ? t('Cool') : t('Cold'))
export const tempText = (c: number) => (/-(US|LR|KY|BS|BZ)$/.test(navigator.language) ? `${num((c * 9) / 5 + 32)}°F` : `${num(c)}°C`)

export function CodeSheet({ open, onClose, value, onPick }: { open: boolean; onClose: () => void; value: string; onPick: (c: DressCode) => void }) {
  const { codes } = useApp()
  return (
    <Sheet open={open} onClose={onClose} title={t('What is the day for?')}>
      <ul>{codes.map((c) => <li key={c.id}><button type="button" aria-current={c.id === value} onClick={() => { onPick(c); onClose() }} className="flex min-h-12 w-full items-center justify-between rounded-control px-3 text-start aria-[current=true]:bg-indigo aria-[current=true]:text-on-indigo">{c.label}{c.id === value && <span aria-hidden>✓</span>}</button></li>)}</ul>
      <Button className="mt-3" onClick={() => { onClose(); go('codes') }}>{t('Edit dress codes')}</Button>
    </Sheet>
  )
}
export function WeatherFields({ value, onChange }: { value: Weather; onChange: (w: Weather) => void }) {
  return <>
    <Slider label={t('Temperature')} min={-10} max={45} value={value.tempC} onChange={(tempC) => onChange({ ...value, tempC })} text={`${tempText(value.tempC)}, ${feel(value.tempC)}`} />
    <Toggle label={t('Rain likely')} checked={value.rain} onChange={(rain) => onChange({ ...value, rain })} />
  </>
}
export function WeatherSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { weather, profile } = useApp()
  return <Sheet open={open} onClose={onClose} title={t('How is the weather?')} hint={t('Almi works offline, so it cannot look this up. It remembers your last answer.')}><WeatherFields value={weather} onChange={(w) => void setKV(`weather:${profile.id}`, w)} /><Button kind="primary" className="mt-4 w-full" onClick={onClose}>{t('Done')}</Button></Sheet>
}
export const WeatherLabel = ({ w }: { w: Weather }) => <>{feel(w.tempC)}, {tempText(w.tempC)}{w.rain && <CloudRain size={18} aria-label={t('rain')} />}</>

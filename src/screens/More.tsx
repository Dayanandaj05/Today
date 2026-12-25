import { ChevronRight, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { GROUPS } from '../data/taxonomy'
import { CURRENCIES, FABRICS, FITS } from '../data/taxonomy'
import { BackupError, exportBackup, importBackup } from '../db/backup'
import { db, patchItems, removeProfile, setKV } from '../db/db'
import { colourName, main } from '../engine/colour'
import type { Level, Preferences, Profile } from '../engine/types'
import { save } from '../lib/images'
import { dateText, money, num, t, tn } from '../lib/i18n'
import { go, href } from '../lib/router'
import { iso } from '../lib/dates'
import { ColourSheet } from '../ui/item-form'
import { Button, cx, Checks, Choice, Empty, Field, IconButton, NamedSwatch, Note, Screen, Section, Slider, Swatch, Toggle, useToast } from '../ui/kit'
import { Tile } from '../ui/picture'
import { useApp } from '../ui/store'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { keepOffline, toolsKept } from '../vision/client'

import { needsBackup } from '../lib/backup-due'

export function More() {
  const { profile, profiles, shelf, lastBackup } = useApp(), due = needsBackup(shelf.filter((i) => !i.sample).length, lastBackup)
  const groups = [
    [t('Your wardrobe'), [['plan', t('Plan'), t('Your week, what you wore, packing for a trip')], ['laundry', t('Laundry'), t('What is in the wash')], ['stats', t('Insights'), t('Least worn, cost per wear, colours')], ['colours', t('Colour combinations'), t('348 combinations, sorted by what you own')]]],
    [t('What suits you'), [['codes', t('Dress codes'), t('Edit the rules or add your own')], ['preferences', t('Preferences'), t('Coverage, fit, fabrics, colours, budget')], ['scan', t('Body and colour scan'), t('Optional. A small nudge for ranking')]]],
    [t('This device'), [['profiles', t('Profiles'), profiles.length > 1 ? tn('{n} profile', '{n} profiles', profiles.length) : profile.name], ['settings', t('Backup and restore'), due ? t('Time for a backup. Your wardrobe only lives on this device.') : t('Save or restore everything')]]],
  ] as const
  const [theme, set] = useState<Theme>(getTheme)
  return (
    <Screen title={t('You')}>
      {groups.map(([title, links], n) => <section key={title} className={n ? 'mt-8' : 'mt-1'}><h2 className="section mb-2">{title}</h2><ul className="border-t border-line">{links.map(([to, name, text]) => <li key={to}><a href={href(to)} className="flex min-h-16 items-center gap-4 border-b border-line py-2"><span className="min-w-0 flex-1"><span className="block font-medium">{name}</span><span className={cx('small block', to === 'settings' && due ? 'text-accent' : 'text-muted')}>{text}</span></span><ChevronRight size={20} strokeWidth={1.7} aria-hidden className="text-muted rtl:-scale-x-100" /></a></li>)}</ul></section>)}
      <div className="mt-8"><Choice label={t('Appearance')} value={theme} onChange={(v) => { set(v); setTheme(v) }} options={[{ id: 'system', label: t('Match device') }, { id: 'light', label: t('Light') }, { id: 'dark', label: t('Dark') }]} /></div>
    </Screen>
  )
}

export function Stats() {
  const { owned, wears, profile, recent, lastBackup } = useApp(), cur = profile.prefs.currency
  if (!owned.length) return <Screen title={t('Insights')} back><Empty title={t('No numbers yet')} text={t('Add some pieces and mark outfits as worn to see what earns its place.')}><Button kind="primary" onClick={() => go('add')}>{t('Add clothes')}</Button></Empty></Screen>
  const times = new Map<string, number>()
  for (const w of wears) for (const id of w.itemIds) times.set(id, (times.get(id) ?? 0) + 1)
  const n = (id: string) => times.get(id) ?? 0, value = owned.reduce((s, i) => s + (i.price ?? 0), 0), priced = owned.filter((i) => i.price)
  const colours = new Map<string, { hex: string; n: number }>()
  for (const i of owned) { const k = colourName(main(i)), c = colours.get(k); colours.set(k, { hex: c?.hex ?? main(i), n: (c?.n ?? 0) + 1 }) }
  const bars = [...colours].sort((a, b) => b[1].n - a[1].n), least = [...owned].sort((a, b) => n(a.id) - n(b.id) || (recent.get(b.id) ?? 1e6) - (recent.get(a.id) ?? 1e6) || a.createdAt - b.createdAt).slice(0, 6), most = owned.filter((i) => n(i.id)).sort((a, b) => n(b.id) - n(a.id)).slice(0, 6)
  const cost = priced.filter((i) => n(i.id)).map((i) => ({ i, c: i.price! / n(i.id) })).sort((a, b) => a.c - b.c)
  const tile = (i: (typeof owned)[number], text: string) => <li key={i.id}><a href={href(`item/${i.id}`)} className="block"><Tile item={i} className="h-36 w-full" /><span className="small mt-1.5 line-clamp-2">{i.name}</span><span className="small block text-muted">{text}</span></a></li>
  return (
    <Screen title={t('Insights')} back>
      <p className="text-lg">{tn('{n} piece', '{n} pieces', owned.length)}{value > 0 && `, ${t('worth about {cost} new', { cost: money(value, cur) })}`}. {tn('{n} outfit worn so far.', '{n} outfits worn so far.', wears.length)}</p>
      <Section title={t('Your colours')}>
        <div aria-hidden className="flex h-24 overflow-hidden">{bars.map(([k, c]) => <span key={k} style={{ background: c.hex, flex: c.n }} />)}</div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">{bars.map(([k, c]) => <li key={k} className="small"><NamedSwatch hex={c.hex} name={`${t(k)}, ${num(c.n)}`} /></li>)}</ul>
      </Section>
      <Section title={t('Give these a turn')} hint={t('Worn least so far.')} action={<Button kind="quiet" onClick={() => go(`today?with=${least[0]!.id}`)}>{t('Style the first')}</Button>}><ul className="grid grid-cols-3 gap-x-1 gap-y-4">{least.map((i) => tile(i, tn('worn once', 'worn {n} times', n(i.id))))}</ul></Section>
      {most.length > 0 && <Section title={t('Your regulars')}><ul className="grid grid-cols-3 gap-x-1 gap-y-4">{most.map((i) => tile(i, tn('worn once', 'worn {n} times', n(i.id))))}</ul></Section>}
      <Section title={t('Best value so far')}>{cost.length ? <ul className="divide-y divide-line">{cost.slice(0, 5).map(({ i, c }) => <li key={i.id} className="flex min-h-14 items-center gap-3"><Tile item={i} thumb className="size-12 shrink-0" /><span className="flex-1">{i.name}</span><span className="tabular-nums">{t('{cost} per wear', { cost: money(c, cur) })}</span></li>)}</ul> : <p className="text-muted">{t('Add prices and mark outfits as worn to see cost per wear.')}</p>}</Section>
      {needsBackup(owned.length, lastBackup) && <div className="mt-8"><Note>{t('This history only lives on this device.')} <a className="underline underline-offset-4" href={href('settings')}>{t('Save a backup')}</a></Note></div>}
    </Screen>
  )
}

export function Laundry() {
  const { owned, wears } = useApp(), notify = useToast(), wash = owned.filter((i) => i.laundry === 'wash'), today = iso()
  const worn = [...new Set(wears.filter((w) => w.date <= today).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).flatMap((w) => w.itemIds))].map((id) => owned.find((i) => i.id === id)).filter((i) => !!i && i.laundry === 'clean' && !['Leather'].includes(i.fabric)) as typeof owned
  const row = (i: (typeof owned)[number], label: string, to: 'clean' | 'wash') => <li key={i.id} className="flex min-h-16 items-center gap-3"><Tile item={i} thumb className="size-14 shrink-0" /><span className="flex-1">{i.name}</span><Button aria-label={`${label}: ${i.name}`} onClick={async () => notify(to === 'clean' ? t('Marked as clean') : t('Put in the wash'), await patchItems([i.id], { laundry: to }))}>{label}</Button></li>
  return (
    <Screen title={t('Laundry')} back>
      <p className="text-muted">{t('Pieces in the wash are left out of suggestions until you mark them clean.')}</p>
      <Section title={t('In the wash')} action={wash.length > 0 && <Button kind="primary" onClick={async () => notify(t('Everything is clean'), await patchItems(wash.map((i) => i.id), { laundry: 'clean' }))}>{t('All clean')}</Button>}>{wash.length ? <ul className="divide-y divide-line">{wash.map((i) => row(i, t('Clean'), 'clean'))}</ul> : <p className="text-muted">{t('Nothing in the wash.')}</p>}</Section>
      <Section title={t('Worn lately')}>{worn.length ? <ul className="divide-y divide-line">{worn.map((i) => row(i, t('Wash'), 'wash'))}</ul> : <p className="text-muted">{t('Outfits you mark as worn show up here.')}</p>}</Section>
    </Screen>
  )
}

export function PreferencesScreen() {
  const { profile } = useApp(), p = profile.prefs, [colour, setColour] = useState<'loved' | 'hated' | null>(null)
  const patch = (x: Partial<Profile>) => void db.profiles.update(profile.id, x), set = (x: Partial<Preferences>) => patch({ prefs: { ...p, ...x } })
  const colours = (k: 'loved' | 'hated', title: string) => <div><h3 className="mb-2 font-medium">{title}</h3><div className="flex flex-wrap gap-2">{p[k].map((h) => <button key={h} type="button" className="chip" onClick={() => set({ [k]: p[k].filter((x) => x !== h) })}><Swatch hex={h} />{t(colourName(h))}<X size={16} aria-hidden /><span className="sr-only">{t('Remove')}</span></button>)}<button type="button" className="chip" onClick={() => setColour(k)}>{t('Add colour')}</button></div></div>
  return (
    <Screen title={t('Preferences')} back>
      <p className="text-muted">{t('Changes save as you make them.')}</p>
      <Section title={t('What you wear')}><Checks hideLabel label={t('Clothing categories')} options={GROUPS.map((g) => ({ id: g.id as string, label: t(g.label) }))} value={profile.groups} onChange={(groups) => patch({ groups })} /></Section>
      <Section title={t('Coverage')} hint={t('Always kept. Tana will not suggest less than this.')}>
        <div className="space-y-5">
          <Choice<number> label={t('Sleeves')} value={p.minArms} onChange={(v) => set({ minArms: v as Level })} options={[t('Any'), t('Short or longer'), t('Elbow or longer'), t('Full')].map((label, id) => ({ id, label }))} />
          <Choice<number> label={t('Legs')} value={p.minLegs} onChange={(v) => set({ minLegs: v as Level })} options={[t('Any'), t('Knee or longer'), t('Calf or longer'), t('Full')].map((label, id) => ({ id, label }))} />
          <Toggle label={t('Include a head covering')} checked={p.coverHead} onChange={(coverHead) => set({ coverHead })} />
        </div>
      </Section>
      <Section title={t('Feel')}><div className="space-y-5">
        <Choice label={t('Fit you like')} value={p.fit} onChange={(fit) => set({ fit })} options={[{ id: 'any' as const, label: t('Any') }, ...FITS.map((f) => ({ id: f.id, label: t(f.label) }))]} />
        <Slider label={t('Comfort')} min={1} max={3} value={p.comfort} onChange={(n) => set({ comfort: n as 1 | 2 | 3 })} text={[t('Looks first'), t('Balanced'), t('Comfort first')][p.comfort - 1]!} />
        <Checks label={t('Fabrics to avoid')} options={FABRICS.filter((f) => f !== 'Other').map((f) => ({ id: f, label: t(f) }))} value={p.avoidFabrics} onChange={(avoidFabrics) => set({ avoidFabrics })} />
      </div></Section>
      <Section title={t('Colours')}><div className="space-y-5">{colours('loved', t('Love'))}{colours('hated', t('Rather not'))}</div></Section>
      <Section title={t('Shopping')}><div className="space-y-5">
        <Field label={t('Currency')}><select className="field" value={p.currency} onChange={(e) => set({ currency: e.target.value })}>{Object.keys(CURRENCIES).map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label={t('Usual budget for one piece, in {currency}', { currency: p.currency })} hint={t('Used by the buy check. Leave empty for none.')}><input className="field" type="number" inputMode="decimal" min={0} value={p.budget || ''} onChange={(e) => set({ budget: Math.max(0, Number(e.target.value)) })} /></Field>
      </div></Section>
      <ColourSheet open={!!colour} onClose={() => setColour(null)} onPick={(h) => { const k = colour!; setColour(null); if (!p[k].includes(h)) set({ [k]: [...p[k], h] }) }} />
    </Screen>
  )
}

export function Profiles({ onNew }: { onNew: () => void }) {
  const { profile, profiles } = useApp(), notify = useToast()
  return (
    <Screen title={t('Profiles')} back>
      <p className="text-muted">{t('Each profile has its own wardrobe, preferences and history. They are not password protected.')}</p>
      <ul className="mt-5 divide-y divide-line border-y border-line">{profiles.map((p) => { const on = p.id === profile.id; return <li key={p.id} className="flex min-h-16 items-center gap-2">
        {on ? <label className="flex-1 py-2"><span className="sr-only">{t('Profile name')}</span><input className="field" defaultValue={p.name} maxLength={30} onBlur={(e) => { const name = e.target.value.trim(); if (name) void db.profiles.update(p.id, { name }); else e.target.value = p.name }} /></label> : <span className="flex-1 font-medium">{p.name}</span>}
        {on ? <span className="small px-2 text-muted">{t('In use')}</span> : <Button aria-label={t('Switch to {name}', { name: p.name })} onClick={async () => { await setKV('activeProfile', p.id); notify(t('Switched to {name}', { name: p.name })) }}>{t('Switch')}</Button>}
        <IconButton label={t('Delete {name}', { name: p.name })} onClick={async () => { const undo = await removeProfile(p.id); notify(t('{name} deleted', { name: p.name }), undo) }}><X size={20} /></IconButton></li> })}</ul>
      <Button className="mt-5" kind="primary" onClick={onNew}>{t('Add a profile')}</Button>
    </Screen>
  )
}

const mb = (n: number) => `${num(n / 1048576, n < 10485760 ? 1 : 0)} MB`
export function Settings() {
  const { lastBackup } = useApp(), notify = useToast(), [busy, setBusy] = useState<'out' | 'in' | 'tools' | null>(null), [error, setError] = useState(''), [step, setStep] = useState(0), [info, setInfo] = useState<{ kept?: boolean; used?: number; tools?: boolean }>({})
  const look = async () => {
    const [kept, est, tools] = await Promise.all([navigator.storage?.persisted?.().catch(() => undefined), navigator.storage?.estimate?.().catch(() => undefined), toolsKept().catch(() => false)])
    setInfo({ kept, used: est?.usage, tools })
  }
  useEffect(() => { void look() }, [])
  const out = async () => { setBusy('out'); setError(''); try { const f = await exportBackup(); save(f.blob, f.name); await setKV('lastBackup', Date.now()); notify(t('Backup saved to your downloads')) } catch { setError(t('Could not make the backup. Free some space on this device and try again.')) } finally { setBusy(null) } }
  const read = async (f?: File) => { if (!f) return; setBusy('in'); setError(''); try { const undo = await importBackup(f); notify(t('Backup restored'), undo) } catch (e) { setError(t(e instanceof BackupError ? e.message : 'Could not restore this file. Nothing was changed.')) } finally { setBusy(null) } }
  return (
    <Screen title={t('Backup and restore')} back>
      {error && <Note tone="error">{error}</Note>}
      <Section title={t('Backup')} hint={t('One file with every profile, piece, photo and setting. Keep it somewhere other than this device.')}>
        <p className="mb-3">{lastBackup ? t('Last backup: {date}', { date: dateText(iso(new Date(lastBackup)), { dateStyle: 'medium' }) }) : t('No backup yet.')}</p>
        <div className="flex flex-wrap gap-2"><Button kind="primary" disabled={!!busy} onClick={() => void out()}>{busy === 'out' ? t('Saving') : t('Save a backup')}</Button>
          <label className="chip relative"><input type="file" accept=".zip,application/zip" className="absolute inset-0 w-full opacity-0" disabled={!!busy} onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />{busy === 'in' ? t('Restoring') : t('Restore from a file')}</label></div>
        <p className="small mt-2 text-muted">{t('Restoring replaces what is on this device. You can undo it straight away.')}</p>
      </Section>
      <Section title={t('Photo tools offline')} hint={t('Cut-out, type suggestions and the scan. They download the first time you use them and then work without internet.')}>
        {info.tools ? <p>{t('All downloaded.')}</p> : <Button disabled={!!busy} onClick={async () => { setBusy('tools'); setError(''); try { await keepOffline(undefined, setStep); await look(); notify(t('Photo tools are ready offline')) } catch { setError(t('The download did not finish. Connect to the internet and try again.')) } finally { setBusy(null) } }}>{busy === 'tools' ? t('Downloading {n} of 6', { n: step + 1 }) : t('Download now, about 33 MB')}</Button>}
      </Section>
      <Section title={t('Storage')}>
        <p>{info.used !== undefined && t('Tana uses {size} here.', { size: mb(info.used) })} {info.kept ? t('Your browser has agreed to keep it.') : t('Your browser may clear it if space runs low.')}</p>
        {!info.kept && <Button className="mt-3" onClick={async () => { const ok = await navigator.storage?.persist?.(); await look(); notify(ok ? t('Your wardrobe is protected') : t('Your browser said no. Installing Tana to your home screen usually helps.')) }}>{t('Ask to keep my wardrobe')}</Button>}
      </Section>
      <Section title={t('About')}><p className="text-muted">{t('Tana has no account, no tracking and no server. The sample clothes are public-domain photos from Wikimedia Commons. Colour combinations come from Sanzo Wada’s A Dictionary of Colour Combinations, through the open dataset by Dain M. Blodorn Kim and Matt DesLauriers.')}</p></Section>
    </Screen>
  )
}

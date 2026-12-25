import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { t } from './lib/i18n'
import { href, useRoute } from './lib/router'
import { Button, cx, Note, Screen, ToastHost, useToast } from './ui/kit'
import { NavIcon } from './ui/icons'
import { AppProvider, useApp, useLoad } from './ui/store'
import { markWhole } from './db/db'
import { Today } from './screens/Today'
import { needsBackup } from './lib/backup-due'
import { Onboarding } from './screens/Onboarding'

const Wardrobe = lazy(() => import('./screens/Wardrobe').then((m) => ({ default: m.Wardrobe })))
const QuickAdd = lazy(() => import('./screens/QuickAdd').then((m) => ({ default: m.QuickAdd })))
const Add = lazy(() => import('./screens/Add').then((m) => ({ default: m.Add })))
const ItemPage = lazy(() => import('./screens/ItemPage').then((m) => ({ default: m.ItemPage })))
const OutfitPage = lazy(() => import('./screens/OutfitPage').then((m) => ({ default: m.OutfitPage })))
const Buy = lazy(() => import('./screens/Buy').then((m) => ({ default: m.Buy })))
const Gaps = lazy(() => import('./screens/Gaps').then((m) => ({ default: m.Gaps })))
const PlanScreen = lazy(() => import('./screens/Plan').then((m) => ({ default: m.PlanScreen })))
const Colours = lazy(() => import('./screens/Colours').then((m) => ({ default: m.Colours })))
const Codes = lazy(() => import('./screens/Codes').then((m) => ({ default: m.Codes })))
const ScanScreen = lazy(() => import('./screens/Scan').then((m) => ({ default: m.ScanScreen })))
const more = () => import('./screens/More')
const More = lazy(() => more().then((m) => ({ default: m.More })))
const Stats = lazy(() => more().then((m) => ({ default: m.Stats })))
const Laundry = lazy(() => more().then((m) => ({ default: m.Laundry })))
const PreferencesScreen = lazy(() => more().then((m) => ({ default: m.PreferencesScreen })))
const Profiles = lazy(() => more().then((m) => ({ default: m.Profiles })))
const Settings = lazy(() => more().then((m) => ({ default: m.Settings })))

const NAV = [
  { to: 'today', label: 'Today', icon: 'today', on: ['today', 'outfit'] }, { to: 'wardrobe', label: 'Wardrobe', icon: 'wardrobe', on: ['wardrobe', 'item'] }, { to: 'add', label: 'Add', icon: 'add', on: ['add', 'quick'] },
  { to: 'shop', label: 'Shop', icon: 'shop', on: ['shop', 'buy', 'gaps'] }, { to: 'you', label: 'You', icon: 'you', on: ['you', 'more', 'plan', 'colours', 'codes', 'stats', 'laundry', 'preferences', 'profiles', 'settings', 'scan'] },
] as const
function Nav({ at, due }: { at: string; due: boolean }) {
  return (
    <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:end-auto md:w-48 md:border-e md:border-t-0 md:pt-6">
      <p aria-hidden className="title mb-6 hidden px-6 md:block">Tana</p>
      <ul className="grid grid-cols-5 md:grid-cols-1">{NAV.map(({ to, label, icon, on }) => { const cur = (on as readonly string[]).includes(at); return (
        <li key={to}><a href={href(to)} aria-current={cur ? 'page' : undefined} className={cx('relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-[5px] md:min-h-14 md:flex-row md:justify-start md:gap-4 md:px-6', cur ? 'font-semibold text-ink shadow-[inset_0_2px_var(--accent)] md:shadow-[inset_2px_0_var(--accent)]' : 'text-muted')}><NavIcon name={icon} /><span className={cx('max-w-full text-[min(.75rem,3.6vw)] leading-[.875rem] md:text-[.9375rem]', !cur && 'font-medium')}>{t(label)}</span>
          {to === 'you' && due && <><span aria-hidden className="absolute start-[calc(50%+.65rem)] top-3 size-2 bg-accent md:start-10" /><span className="sr-only">, {t('time for a backup')}</span></>}</a></li>) })}</ul>
    </nav>
  )
}
const Skeleton = () => <div className="mx-auto max-w-2xl p-5" role="status" aria-label={t('Loading')}><div className="skeleton h-9 w-40" /><div className="skeleton mt-6 aspect-[4/5] max-h-[52dvh] w-full" /></div>

function Pages({ onNewProfile }: { onNewProfile: () => void }) {
  const { name, id, query } = useRoute(), { profile, codeId } = useApp()
  switch (name) {
    case 'wardrobe': return <Wardrobe />
    case 'quick': return <QuickAdd />
    case 'add': return <Add />
    case 'outfit': return <OutfitPage ids={(id ?? '').split('+')} />
    case 'item': return <ItemPage id={id ?? ''} />
    case 'shop': case 'buy': { const type = query.get('type'), hex = query.get('hex'); return <Buy key={`${id}${type}${hex}`} id={id} idea={type && hex && /^#[0-9a-f]{6}$/i.test(hex) ? { type, hex, price: Number(query.get('price')) || undefined } : undefined} /> }
    case 'gaps': return <Gaps key={profile.id} />
    case 'plan': return <PlanScreen tab={id} />
    case 'colours': return <Colours start={Number(query.get('id')) || undefined} />
    case 'codes': return <Codes id={id} />
    case 'scan': return <ScanScreen />
    case 'you': case 'more': return <More />
    case 'stats': return <Stats />
    case 'laundry': return <Laundry />
    case 'preferences': return <PreferencesScreen />
    case 'profiles': return <Profiles onNew={onNewProfile} />
    case 'settings': return <Settings />
    default: return <Today key={`${profile.id}${query.get('with') ?? ''}|${codeId}`} withItem={query.get('with') ?? undefined} />
  }
}

class Guard extends Component<{ children: ReactNode; at: string; storage?: boolean }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidUpdate(p: { at: string }) { if (this.state.failed && p.at !== this.props.at) this.setState({ failed: false }) }
  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.storage) return <main><Screen title={t('Tana cannot open its storage')}><Note tone="error">{t('Your browser is blocking storage on this device. Leave private browsing, or allow site data for this page, then reload.')}</Note><Button kind="primary" className="mt-4" onClick={() => location.reload()}>{t('Reload')}</Button></Screen></main>
    return <Screen title={t('This screen stopped')}><Note tone="error">{t('Your wardrobe is safe. Reload to carry on. If it keeps happening, save a backup from You.')}</Note><Button kind="primary" className="mt-4" onClick={() => location.reload()}>{t('Reload')}</Button></Screen>
  }
}

function Shell({ onNewProfile }: { onNewProfile: () => void }) {
  const { name } = useRoute(), app = useApp()
  const due = needsBackup(app.shelf.filter((i) => !i.sample).length, app.lastBackup)
  useEffect(() => { void markWhole(app.items) }, [app.items])
  return (
    <div className="md:ps-48">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('main')?.focus() }} className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:bg-bg focus:p-3">{t('Skip to content')}</a>
      <main id="main" tabIndex={-1} className="outline-none">
        <Guard at={name}><Suspense fallback={<Skeleton />}><Pages onNewProfile={onNewProfile} /></Suspense></Guard>
      </main>
      <Nav at={name} due={due} />
    </div>
  )
}

function Updates() {
  const notify = useToast(), { needRefresh: [ready], updateServiceWorker } = useRegisterSW()
  useEffect(() => { if (ready) notify(t('A new version of Tana is ready.'), () => updateServiceWorker(true), t('Reload')) }, [ready, notify, updateServiceWorker])
  return null
}

export function App() {
  return <Guard at="app" storage><Root /></Guard>
}
function Root() {
  const app = useLoad(), [adding, setAdding] = useState(false)
  return (
    <ToastHost>
      <Updates />
      {app === 'loading' ? <Skeleton /> : app === 'new' ? <Onboarding key="new" /> : <AppProvider value={app}>{adding ? <Onboarding key="add" onCancel={() => setAdding(false)} /> : <Shell onNewProfile={() => setAdding(true)} />}</AppProvider>}
    </ToastHost>
  )
}

import { CalendarDays, Ellipsis, Shirt, ShoppingBag, Sun } from 'lucide-react'
import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { t } from './lib/i18n'
import { href, useRoute } from './lib/router'
import { Button, cx, Note, Screen, ToastHost, useToast } from './ui/kit'
import { AppProvider, useApp, useLoad } from './ui/store'
import { Today } from './screens/Today'
import { needsBackup } from './lib/backup-due'
import { Onboarding } from './screens/Onboarding'

const Wardrobe = lazy(() => import('./screens/Wardrobe').then((m) => ({ default: m.Wardrobe })))
const QuickAdd = lazy(() => import('./screens/QuickAdd').then((m) => ({ default: m.QuickAdd })))
const Add = lazy(() => import('./screens/Add').then((m) => ({ default: m.Add })))
const ItemPage = lazy(() => import('./screens/ItemPage').then((m) => ({ default: m.ItemPage })))
const Shop = lazy(() => import('./screens/Shop').then((m) => ({ default: m.Shop })))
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
  { to: 'today', label: 'Today', icon: Sun, on: ['today'] }, { to: 'wardrobe', label: 'Wardrobe', icon: Shirt, on: ['wardrobe', 'item', 'add', 'quick'] }, { to: 'plan', label: 'Plan', icon: CalendarDays, on: ['plan'] },
  { to: 'shop', label: 'Shop', icon: ShoppingBag, on: ['shop', 'buy', 'gaps'] }, { to: 'more', label: 'More', icon: Ellipsis, on: ['more', 'colours', 'codes', 'stats', 'laundry', 'preferences', 'profiles', 'settings', 'scan'] },
]
function Nav({ at }: { at: string }) {
  return (
    <nav aria-label={t('Main')} className="fixed inset-x-0 bottom-0 z-20 border-t border-fold bg-wall pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:end-auto md:w-52 md:border-t-0 md:border-e md:px-3 md:pt-8">
      <p aria-hidden className="display mb-6 hidden px-3 md:block">Almi</p>
      <ul className="grid grid-cols-5 md:grid-cols-1 md:gap-1">{NAV.map(({ to, label, icon: Icon, on }) => { const cur = on.includes(at); return (
        <li key={to}><a href={href(to)} aria-current={cur ? 'page' : undefined} className={cx('flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 md:min-h-12 md:flex-row md:justify-start md:gap-3 md:rounded-control md:px-3', cur ? 'font-semibold text-indigo md:bg-cloth' : 'text-wash')}><Icon size={24} strokeWidth={cur ? 2.3 : 1.7} aria-hidden /><span className="max-w-full text-[min(.8125rem,3.9vw)] leading-4 md:text-base">{t(label)}</span></a></li>) })}</ul>
    </nav>
  )
}
const Skeleton = () => <div className="mx-auto max-w-2xl p-4 pt-6" role="status" aria-label={t('Loading')}><div className="skeleton h-9 w-40" /><div className="skeleton mt-6 aspect-[4/5] max-h-[52dvh] w-full" /></div>

function Pages({ onNewProfile }: { onNewProfile: () => void }) {
  const { name, id, query } = useRoute(), { profile } = useApp()
  switch (name) {
    case 'wardrobe': return <Wardrobe />
    case 'quick': return <QuickAdd />
    case 'add': return <Add />
    case 'item': return <ItemPage id={id ?? ''} />
    case 'shop': return <Shop />
    case 'buy': return <Buy key={id} id={id} />
    case 'gaps': return <Gaps key={profile.id} />
    case 'plan': return <PlanScreen tab={id} />
    case 'colours': return <Colours start={Number(query.get('id')) || undefined} />
    case 'codes': return <Codes id={id} />
    case 'scan': return <ScanScreen />
    case 'more': return <More />
    case 'stats': return <Stats />
    case 'laundry': return <Laundry />
    case 'preferences': return <PreferencesScreen />
    case 'profiles': return <Profiles onNew={onNewProfile} />
    case 'settings': return <Settings />
    default: return <Today key={`${profile.id}${query.get('with') ?? ''}`} withItem={query.get('with') ?? undefined} />
  }
}

class Guard extends Component<{ children: ReactNode; at: string; storage?: boolean }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidUpdate(p: { at: string }) { if (this.state.failed && p.at !== this.props.at) this.setState({ failed: false }) }
  render() {
    if (!this.state.failed) return this.props.children
    if (this.props.storage) return <main><Screen title={t('Almi cannot open its storage')}><Note tone="error">{t('Your browser is blocking storage on this device. Leave private browsing, or allow site data for this page, then reload.')}</Note><Button kind="primary" className="mt-4" onClick={() => location.reload()}>{t('Reload')}</Button></Screen></main>
    return <Screen title={t('This screen stopped')}><Note tone="error">{t('Your wardrobe is safe. Reload to carry on. If it keeps happening, save a backup from More.')}</Note><Button kind="primary" className="mt-4" onClick={() => location.reload()}>{t('Reload')}</Button></Screen>
  }
}

function Shell({ onNewProfile }: { onNewProfile: () => void }) {
  const { name } = useRoute(), app = useApp()
  const due = name === 'today' && needsBackup(app.owned.filter((i) => !i.sample).length, app.lastBackup)
  return (
    <div className="md:ps-52">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('main')?.focus() }} className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-50 focus:bg-cloth focus:p-3">{t('Skip to content')}</a>
      <main id="main" tabIndex={-1} className="outline-none">
        <Guard at={name}><Suspense fallback={<Skeleton />}><Pages onNewProfile={onNewProfile} /></Suspense></Guard>
        {due && <div className="mx-auto max-w-6xl px-4 pb-28 md:px-8"><Note>{t('Your wardrobe only lives on this device.')} <a className="font-medium underline underline-offset-4" href={href('settings')}>{t('Save a backup')}</a></Note></div>}
      </main>
      <Nav at={name} />
    </div>
  )
}

function Updates() {
  const notify = useToast(), { needRefresh: [ready], updateServiceWorker } = useRegisterSW()
  useEffect(() => { if (ready) notify(t('A new version of Almi is ready.'), () => updateServiceWorker(true), t('Reload')) }, [ready, notify, updateServiceWorker])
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

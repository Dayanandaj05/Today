import { Dialog, Slider as RSlider, Switch as RSwitch } from 'radix-ui'
import { ArrowLeft, X } from 'lucide-react'
import { type ButtonHTMLAttributes, createContext, type ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { colourName } from '../engine/colour'
import { t } from '../lib/i18n'
import { back, go } from '../lib/router'

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(' ')
export { cx }

type Kind = 'primary' | 'plain' | 'quiet' | 'danger'
const KIND: Record<Kind, string> = {
  primary: 'bg-btn text-on-btn px-5', plain: 'border border-line px-4', quiet: 'px-3 underline underline-offset-4', danger: 'border border-line text-error px-4',
}
export function Button({ kind = 'plain', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind }) {
  return <button type="button" {...p} className={cx('inline-flex min-h-[3.25rem] min-w-min max-w-full items-center justify-center gap-2 text-[.9375rem] font-semibold leading-5 transition-opacity duration-[220ms] ease-out active:opacity-70 disabled:opacity-45', KIND[kind], className)} />
}
export function IconButton({ label, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" title={label} aria-label={label} {...p} className={cx('grid size-[48px] shrink-0 place-items-center transition-opacity duration-[220ms] active:opacity-60 disabled:opacity-40', className)}>{children}</button>
}

export function Screen({ title, back: hasBack, action, children, wide }: { title: string; back?: boolean; action?: ReactNode; children: ReactNode; wide?: boolean }) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { document.title = `${title} - Tana` }, [title])
  // Move focus to the new page's heading once, so screen readers announce it. Not when the title changes while typing.
  useEffect(() => { h.current?.focus({ preventScroll: true }) }, [])
  return (
    <div className={cx('mx-auto w-full px-5 pb-28 md:px-10 md:pb-12 md:pt-6', wide ? 'max-w-6xl' : 'max-w-2xl')}>
      <header className="flex min-h-14 flex-wrap items-center gap-x-1 py-1">
        {hasBack && <IconButton label={t('Back')} onClick={back} className="-ms-3.5"><ArrowLeft size={22} strokeWidth={1.7} className="rtl:-scale-x-100" /></IconButton>}
        <h1 ref={h} tabIndex={-1} className="title min-w-[min(70%,5em)] flex-1">{title}</h1>
        {action}
      </header>
      {children}
    </div>
  )
}
export function Section({ title, hint, children, action }: { title: string; hint?: string; children: ReactNode; action?: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3"><h2 id={id} className="section">{title}</h2>{action}</div>
      {hint && <p className="small -mt-2 mb-3 text-muted">{hint}</p>}
      {children}
    </section>
  )
}

export function Sheet({ open, onClose, title, children, hint, keepOpen }: { open: boolean; onClose: () => void; title: string; children: ReactNode; hint?: string; /** Ignore taps outside, for sheets that hold unsaved work */ keepOpen?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fade fixed inset-0 z-40 bg-veil" />
        <Dialog.Content onInteractOutside={(e) => { if (keepOpen || (e.target as Element | null)?.closest?.('.toasts')) e.preventDefault() }} {...(hint ? {} : { 'aria-describedby': undefined })} className="rise fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:inset-0 md:m-auto md:h-fit md:max-h-[84dvh] md:w-full md:max-w-lg">
          <div className="flex items-center gap-2 px-5 pb-1 pt-3">
            <Dialog.Title className="section flex-1">{title}</Dialog.Title>
            <Dialog.Close asChild><IconButton label={t('Close')} className="-me-3"><X /></IconButton></Dialog.Close>
          </div>
          {hint && <Dialog.Description className="small px-5 text-muted">{hint}</Dialog.Description>}
          <div className="overflow-y-auto overscroll-contain px-5 pb-6 pt-3">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export interface Option<T extends string | number> { id: T; label: string; icon?: ReactNode }
/** One choice from a few. Real radio inputs, so arrow keys and screen readers work. */
export function Choice<T extends string | number>({ label, options, value, onChange, hideLabel, scroll }: { label: string; options: readonly Option<T>[]; value: T | undefined; onChange: (v: T) => void; hideLabel?: boolean; scroll?: boolean }) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 font-medium'}>{label}</legend>
      <div className={cx('flex gap-2', scroll ? 'no-bar -mx-5 overflow-x-auto px-5 py-1' : 'flex-wrap')}>
        {options.map((o) => (
          <label key={o.id} className="chip relative">
            <input type="radio" name={name} className="absolute inset-0 opacity-0" checked={value === o.id} onChange={() => onChange(o.id)} />{o.icon}{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
export function Checks<T extends string>({ label, options, value, onChange, hideLabel }: { label: string; options: readonly Option<T>[]; value: readonly T[]; onChange: (v: T[]) => void; hideLabel?: boolean }) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 font-medium'}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.id} className="chip relative">
            <input type="checkbox" className="absolute inset-0 opacity-0" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id))} />{o.icon}{o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-12 items-center gap-4 py-1">
      <label htmlFor={id} className="flex-1"><span className="font-medium">{label}</span>{hint && <span className="small block text-muted">{hint}</span>}</label>
      <RSwitch.Root id={id} checked={checked} onCheckedChange={onChange} className="group relative h-12 w-14 shrink-0">
        <span className="absolute inset-x-0 top-2 h-8 border border-muted group-data-[state=checked]:border-ink group-data-[state=checked]:bg-btn" />
        <RSwitch.Thumb className="absolute start-1 top-3 size-6 bg-muted transition-transform duration-[220ms] data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-btn rtl:data-[state=checked]:-translate-x-6" />
      </RSwitch.Root>
    </div>
  )
}
export function Slider({ label, value, min, max, step = 1, onChange, text }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void; text: string }) {
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-4"><span className="font-medium">{label}</span><span className="text-muted">{text}</span></div>
      <RSlider.Root className="relative flex h-12 touch-none select-none items-center" value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v!)}>
        <RSlider.Track className="relative h-px grow bg-muted"><RSlider.Range className="absolute -top-px h-[3px] bg-accent" /></RSlider.Track>
        <RSlider.Thumb aria-label={label} aria-valuetext={text} className="block h-7 w-3.5 bg-btn" />
      </RSlider.Root>
    </div>
  )
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block font-medium">{label}</span>{children}{hint && <span className="small mt-1 block text-muted">{hint}</span>}</label>
}
export const Swatch = ({ hex, className }: { hex: string; className?: string }) => <span aria-hidden className={cx('inline-block size-5 shrink-0 ring-1 ring-line', className)} style={{ background: hex }} />
export const NamedSwatch = ({ hex, name }: { hex: string; name?: string }) => <span className="inline-flex items-center gap-2"><Swatch hex={hex} />{name ?? t(colourName(hex))}</span>

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return <div className="py-8"><h2 className="section">{title}</h2><p className="mt-2 max-w-md text-muted">{text}</p>{children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}</div>
}
export const Note = ({ children, tone }: { children: ReactNode; tone?: 'error' }) => <div role={tone === 'error' ? 'alert' : undefined} className={cx('small border px-4 py-3', tone === 'error' ? 'border-error text-error' : 'border-line text-muted')}>{children}</div>
export const Busy = ({ label }: { label: string }) => <div role="status" className="flex items-center gap-3 py-3 text-muted"><span aria-hidden className="skeleton size-5" />{label}</div>

// ---- Toasts, with undo instead of "are you sure" ----
interface ToastMsg { id: number; text: string; undo?: () => unknown; action?: string }
type Notify = (text: string, undo?: () => unknown, action?: string) => void
const ToastCtx = createContext<Notify>(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastHost({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null), n = useRef(0)
  const notify = useCallback<Notify>((text, undo, action) => setMsg({ id: ++n.current, text, undo, action }), [])
  const [held, setHeld] = useState(false)
  // Last line of defence: a save that failed must never look like it worked.
  useEffect(() => {
    const f = (e: PromiseRejectionEvent) => { if (/Quota|Abort|Database|Transaction|DataError|UnknownError/i.test(String((e.reason as Error)?.name))) { e.preventDefault(); notify(t('Could not save. This device may be out of storage.')) } }
    addEventListener('unhandledrejection', f)
    return () => removeEventListener('unhandledrejection', f)
  }, [notify])
  useEffect(() => {
    if (!msg || held) return
    const id = setTimeout(() => setMsg(null), msg.undo ? 9000 : 4000)
    return () => clearTimeout(id)
  }, [msg, held])
  return (
    <ToastCtx.Provider value={notify}>
      {children}
      <div role="status" className="toasts pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4">
        {msg && (
          <div key={msg.id} onPointerEnter={(e) => setHeld(e.pointerType === 'mouse')} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)} className="rise pointer-events-auto flex min-h-12 max-w-md items-center gap-2 bg-ink ps-4 pe-1 text-bg">
            <span className="flex-1 py-2.5 pe-3">{msg.text}</span>
            {msg.undo && <button type="button" className="min-h-12 px-3 font-semibold underline underline-offset-4 outline-current" onClick={() => { void msg.undo?.(); setMsg(null); setHeld(false) }}>{msg.action ?? t('Undo')}</button>}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  )
}

/** Underlined tabs. Links, because each tab is its own page. */
export function LinkTabs({ label, tabs, at }: { label: string; tabs: { to: string; label: string }[]; at: string }) {
  return <nav aria-label={label} className="-mx-5 mb-4 flex gap-[22px] overflow-x-auto border-b border-line px-5 no-bar md:mx-0 md:px-0">{tabs.map((x) => <a key={x.to} href={`#/${x.to}`} onClick={(e) => { e.preventDefault(); go(x.to, true) }} aria-current={x.to === at ? 'page' : undefined} className="tab">{x.label}</a>)}</nav>
}

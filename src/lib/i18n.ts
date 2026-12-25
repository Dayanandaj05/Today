import type { Msg } from '../engine/types'

/**
 * English source text is the key. A locale file maps it to a translation:
 *   { "Wear this": "…", "{n} items": { "one": "…", "other": "…" } }
 * Run `npm run i18n` to list every string. Add ?pseudo to the URL to spot text that skips this module.
 */
type Catalogue = Record<string, string | Partial<Record<Intl.LDMLPluralRule, string>>>
const loaders: Record<string, () => Promise<{ default: Catalogue }>> = {}
let catalogue: Catalogue = {}
export let locale = 'en'
const pseudo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('pseudo')

export async function initLocale() {
  const want = navigator.language, base = want.split('-')[0]!
  const load = loaders[want] ?? loaders[base]
  locale = want.startsWith('en') || load ? want : 'en'
  if (load) catalogue = (await load()).default
  document.documentElement.lang = locale
  document.documentElement.dir = /^(ar|he|fa|ur)\b/.test(locale) && load ? 'rtl' : 'ltr'
}
type Params = Record<string, string | number>
const fill = (s: string, p?: Params) => {
  if (pseudo) s = '[' + s.replace(/\{\w+\}|[aeiou]/g, (c) => (c.length > 1 ? c : ({ a: 'áá', e: 'éé', i: 'íí', o: 'óó', u: 'úú' })[c]!)) + ']'
  return p ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? '')) : s
}
export function t(text: string, p?: Params): string {
  const hit = catalogue[text]
  return fill(typeof hit === 'string' ? hit : (hit?.other ?? text), p)
}
export function tn(one: string, other: string, n: number, p?: Params): string {
  const hit = catalogue[other], params = { n: num(n), ...p }
  if (hit && typeof hit === 'object') return fill(hit[new Intl.PluralRules(locale).select(n)] ?? hit.other ?? other, params)
  return fill(n === 1 ? one : other, params)
}
/** Ca, Cb are colour names to translate; ca, cb are the same in lower case, for the middle of a sentence. */
const colours = (p?: Params) => p && Object.fromEntries(Object.entries(p).map(([k, v]) => [k, /^[Cc][ab]$/.test(k) ? (k[0] === 'c' ? t(String(v)).toLocaleLowerCase(locale) : t(String(v))) : v]))
export const tm = (m: Msg) => (m.one && typeof m.params?.n === 'number' ? tn(m.one, m.text, m.params.n, m.params) : t(m.text, colours(m.params)))
export const num = (n: number, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n)
export const money = (n: number, currency: string) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: n < 20 && n % 1 ? 2 : 0 }).format(n)
export const list = (items: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items)
export const dateText = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat(locale, o).format(new Date(`${iso}T12:00:00`))

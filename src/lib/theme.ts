export type Theme = 'system' | 'light' | 'dark'
const dark = matchMedia('(prefers-color-scheme: dark)')
export const getTheme = (): Theme => { try { return (localStorage.getItem('theme') as Theme) || 'system' } catch { return 'system' } }
export function applyTheme() {
  const v = getTheme(), on = v === 'dark' || (v === 'system' && dark.matches)
  document.documentElement.dataset.theme = on ? 'dark' : 'light'
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#171c22' : '#e6e9eb')
}
export function setTheme(v: Theme) { try { localStorage.setItem('theme', v) } catch { /* private mode: lasts until reload */ } applyTheme() }
dark.addEventListener('change', applyTheme)

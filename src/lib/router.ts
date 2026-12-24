import { useSyncExternalStore } from 'react'
/** Hash routes work on any static host and offline. */
const read = () => location.hash.replace(/^#\/?/, '') || 'today'
const listen = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }
let depth = 0
addEventListener('hashchange', () => { scrollTo(0, 0) })
export function useRoute() {
  const [path = '', query = ''] = useSyncExternalStore(listen, read).split('?'), [name = 'today', id] = path.split('/')
  return { name, id: id ? decodeURIComponent(id) : undefined, query: new URLSearchParams(query) }
}
export const href = (path: string) => `#/${path}`
export function go(path: string, replace = false) {
  if (replace) location.replace(href(path)); else { depth++; location.hash = `/${path}` }
}
export function back() { if (depth > 0) { depth--; history.back() } else go('today', true) }

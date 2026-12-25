import { useSyncExternalStore } from 'react'
/** Hash routes work on any static host and offline. */
const read = () => location.hash.replace(/^#\/?/, '') || 'today'
const listen = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }

/** Pages visited in this session, so Back works after plain links too, and returns to the same scroll position. */
const stack = [{ path: read(), y: 0 }]
let replacing = false, stay = false
addEventListener('scroll', () => { const top = stack.at(-1)!; if (top.path === read()) top.y = scrollY }, { passive: true })
addEventListener('hashchange', () => {
  const path = read()
  if (replacing) { stack[stack.length - 1] = { path, y: 0 }; replacing = false; if (!stay) scrollTo(0, 0); stay = false; return }
  if (stack.length > 1 && stack.at(-2)!.path === path) {
    stack.pop()
    const y = stack.at(-1)!.y
    // The list needs a moment to draw before it is tall enough to scroll.
    setTimeout(() => scrollTo(0, y), 60)
  } else { stack.push({ path, y: 0 }); scrollTo(0, 0) }
})
export function useRoute() {
  const [path = '', query = ''] = useSyncExternalStore(listen, read).split('?'), [name = 'today', id] = path.split('/')
  return { name, id: id ? decodeURIComponent(id) : undefined, query: new URLSearchParams(query) }
}
export const href = (path: string) => `#/${path}`
/** `keep` leaves the page where it is, for changes within a page. */
export function go(path: string, replace = false, keep = false) {
  if (read() === path) return
  if (replace) { replacing = true; stay = keep; location.replace(href(path)) } else location.hash = `/${path}`
}
export function back() { if (stack.length > 1) history.back(); else go('today', true) }

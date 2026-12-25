import { keepLayout } from './layout'
/** Where Today was, so that coming back shows the same outfit, swaps included. Forgotten when the app closes. */
export interface Session { key: string; at: number; seed: number; seen: Set<string>; hidden: Set<string>; swaps: Map<string, string[]> }
let session: Session | undefined
export const readSession = (key: string) => (session?.key === key ? session : undefined)
export const writeSession = (s: Session) => { session = s }
export const outfitPath = (ids: string[]) => `outfit/${ids.join('+')}`
export const keyOf = (ids: string[]) => [...ids].sort().join('+')
/** A swap made on the outfit's own page carries over to Today. */
export function carry(from: string[], to: string[]) {
  const a = keyOf(from)
  keepLayout(a, keyOf(to))
  if (!session) return
  const base = [...session.swaps].find(([, ids]) => keyOf(ids) === a)?.[0] ?? a
  session = { ...session, swaps: new Map(session.swaps).set(base, to) }
}
export const hide = (ids: string[], on: boolean) => {
  if (!session) return
  const a = keyOf(ids), base = [...session.swaps].find(([, x]) => keyOf(x) === a)?.[0] ?? a, hidden = new Set(session.hidden)
  // Both names: the one it started from, and itself, in case the same outfit is also further down the list.
  for (const x of [base, a]) if (on) hidden.add(x); else hidden.delete(x)
  session = { ...session, hidden }
}

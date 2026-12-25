/** Moves one garment from where it is to its place on the next page. Browsers without view transitions just change page. */
export function morph(img: Element | null | undefined, change: () => void) {
  const el = img instanceof HTMLElement ? img : null
  if (!el || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { change(); return }
  el.style.viewTransitionName = 'garment'
  const t = document.startViewTransition(async () => {
    el.style.viewTransitionName = ''
    change()
    // Wait briefly for the next page to draw its picture.
    for (let n = 0; n < 24; n++) { await new Promise((r) => setTimeout(r, 16)); const x = document.querySelector<HTMLImageElement>('img[data-morph]'); if (x) { await x.decode?.().catch(() => {}); break } }
  })
  t.finished.catch(() => {}).finally(() => { el.style.viewTransitionName = '' })
}

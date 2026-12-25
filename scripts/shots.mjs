// Screenshots every screen at 360x800 and 1440x900, runs axe on each, and reports console errors and sideways overflow.
// Usage: node scripts/shots.mjs [--dark] [--full] [route ...]     Needs a build in dist/.
import { mkdirSync, readFileSync } from 'node:fs'
import { preview } from 'vite'
import { launch } from './browser.mjs'
const args = process.argv.slice(2), dark = args.includes('--dark'), full = args.includes('--full'), big = args.includes('--big'), only = args.filter((a) => !a.startsWith('--'))
const routes = only.length ? only : ['today', 'wardrobe', 'outfit', 'item', 'quick', 'add', 'shop', 'buy', 'gaps', 'plan', 'plan/history', 'plan/trip', 'colours', 'codes', 'codes/casual', 'scan', 'you', 'stats', 'laundry', 'preferences', 'profiles', 'settings']
const server = await preview({ preview: { port: 0 }, logLevel: 'error' }), url = server.resolvedUrls.local[0]
const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8'), b = await launch()
mkdirSync('.shots', { recursive: true })
let bad = 0
const check = async (p, name) => {
  const r = await p.evaluate(async () => { const x = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }); return { v: x.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`), wide: document.documentElement.scrollWidth - innerWidth } })
  if (r.v.length) { bad++; console.log('AXE', name, r.v.join('\n    ')) }
  if (r.wide > 0) { bad++; console.log('OVERFLOW', name, r.wide) }
}
await Promise.all([['phone', 360, 800], ['desk', 1440, 900]].map(async ([size, width, height]) => {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: size === 'phone' ? 2 : 1, hasTouch: size === 'phone', bypassCSP: true, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block', locale: 'en-IN' })
  await c.addInitScript(axe)
  if (big) await c.addInitScript(() => addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '200%' }))
  const p = await c.newPage(), tag = `${size}${dark ? '-dark' : ''}${big ? '-big' : ''}`
  p.on('pageerror', (e) => { bad++; console.log('ERROR', size, e.message.slice(0, 300)) })
  p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('CONSOLE', size, m.text().slice(0, 300)) } })
  await p.goto(url)
  await p.getByRole('button', { name: 'Try sample clothes' }).waitFor()
  await p.waitForTimeout(500)
  const snap = async (name) => { await p.waitForTimeout(350); await p.screenshot({ path: `.shots/${tag}-${name.replace(/\W/g, '-')}.png`, fullPage: full }); await check(p, `${size} ${name}`) }
  if (!only.length) {
    await snap('welcome')
    await p.getByRole('button', { name: 'Set up my wardrobe' }).click(); await snap('setup-1')
    await p.getByRole('button', { name: 'Show everything' }).click(); await snap('setup-2')
    await p.getByRole('button', { name: 'Back' }).click(); await p.getByRole('button', { name: 'Back' }).click()
  }
  await p.getByRole('button', { name: 'Try sample clothes' }).click()
  await p.getByRole('button', { name: 'Wear this' }).waitFor()
  for (const r of routes) {
    if (r === 'item') { await p.goto(`${url}#/wardrobe`); await p.locator('main li a').first().click() }
    else if (r === 'outfit') { await p.goto(`${url}#/today`); await p.getByText('See outfit details').click({ force: true }); await p.getByRole('heading', { name: 'Outfit', exact: true }).waitFor() }
    else await p.goto(`${url}#/${r}`)
    if (r === 'gaps') await p.getByText('you would have').first().waitFor({ timeout: 15000 }).catch(() => {})
    await snap(r)
  }
}))
await b.close(); await server.close()
console.log(bad ? `${bad} problems` : 'no problems')
process.exit(bad ? 1 : 0)

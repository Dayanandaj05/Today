// End-to-end checks on the production build, in parallel browser contexts. Needs dist/ built with BASE_PATH unset.
// Usage: node scripts/e2e.mjs [flow ...]
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'
import { launch } from './browser.mjs'
const server = await preview({ preview: { port: 0 }, logLevel: 'error' }), url = server.resolvedUrls.local[0], b = await launch()
mkdirSync('.shots', { recursive: true })
const outside = [], errors = []
async function open({ sample = false, phone = true, ...o } = {}) {
  const c = await b.newContext({ viewport: phone ? { width: 360, height: 800 } : { width: 1440, height: 900 }, hasTouch: phone, locale: 'en-IN', acceptDownloads: true, ...o })
  c.on('request', (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) outside.push(r.url()) })
  // Desktop Chrome can open a system share sheet that no test can close, so exercise the download path.
  await c.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const p = await c.newPage()
  p.setDefaultTimeout(12000)
  p.on('requestfailed', (r) => { if (!/DISCONNECTED|ABORTED/.test(r.failure()?.errorText)) console.log('  request failed', r.url().slice(0, 120), r.failure()?.errorText) })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => { if (m.type() === 'error' && !/INFO: Created TensorFlow|ERR_INTERNET_DISCONNECTED/.test(m.text())) errors.push(m.text()) })
  await p.goto(url)
  if (sample) { await p.getByRole('button', { name: 'Explore a sample wardrobe' }).click(); await p.getByRole('button', { name: 'Wear this' }).waitFor() }
  return { c, p, btn: (name, exact) => p.getByRole('button', { name, exact }), go: (r) => p.goto(`${url}#/${r}`), toast: (t) => p.getByRole('status').filter({ hasText: t }).first().waitFor() }
}
/** A pretend phone photo: a drawn garment on a textured floor. */
const photo = (p, hex, kind = 'tee') => p.evaluate(async ([hex, kind]) => {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1200
  const g = c.getContext('2d'); g.fillStyle = '#b9a58a'; g.fillRect(0, 0, 900, 1200)
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,60,30,${(i % 5) / 40})`; g.fillRect(0, i * 30, 900, 14) }
  g.fillStyle = hex; g.beginPath()
  const pts = kind === 'tee' ? [[330, 250], [570, 250], [760, 400], [690, 520], [600, 470], [600, 950], [300, 950], [300, 470], [210, 520], [140, 400]] : [[330, 200], [570, 200], [640, 1050], [500, 1050], [450, 500], [400, 1050], [260, 1050]]
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill()
  return c.toDataURL('image/jpeg', 0.9).split(',')[1]
}, [hex, kind])
const file = (name, data) => ({ name, mimeType: 'image/jpeg', buffer: Buffer.from(data, 'base64') })

const flows = {
  async 'new user: five pieces to an outfit'() {
    const { p, btn, toast } = await open(), t0 = Date.now()
    await btn('Set up my wardrobe').click()
    for (const g of ['Everyday tops and bottoms', 'Shirts and tailoring', 'Shoes and sandals']) await p.getByRole('checkbox', { name: g }).check({ force: true })
    await btn('Continue').click(); await btn('Add my first pieces').click()
    for (const [type, colour] of [['T-shirt', 'White'], ['Button-up shirt', 'Sky blue'], ['Jeans', 'Denim blue'], ['Chinos', 'Beige'], ['Trainers', 'White']]) {
      await btn(type, true).click(); await p.getByRole('dialog').getByRole('button', { name: colour, exact: true }).click(); await toast('added')
    }
    await btn('See my outfits').click(); await btn('Wear this').waitFor()
    assert.ok(Date.now() - t0 < 60000)
    assert.ok(await btn('Wear this').evaluate((e) => e.getBoundingClientRect().bottom < innerHeight - 64), 'Wear this should be visible without scrolling at 360x800')
    const total = await p.getByText(/1 of \d+/).count(); assert.ok(total)
  },
  async 'today: wear, lock, shuffle, like, reject, undo'() {
    const { p, btn, toast } = await open({ sample: true }), names = () => p.locator('section[aria-label="Outfit suggestions"] [role=img]').getAttribute('aria-label')
    const first = await names()
    await btn('Next outfit').click(); await p.waitForTimeout(300); assert.notEqual(await names(), first)
    await btn('Previous outfit').click(); await p.waitForTimeout(300); assert.equal(await names(), first)
    const box = await p.locator('section[aria-label="Outfit suggestions"]').boundingBox()
    await p.mouse.move(box.x + 250, box.y + 150); await p.mouse.down(); await p.mouse.move(box.x + 60, box.y + 150, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400)
    assert.notEqual(await names(), first, 'swipe should move on')
    await btn('Previous outfit').click(); await p.waitForTimeout(300)
    await btn('Wear this').click(); await toast('Marked as worn today'); await btn('Wearing this').waitFor(); assert.equal(await names(), first, 'outfit stays put after wearing')
    await btn('Undo').click(); await btn('Wear this').waitFor()
    const lock = p.getByRole('button', { name: /^Lock / }).first(), locked = (await lock.getAttribute('aria-label')).slice(5)
    await lock.click(); await btn('Shuffle').click(); await p.waitForTimeout(400); assert.ok((await names()).includes(locked), 'locked piece stays')
    await p.getByRole('button', { name: `Unlock ${locked}` }).click(); await p.waitForTimeout(300)
    await btn('Like this outfit').click(); await toast('Liked')
    const before = await names(); await btn('Not for me').click(); await p.waitForTimeout(400); assert.notEqual(await names(), before); await btn('Undo').click(); await p.waitForTimeout(400); assert.equal(await names(), before)
    const [d] = await Promise.all([p.waitForEvent('download'), btn('Share as an image').click()]); await d.saveAs('.shots/shared.png'); assert.ok(readFileSync('.shots/shared.png').length > 20000)
    await btn(/^Dress code/).click(); await btn('Wedding or festive').click(); await p.waitForTimeout(300); assert.match(await names(), /saree|kurta/i)
  },
  async 'photos: cut out, ask, fix, save, buy check, all offline'() {
    const { c, p, btn, go, toast } = await open({ sample: true })
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await btn('Wear this').waitFor()
    await go('settings'); await btn(/Download now/).click(); await p.getByText('All downloaded.').waitFor({ timeout: 20000 })
    await c.setOffline(true)
    const tee = await photo(p, '#1d6f5c')
    await go('add'); await p.getByTestId('files').setInputFiles([file('a.jpg', tee), file('b.jpg', await photo(p, '#7a1f3a', 'trousers')), { name: 'c.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') }])
    await p.getByText('This file is not a photo').waitFor({ timeout: 20000 }); await p.locator('main li .skeleton').first().waitFor({ state: 'detached', timeout: 20000 })
    await p.getByRole('button', { name: /Tell Almi|Edit/ }).first().click()
    await btn(/Fix cut-out|Cut out garment/).click()
    if (await p.locator('.toasts > div').count()) { await p.locator('.toasts > div').click(); assert.equal(await p.getByRole('dialog').count(), 1, 'a message must not close the sheet') }
    const canvas = p.getByRole('application'); await canvas.focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await btn('Use cut-out').waitFor()
    await p.getByText('Finding the edges').waitFor({ state: 'detached', timeout: 30000 }); await p.screenshot({ path: '.shots/phone-cutout.png' })
    await p.getByRole('radio', { name: 'Brush' }).check({ force: true }); await p.getByRole('radio', { name: 'Remove' }).check({ force: true }); await canvas.focus(); await p.keyboard.press('Enter'); await btn('Undo').click()
    await btn('Use cut-out').click()
    await p.getByRole('button', { name: /Something else|Choose type|Change type/ }).first().click(); await p.getByRole('dialog').getByRole('button', { name: 'T-shirt', exact: true }).click()
    await p.screenshot({ path: '.shots/phone-draft.png' })
    assert.match(await p.getByLabel('Name', { exact: true }).inputValue(), /green|teal/i)
    await btn('Add to wardrobe').click(); await toast('added')
    await go('buy'); await p.getByTestId('files').setInputFiles(file('a.jpg', tee)); await p.getByLabel(/^Price in/).first().fill('900', { timeout: 20000 })
    if (await btn(/Choose what it is first/).count()) { await p.getByRole('button', { name: /Something else|Choose type/ }).click(); await p.getByRole('dialog').getByRole('button', { name: 'T-shirt', exact: true }).click() }
    await btn('Check it').click(); await p.getByText('match with your wardrobe').waitFor(); await p.getByText('You already own something close').waitFor(); await p.screenshot({ path: '.shots/phone-buy-result.png', fullPage: true })
    await btn('Save for later').click(); await p.getByText('Thinking about').waitFor()
    await p.reload(); await p.getByText('Thinking about').waitFor()
  },
  async 'details: typing keeps focus, back returns to the same place, blocked storage'() {
    const { c, p, btn, go } = await open({ sample: true })
    await go('add'); await btn('Describe a piece').click(); await p.getByRole('dialog').getByRole('button', { name: 'Saree', exact: true }).click()
    const name = p.getByLabel('Name', { exact: true }); await name.click(); await name.press('End'); await p.keyboard.type(' from Amma'); assert.match(await name.inputValue(), /from Amma$/)
    await btn('Add to wardrobe').click(); await p.getByRole('link', { name: /from Amma/ }).waitFor()
    await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(150); const y = await p.evaluate(() => scrollY)
    await p.locator('main li a').nth(9).click(); await btn('Save changes').waitFor(); await btn('Back').click(); await p.getByRole('heading', { name: 'Wardrobe', exact: true }).waitFor(); await p.waitForTimeout(250)
    assert.ok(Math.abs((await p.evaluate(() => scrollY)) - y) < 5, 'scroll position is restored')
    const q = await c.newPage(); await q.addInitScript(() => { Object.defineProperty(IDBFactory.prototype, 'open', { value: () => { throw new DOMException('blocked', 'SecurityError') } }) }); q.setDefaultTimeout(8000); await q.goto(url); await q.getByText('Almi cannot open its storage').waitFor()
  },
  async 'plan: week, wear history, trip'() {
    const { p, btn, go, toast } = await open({ sample: true })
    await go('plan'); await btn('Plan my week').click(); await toast('7 days planned'); await p.waitForTimeout(300); await p.screenshot({ path: '.shots/phone-week.png' })
    const tops = await p.evaluate(async () => { const r = indexedDB.open('almi'); await new Promise((ok) => { r.onsuccess = ok }); const all = (s) => new Promise((ok) => { const q = r.result.transaction(s).objectStore(s).getAll(); q.onsuccess = () => ok(q.result) }); const items = new Map((await all('items')).map((i) => [i.id, i.typeId])); return (await all('plans')).flatMap((x) => x.itemIds.filter((i) => ['tshirt', 'shirt', 'long-tee', 'short-kurta', 'kurta', 'dress', 'saree'].includes(items.get(i)))) })
    assert.equal(new Set(tops).size, tops.length, 'no top, dress or saree repeats'); assert.equal(tops.length, 7)
    await btn('Change outfit').first().click(); await toast('changed'); await btn('Undo').click()
    await btn('Wear this').click(); await toast('Marked as worn today')
    await go('plan/history'); await p.getByText('Worn', { exact: true }).waitFor()
    await go('plan/trip'); await btn('Make a list for 4 days').click(); await p.getByText(/^Pack \d+ pieces$/).waitFor(); await p.getByRole('checkbox').nth(1).check(); await p.screenshot({ path: '.shots/phone-packing.png', fullPage: true })
    await go('stats'); await p.getByText('1 outfit worn so far.').waitFor(); await go('laundry'); await p.getByRole('button', { name: /^Wash: / }).first().click(); await btn('All clean').waitFor()
  },
  async 'data: backup, restore, damaged file, profiles'() {
    const { p, btn, go, toast } = await open({ sample: true, phone: false })
    await go('settings'); const [d] = await Promise.all([p.waitForEvent('download'), btn('Save a backup').click()]); await d.saveAs('.shots/backup.zip')
    await go('wardrobe'); await btn('Remove samples').click(); await p.getByText('Nothing here yet').waitFor()
    await go('settings'); const input = p.locator('input[type=file]')
    await input.setInputFiles({ name: 'x.zip', mimeType: 'application/zip', buffer: Buffer.from('junk') }); await p.getByRole('alert').filter({ hasText: 'not an Almi backup' }).waitFor()
    await input.setInputFiles('.shots/backup.zip'); await toast('Backup restored'); await go('wardrobe'); assert.equal(await p.locator('main li a').count(), 21)
    await go('profiles'); await btn('Add a profile').click(); await p.getByRole('checkbox', { name: 'Modest wear' }).check({ force: true }); await btn('Continue').click(); await p.getByLabel('Name for this wardrobe').fill('Second'); await btn('Add my first pieces').click()
    await p.getByRole('heading', { name: 'Modest wear' }).waitFor(); await go('wardrobe'); await p.getByText('Nothing here yet').waitFor()
    await go('profiles'); await btn('Switch to Me').click(); await toast('Switched'); await btn('Delete Second').click(); await toast('Second deleted'); await btn('Undo').click(); await btn('Switch to Second').waitFor()
  },
  async 'offline: every route survives a reload'() {
    const { c, p, btn } = await open({ sample: true })
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await btn('Wear this').waitFor(); await c.setOffline(true)
    for (const r of ['today', 'wardrobe', 'quick', 'add', 'shop', 'buy', 'gaps', 'plan', 'plan/trip', 'colours', 'codes', 'scan', 'more', 'stats', 'settings']) { await p.goto(`${url}#/${r}`); await p.reload(); await p.locator('main h1').waitFor({ timeout: 8000 }); assert.equal(await p.getByText('This screen stopped').count(), 0, r) }
    await p.goto(`${url}#/gaps`); await p.getByText('Before').waitFor()
  },
  async 'scale: 300 items scroll smoothly'() {
    const { c, p, btn, go } = await open({ sample: true })
    await p.evaluate(async () => { const r = indexedDB.open('almi'); await new Promise((ok) => { r.onsuccess = ok }); const tx = r.result.transaction('items', 'readwrite'), s = tx.objectStore('items'), q = s.getAll(); q.onsuccess = () => { for (let n = 0; n < 279; n++) s.put({ ...q.result[n % 21], id: `x${n}`, name: `Piece ${n}`, createdAt: n }) }; await new Promise((ok) => { tx.oncomplete = ok }) })
    await p.reload(); await btn('Wear this').waitFor()
    const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await go('wardrobe'); await p.locator('main li a').nth(299).waitFor({ state: 'attached' })
    const frames = await p.evaluate(() => new Promise((ok) => { const f = []; let last = performance.now(); const end = last + 2500; const tick = (n) => { f.push(n - last); last = n; scrollBy(0, 40); if (n < end) requestAnimationFrame(tick); else ok(f.slice(3)) }; requestAnimationFrame(tick) }))
    frames.sort((a, b) => a - b); const p95 = frames[Math.floor(frames.length * 0.95)]; console.log(`  scroll with 300 items, 4x slower CPU: median ${frames[frames.length >> 1].toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`); assert.ok(p95 < 34)
  },
}
const pick = process.argv.slice(2), run = Object.entries(flows).filter(([n]) => !pick.length || pick.some((x) => n.startsWith(x)))
let failed = 0
// The scroll measurement runs alone so the other flows cannot distort it.
const one = async ([name, f]) => { const t = Date.now(); try { await f(); console.log(`ok    ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`) } catch (e) { failed++; await Promise.all(b.contexts().flatMap((c) => c.pages()).map((p, i) => p.screenshot({ path: `.shots/fail-${i}.png` }).catch(() => {}))); console.log(`FAIL  ${name}\n      ${String(e.message ?? e).split('\n').slice(0, 9).join('\n      ')}`) } }
await Promise.all(run.filter(([n]) => !n.startsWith('scale')).map(one))
for (const r of run.filter(([n]) => n.startsWith('scale'))) await one(r)
if (outside.length) { failed++; console.log('Outside requests:', [...new Set(outside)]) } else console.log('ok    no request left this origin')
if (errors.length) { failed++; console.log('Page errors:', [...new Set(errors)].slice(0, 6)) }
await b.close(); await server.close()
writeFileSync('.shots/e2e.txt', String(failed))
process.exit(failed ? 1 : 0)

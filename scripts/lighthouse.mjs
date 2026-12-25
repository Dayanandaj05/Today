// Lighthouse on key screens with a sample wardrobe. Fails if accessibility drops below 95.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import lighthouse from 'lighthouse'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { chromePath } from './browser.mjs'
const server = await preview({ preview: { port: 0 }, logLevel: 'error' }), url = server.resolvedUrls.local[0], port = 9333
const c = await chromium.launchPersistentContext(mkdtempSync(`${tmpdir()}/tana-`), { executablePath: chromePath(), headless: true, args: [`--remote-debugging-port=${port}`] })
const run = async (path, only = ['accessibility', 'performance', 'best-practices']) => { const { lhr } = await lighthouse(url + path, { port, disableStorageReset: true, onlyCategories: only, logLevel: 'error' }); const s = Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)])); console.log((path || 'welcome').padEnd(14), JSON.stringify(s), only.includes('performance') ? `LCP ${lhr.audits['largest-contentful-paint'].displayValue}, TBT ${lhr.audits['total-blocking-time'].displayValue}` : '', Object.values(lhr.audits).filter((a) => a.score !== null && a.score < 1 && lhr.categories.accessibility.auditRefs.some((r) => r.id === a.id)).map((a) => a.id).join()); return s.accessibility }
const scores = [await run('')]
const p = await c.newPage(); await p.goto(url); await p.getByRole('button', { name: 'Try sample clothes' }).click(); await p.getByRole('button', { name: 'Wear this' }).waitFor(); await p.close()
scores.push(await run('#/today')); for (const r of ['#/wardrobe', '#/gaps', '#/plan', '#/add', '#/you']) scores.push(await run(r, ['accessibility']))
await c.close(); await server.close()
process.exit(Math.min(...scores) >= 95 ? 0 : 1)

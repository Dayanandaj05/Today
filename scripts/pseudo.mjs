// Finds visible text that skips translation. Every translated string is wrapped in [brackets] by ?pseudo.
import { preview } from 'vite'
import { launch } from './browser.mjs'
const s = await preview({ preview: { port: 0 }, logLevel: 'error' }), url = s.resolvedUrls.local[0], b = await launch(), p = await (await b.newContext({ serviceWorkers: 'block' })).newPage(), seen = new Set()
await p.goto(`${url}?pseudo`); await p.getByRole('button').nth(1).click(); await p.locator('main section').first().waitFor()
for (const r of ['today', 'wardrobe', 'quick', 'add', 'shop', 'buy', 'gaps', 'plan', 'plan/history', 'plan/trip', 'codes', 'codes/casual', 'scan', 'you', 'stats', 'laundry', 'preferences', 'profiles', 'settings']) {
  await p.goto(`${url}?pseudo#/${r}`); await p.waitForTimeout(500)
  for (const x of await p.evaluate(() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const v = w.currentNode.data.trim(), e = w.currentNode.parentElement; if (/[A-Za-z]{3}/.test(v) && !/[[\]]/.test(v) && !e.closest('script,style,time')) out.push(v) } for (const e of document.querySelectorAll('[aria-label],[placeholder],[title]')) for (const a of ['aria-label', 'placeholder', 'title']) { const v = e.getAttribute(a); if (v && /[A-Za-z]{3}/.test(v) && !v.includes('[')) out.push(`${a}: ${v}`) } return out })) seen.add(`${r}: ${x}`)
}
console.log([...seen].join('\n') || 'all text is translatable'); await b.close(); await s.close()

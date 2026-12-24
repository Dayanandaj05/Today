// Puts several screenshots side by side for review: node scripts/montage.mjs out.png a.png b.png ...
import { readFileSync } from 'node:fs'
import { launch } from './browser.mjs'
const [out, ...files] = process.argv.slice(2), b = await launch(), p = await b.newPage({ viewport: { width: 1800, height: 500 } })
await p.setContent(`<body style="margin:0;background:#777;display:flex;flex-wrap:wrap;align-items:flex-start;gap:12px;padding:12px">${files.map((f) => `<img style="width:${f.includes('desk') ? 880 : 340}px" src="data:image/png;base64,${readFileSync('.shots/' + f + '.png').toString('base64')}">`).join('')}`)
await p.screenshot({ path: '.shots/' + out, fullPage: true }); await b.close()

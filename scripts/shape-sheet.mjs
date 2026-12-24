// Dev aid: renders every drawn garment to .shots/shapes.png so the drawings can be judged together.
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'
import { launch } from './browser.mjs'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', configFile: false })
const { SHAPES, garmentSvg } = await vite.ssrLoadModule('/src/ui/garments.ts')
const hexes = ['#7a1f3a', '#17757a', '#fafafa', '#1b2545', '#c9981f', '#a1b08f'], pats = ['plain', 'plain', 'stripe', 'plain', 'floral', 'check', 'dots', 'zari', 'embroidery', 'print']
const cells = Object.keys(SHAPES).map((s, i) => `<div>${garmentSvg(s, [{ hex: hexes[i % 6], share: 1 }], pats[i % 10]).replace(/id="(p|g)"/g, `id="$1${i}"`).replace(/#(p|g)\)/g, `#$1${i})`)}<p>${s}</p></div>`)
mkdirSync('.shots', { recursive: true })
const b = await launch(), p = await b.newPage({ viewport: { width: 1500, height: 1150 } })
await p.setContent(`<style>body{background:#E6E9EB;display:grid;grid-template-columns:repeat(10,1fr);gap:12px;font:12px sans-serif}svg{width:100%;height:180px}p{margin:0;text-align:center}</style>${cells.join('')}`)
await p.screenshot({ path: '.shots/shapes.png' })
await b.close(); await vite.close()

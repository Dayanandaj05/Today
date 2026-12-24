// Renders the PNG app icons from icon.svg.
import { readFileSync, writeFileSync } from 'node:fs'
import { launch } from './browser.mjs'
const svg = readFileSync('public/icon.svg', 'utf8'), b = await launch(), p = await b.newPage()
for (const [name, size, mask] of [['icon-192', 192], ['icon-512', 512], ['icon-mask-512', 512, true]]) {
  await p.setViewportSize({ width: size, height: size })
  const art = mask ? svg.replace('rx="96" ', '').replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640"').replace('width="512" height="512"', 'x="-64" y="-64" width="640" height="640"') : svg
  await p.setContent(`<style>*{margin:0}svg{width:100vw;height:100vh;display:block}</style>${art}`)
  writeFileSync(`public/${name}.png`, await p.screenshot({ omitBackground: true }))
}
await b.close()

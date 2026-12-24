// Runs the real models on a folder of photos (saree.jpg, shoes.jpg, pose.jpg, face.jpg) and records outside requests.
// Usage: node scripts/vision-check.mjs <folder>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { launch } from './browser.mjs'
const dir = process.argv[2]
const vite = await createServer({ server: { port: 5188 }, logLevel: 'error' })
await vite.listen()
const b = await launch(), p = await b.newPage(), outside = []
p.context().on('request', (r) => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) outside.push(r.url()) })
p.on('console', (m) => { if (m.type() === 'error' || /Blocked/.test(m.text())) console.log('console:', m.text().slice(0, 200)) })
await p.goto('http://localhost:5188/')
mkdirSync('.shots', { recursive: true })
for (const name of ['shoes.jpg', 'saree.jpg', 'pose.jpg', 'face.jpg']) {
  const data = readFileSync(`${dir}/${name}`).toString('base64')
  const r = await p.evaluate(async ([name, data]) => {
    const v = await import('/src/vision/client.ts'), im = await import('/src/lib/images.ts')
    const photo = await im.loadPhoto(await (await fetch(`data:image/jpeg;base64,${data}`)).blob())
    const time = async (f) => { const t = performance.now(); try { return [await f(), Math.round(performance.now() - t)] } catch (e) { return [String(e), Math.round(performance.now() - t)] } }
    if (name === 'pose.jpg') return { pose: await time(() => v.readProportions(photo)) }
    if (name === 'face.jpg') return { face: await time(() => v.readUndertone(photo)) }
    const [cut, ms] = await time(() => v.segmentAt(photo, 0.5, 0.5))
    if (typeof cut === 'string') return { cut, ms }
    const [, again] = await time(() => v.segmentAt(photo, 0.5, 0.5))
    const c = v.cutOut(photo, cut.mask)
    return { ms, again, confident: cut.confident, colours: im.coloursOf(c), types: await time(() => v.suggestTypes(c)), png: c.toDataURL('image/png') }
  }, [name, data])
  if (r.png) { writeFileSync(`.shots/cut-${name}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png }
  console.log(name, JSON.stringify(r))
}
console.log('outside requests:', outside.length, outside.slice(0, 3))
await b.close(); await vite.close()

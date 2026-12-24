import type { Outfit } from '../engine/types'
import type { TypeMap } from '../engine/outfit'
import { canvas, ctx2d, save, toBlob } from '../lib/images'
import { iso } from '../lib/dates'
import { layoutOutfit } from './layout'
import { itemUrl } from './picture'
import { stripOf } from './Plate'

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src })
const mix = (hex: string, p: number) => { const n = parseInt(hex.slice(1), 16), w = [230, 233, 235]; return `rgb(${[16, 8, 0].map((s, i) => Math.round(((n >> s) & 255) * p + w[i]! * (1 - p))).join()})` }

/** Draws the same collage as the screen: 1080 x 1350, no names, dates or other personal details. */
export async function outfitImage(outfit: Outfit, types: TypeMap): Promise<Blob> {
  const W = 1080, H = 1350, band = 118, pad = 60, c = canvas(W, H), g = ctx2d(c), strip = stripOf(outfit)
  g.fillStyle = mix(strip[0]?.hex ?? '#85888b', 0.16); g.fillRect(0, 0, W, H)
  strip.forEach((s, i) => { g.fillStyle = s.hex; g.fillRect(W - band, (H / strip.length) * i, band, H / strip.length + 1) })
  const iw = W - band - pad * 2, ih = H - pad * 2
  for (const b of layoutOutfit(outfit.items).sort((a, b) => a.z - b.z)) {
    const img = await load(await itemUrl(b.item, types)), bw = (b.w / 100) * iw, bh = (b.h / 100) * ih, k = Math.min(bw / img.width, bh / img.height), w = img.width * k, h = img.height * k
    g.shadowColor = '#00000033'; g.shadowBlur = 8; g.shadowOffsetY = 3
    g.drawImage(img, pad + (b.x / 100) * iw + (bw - w) / 2, pad + (b.y / 100) * ih + (bh - h) / 2, w, h)
  }
  return toBlob(c, 'image/png')
}
export async function shareOutfit(outfit: Outfit, types: TypeMap): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await outfitImage(outfit, types), file = new File([blob], `outfit-${iso()}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled' }
  }
  save(blob, file.name)
  return 'saved'
}

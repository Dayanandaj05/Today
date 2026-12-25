import type { Outfit } from '../engine/types'
import { colourName, main } from '../engine/colour'
import { iso } from '../lib/dates'
import { canvas, ctx2d, save, toBlob } from '../lib/images'
import { t } from '../lib/i18n'
import { stageOf } from './layout'
import { pictureUrl } from './picture'

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src })

/** Draws the same blocks and garments as the screen: 1080 x 1512, no names, dates or other personal details. */
export async function outfitImage(outfit: Outfit): Promise<Blob> {
  const W = 1080, H = 1512, c = canvas(W, H), g = ctx2d(c), s = stageOf(outfit), linen = '#e6dfd2'
  s.blocks.forEach((b, i) => { g.fillStyle = s.paint[i]!.startsWith('#') ? s.paint[i]! : linen; g.fillRect((b.x / 100) * W, (b.y / 100) * H, (b.w / 100) * W + 1, (b.h / 100) * H + 1) })
  const order = [...s.boxes].sort((a, b) => Number(!!b.item.whole) - Number(!!a.item.whole) || a.z - b.z)
  for (const b of order) {
    const url = b.item.imageId ? await pictureUrl(b.item.imageId) : null, r = b.item.whole && b.home !== undefined ? s.blocks[b.home]! : b
    const x = (r.x / 100) * W, y = (r.y / 100) * H, w = (r.w / 100) * W, h = (r.h / 100) * H
    g.save()
    if (!url) {
      const cw = Math.min(w, h * 0.75), ch = cw / 0.75, left = x + (w - cw) / 2, top = y + (h - ch) / 2, hex = main(b.item)
      g.fillStyle = hex; g.fillRect(left, top, cw, ch); g.fillStyle = parseInt(hex.slice(3, 5), 16) > 140 ? '#241e18' : '#ffffff'; g.font = '500 30px "Instrument Sans Variable", sans-serif'; g.fillText(t(colourName(hex)), left + 20, top + ch - 24, cw - 40)
    } else {
      const img = await load(url)
      if (b.item.whole) { const k = Math.max(w / img.width, h / img.height); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k) }
      else { const k = Math.min(w / img.width, h / img.height); g.shadowColor = 'rgb(20 12 6 / .3)'; g.shadowBlur = 36; g.shadowOffsetY = 24; g.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k) }
    }
    g.restore()
  }
  return toBlob(c, 'image/png')
}
export async function shareOutfit(outfit: Outfit): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await outfitImage(outfit), file = new File([blob], `outfit-${iso()}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared' }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled' }
  }
  save(blob, file.name)
  return 'saved'
}

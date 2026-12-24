import { Brush, Eraser, MousePointerClick, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ctx2d } from '../lib/images'
import { t } from '../lib/i18n'
import { segmentAt } from '../vision/client'
import { combine } from '../vision/mask'
import { Busy, Button, Choice, Note, Sheet, Slider } from './kit'

/** Tap to select, then keep or remove more by tapping or brushing. Arrow keys and Enter do the same from a keyboard. */
export function CutOutEditor({ open, photo, mask: start, onClose, onDone }: { open: boolean; photo: HTMLCanvasElement; mask?: Uint8Array; onClose: () => void; onDone: (mask: Uint8Array) => void }) {
  const [tool, setTool] = useState<'tap' | 'brush'>('tap'), [keep, setKeep] = useState<'keep' | 'remove'>('keep'), [size, setSize] = useState(6)
  const [history, setHistory] = useState<Uint8Array[]>(() => [start ?? new Uint8Array(photo.width * photo.height).fill(255)])
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [cursor, setCursor] = useState<{ x: number; y: number } | null>(null), [node, setNode] = useState<HTMLCanvasElement | null>(null)
  const stroke = useRef<{ mask: Uint8Array; x: number; y: number } | null>(null), untouched = useRef(!start)
  const mask = history.at(-1)!, { width: w, height: h } = photo

  const paint = (m: Uint8Array) => {
    if (!node) return
    const g = ctx2d(node), base = ctx2d(photo, true).getImageData(0, 0, w, h), px = base.data, dark = document.documentElement.dataset.theme === 'dark', wall = dark ? [23, 28, 34] : [230, 233, 235]
    for (let i = 0; i < m.length; i++) {
      const k = 0.16 + 0.84 * (m[i]! / 255), o = i * 4
      for (let c = 0; c < 3; c++) px[o + c] = px[o + c]! * k + wall[c]! * (1 - k)
    }
    g.putImageData(base, 0, 0)
    if (cursor) { g.lineWidth = Math.max(2, w / 200); for (const [colour, r] of [['#fff', 0.022], ['#18222d', 0.028]] as const) { g.strokeStyle = colour; g.beginPath(); g.arc(cursor.x * w, cursor.y * h, w * r, 0, 7); g.stroke() } }
  }
  useEffect(() => { paint(mask) })

  /** Painting to keep on an untouched photo starts from nothing selected. */
  const blankOrCopy = () => (untouched.current && keep === 'keep' ? new Uint8Array(mask.length) : new Uint8Array(mask))
  const push = (m: Uint8Array) => { untouched.current = false; setHistory((x) => [...x.slice(-12), m]) }
  const tapAt = async (x: number, y: number) => {
    setBusy(true); setFailed(false)
    try {
      const r = await segmentAt(photo, x, y)
      push(keep === 'keep' && untouched.current ? r.mask : combine([{ mask, keep: true }, { mask: r.mask, keep: keep === 'keep' }]))
    } catch { setFailed(true); setTool('brush') } finally { setBusy(false) }
  }
  const dab = (m: Uint8Array, x: number, y: number) => {
    const r = Math.max(2, (size / 100) * w), v = keep === 'keep' ? 255 : 0
    for (let j = Math.max(0, Math.floor(y - r)); j < Math.min(h, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i < Math.min(w, x + r); i++) {
      const d = Math.hypot(i - x, j - y)
      if (d < r) { const a = Math.min(1, (r - d) / 2), k = j * w + i; m[k] = m[k]! * (1 - a) + v * a }
    }
  }
  const pos = (e: React.PointerEvent) => { const b = node!.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height } }
  const down = (e: React.PointerEvent) => {
    if (busy) return
    const p = pos(e)
    if (tool === 'tap') { void tapAt(p.x, p.y); return }
    node!.setPointerCapture(e.pointerId)
    stroke.current = { mask: blankOrCopy(), x: p.x * w, y: p.y * h }
    dab(stroke.current.mask, p.x * w, p.y * h); paint(stroke.current.mask)
  }
  const move = (e: React.PointerEvent) => {
    const s = stroke.current
    if (!s) return
    const p = pos(e), x = p.x * w, y = p.y * h, n = Math.ceil(Math.hypot(x - s.x, y - s.y) / Math.max(2, (size / 300) * w))
    for (let i = 1; i <= n; i++) dab(s.mask, s.x + ((x - s.x) * i) / n, s.y + ((y - s.y) * i) / n)
    s.x = x; s.y = y; paint(s.mask)
  }
  const up = () => { if (stroke.current) { push(stroke.current.mask); stroke.current = null } }
  const key = (e: React.KeyboardEvent) => {
    const c = cursor ?? { x: 0.5, y: 0.5 }, d = e.shiftKey ? 0.1 : 0.03
    const m: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }
    if (m[e.key]) { e.preventDefault(); setCursor({ x: Math.min(1, Math.max(0, c.x + m[e.key]![0])), y: Math.min(1, Math.max(0, c.y + m[e.key]![1])) }) }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (busy) return
      if (tool === 'tap') void tapAt(c.x, c.y)
      else { const n = blankOrCopy(); dab(n, c.x * w, c.y * h); push(n) }
    }
  }
  const empty = !mask.some((v) => v > 128)
  return (
    <Sheet keepOpen open={open} onClose={onClose} title={t('Cut out the garment')} hint={tool === 'tap' ? t('Tap the garment to select it. Tap other parts to keep or remove them.') : t('Paint over the photo to keep or remove an area.')}>
      <canvas ref={setNode} width={w} height={h} tabIndex={0} role="application" aria-label={t('Photo. Move the marker with the arrow keys and press Enter to apply the tool.')}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setCursor((c) => c ?? { x: 0.5, y: 0.5 }) }} onBlur={() => setCursor(null)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key} className="mx-auto max-h-[36dvh] max-w-full touch-none rounded-plate" />
      <div className="min-h-12">{busy ? <Busy label={t('Finding the edges')} /> : failed ? <Note tone="error">{t('Tap to select is not available right now. Use the brush, or keep the whole photo.')}</Note> : null}</div>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Choice hideLabel label={t('Tool')} value={tool} onChange={setTool} options={[{ id: 'tap', label: t('Tap'), icon: <MousePointerClick size={18} /> }, { id: 'brush', label: t('Brush'), icon: <Brush size={18} /> }]} />
          <Choice hideLabel label={t('Effect')} value={keep} onChange={setKeep} options={[{ id: 'keep', label: t('Keep') }, { id: 'remove', label: t('Remove'), icon: <Eraser size={18} /> }]} />
        </div>
        {tool === 'brush' && <Slider label={t('Brush size')} value={size} min={2} max={16} onChange={setSize} text={String(size)} />}
        <div className="flex flex-wrap gap-2">
          <Button disabled={history.length < 2} onClick={() => setHistory((x) => x.slice(0, -1))}><Undo2 size={18} />{t('Undo')}</Button>
          <Button onClick={() => { push(new Uint8Array(w * h).fill(255)); untouched.current = true }}>{t('Whole photo')}</Button>
          <Button kind="primary" className="ms-auto" disabled={empty || busy} onClick={() => onDone(mask)}>{t('Use cut-out')}</Button>
        </div>
      </div>
    </Sheet>
  )
}

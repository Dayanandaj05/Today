import { main } from '../engine/colour'
import type { Outfit } from '../engine/types'
import { list, t } from '../lib/i18n'
import { layoutOutfit } from './layout'
import { cx } from './kit'
import { Picture } from './picture'

export const stripOf = (o: Pick<Outfit, 'items' | 'wada'>) => o.wada?.colours ?? [...new Set(Object.values(o.items).map(main))].slice(0, 4).map((hex) => ({ hex, name: '' }))
/** The wall behind an outfit takes a little of its strongest colour. */
export const wallTint = (o: Pick<Outfit, 'items' | 'wada'>, amount = 16) => `color-mix(in oklab, ${stripOf(o)[0]?.hex ?? '#85888b'} ${amount}%, var(--wall))`

/** A flat collage of cut-outs. It is a layout, not a picture of anyone wearing the clothes. */
export function Plate({ outfit, className, still, small }: { outfit: Pick<Outfit, 'items' | 'wada'> & { id?: string }; className?: string; still?: boolean; small?: boolean }) {
  const boxes = layoutOutfit(outfit.items), strip = stripOf(outfit)
  return (
    <div role="img" aria-label={t('Collage: {items}', { items: list(boxes.map((b) => b.item.name)) })} className={cx('flex aspect-[4/5] overflow-hidden rounded-plate', className)} style={{ background: wallTint(outfit) }}>
      <div key={outfit.id} className={cx('relative flex-1', small ? 'm-1.5' : 'm-3 md:m-5')}>
        {boxes.map((b, i) => (
          <div key={b.slot} className={cx('absolute', !still && 'settle')} style={{ insetInlineStart: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, zIndex: b.z, animationDelay: `${i * 40}ms` }}>
            <Picture item={b.item} eager className="size-full" />
          </div>
        ))}
      </div>
      <div aria-hidden className="flex w-[11%] flex-col">{strip.map((c, i) => <span key={c.hex + i} className="flex-1" style={{ background: c.hex }} />)}</div>
    </div>
  )
}

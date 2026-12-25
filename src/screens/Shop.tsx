import { t } from '../lib/i18n'
import { href } from '../lib/router'
import { LinkTabs, Section } from '../ui/kit'
import { Tile } from '../ui/picture'
import { useApp } from '../ui/store'

export const ShopTabs = ({ at }: { at: 'shop' | 'gaps' }) => <LinkTabs label={t('Shop')} at={at} tabs={[{ to: 'shop', label: t('Buy check') }, { to: 'gaps', label: t('Gap planner') }]} />
export function SavedPieces() {
  const { items } = useApp(), saved = items.filter((i) => i.status === 'considering')
  return saved.length > 0 && <Section title={t('Thinking about')}><ul className="grid grid-cols-3 gap-x-1 gap-y-4 sm:grid-cols-4">{saved.map((i) => <li key={i.id}><a href={href(`buy/${i.id}`)} className="block"><Tile item={i} className="h-36 w-full" /><span className="small mt-1.5 line-clamp-2">{i.name}</span></a></li>)}</ul></Section>
}

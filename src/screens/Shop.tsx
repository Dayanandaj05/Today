import { ScanSearch, Target } from 'lucide-react'
import { t } from '../lib/i18n'
import { href } from '../lib/router'
import { Screen, Section } from '../ui/kit'
import { Picture } from '../ui/picture'
import { useApp } from '../ui/store'

export function Shop() {
  const { items } = useApp(), saved = items.filter((i) => i.status === 'considering')
  const door = (to: string, Icon: typeof Target, title: string, text: string) => <a href={href(to)} className="flex items-start gap-4 border-t border-fold py-5"><Icon size={32} strokeWidth={1.5} aria-hidden className="mt-1 shrink-0" /><span><span className="title block">{title}</span><span className="mt-1 block text-wash">{text}</span></span></a>
  return (
    <Screen title={t('Shop')}>
      <p className="mb-5 text-wash">{t('Check before you buy, and find the few pieces that would do the most.')}</p>
      {door('buy', ScanSearch, t('Is this worth buying?'), t('Photograph a piece in the shop and see what it goes with, what it repeats and what it costs per wear.'))}
      {door('gaps', Target, t('What is my wardrobe missing?'), t('Set how many outfits you want and get the shortest shopping list to reach it.'))}
      {saved.length > 0 && <Section title={t('Thinking about')}><ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">{saved.map((i) => <li key={i.id}><a href={href(`buy/${i.id}`)} className="block rounded-control p-1"><Picture item={i} className="h-28 w-full" /><span className="small mt-2 line-clamp-2 text-center">{i.name}</span></a></li>)}</ul></Section>}
    </Screen>
  )
}

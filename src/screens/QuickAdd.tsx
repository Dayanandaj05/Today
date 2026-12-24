import { Camera } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DRESS_CODES } from '../data/dresscodes'
import { GROUPS, TYPES } from '../data/taxonomy'
import { removeItems, saveItem } from '../db/db'
import { makeItem } from '../engine/make'
import { listCores } from '../engine/outfit'
import type { GarmentType } from '../engine/types'
import { t, tn } from '../lib/i18n'
import { go } from '../lib/router'
import { ColourSheet, FormBar, typeIcon } from '../ui/item-form'
import { Button, Screen, useToast } from '../ui/kit'
import { Picture } from '../ui/picture'
import { useApp } from '../ui/store'

/** The fastest way in: tap a drawing, tap a colour, repeat. No camera needed. */
export function QuickAdd() {
  const { profile, owned, types } = useApp(), notify = useToast(), [type, setType] = useState<GarmentType | null>(null)
  const mine = owned.filter((i) => !i.sample), groups = GROUPS.filter((g) => profile.groups.includes(g.id))
  const ready = useMemo(() => DRESS_CODES.some((c) => listCores(mine, c, profile.prefs, types).length > 0), [mine, profile.prefs, types])
  const add = async (hex: string) => {
    const item = makeItem(type!.id, hex, { profileId: profile.id })
    setType(null)
    await saveItem(item)
    notify(t('{name} added', { name: item.name }), () => removeItems([item.id]))
  }
  return (
    <Screen title={t('Add your first pieces')} wide action={<Button onClick={() => go('add')}><Camera size={18} />{t('Use photos')}</Button>}>
      <p className="text-wash">{t('Tap something you own, then its colour. You can add photos later.')}</p>
      {mine.length > 0 && <ul aria-label={t('Added so far')} className="no-bar mt-4 flex gap-3 overflow-x-auto pb-1">{mine.map((i) => <li key={i.id} className="shrink-0"><Picture item={i} alt={i.name} className="h-20 w-16" /></li>)}</ul>}
      {groups.map((g) => (
        <section key={g.id} className="mt-6"><h2 className="title mb-2">{t(g.label)}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {TYPES.filter((x) => x.group === g.id).map((x) => <button key={x.id} type="button" onClick={() => setType(x)} className="flex flex-col items-center gap-2 rounded-control p-2 transition-transform duration-150 active:scale-95"><span className="h-24 w-full">{typeIcon(x)}</span><span className="small text-center">{t(x.label)}</span></button>)}
          </div>
        </section>
      ))}
      <FormBar>
        <p role="status" className="flex-1 self-center">{mine.length >= 5 || ready ? tn('{n} piece added', '{n} pieces added', mine.length) : t('{n} of 5 pieces', { n: mine.length })}</p>
        <Button kind="primary" disabled={!mine.length} onClick={() => go('today')}>{ready ? t('See my outfits') : t('Done for now')}</Button>
      </FormBar>
      <ColourSheet open={!!type} onClose={() => setType(null)} title={type ? t('What colour is it?') : ''} onPick={(h) => void add(h)} />
    </Screen>
  )
}

import type { Outfit, Relaxed, Slot } from '../engine/types'
import { codesMet, swapOptions } from '../engine/outfit'
import { db, wearOutfit } from '../db/db'
import { uid } from '../engine/make'
import { iso } from '../lib/dates'
import { t, tm } from '../lib/i18n'
import { useToast } from './kit'
import { hide, keyOf } from './session'
import { shareOutfit } from './share'
import { useApp } from './store'

const RELAXED: Record<Relaxed, string> = {
  recent: 'Includes something you wore recently, because there was no fresh option.', weather: 'Not ideal for this weather, but the closest you have.',
  formality: 'A little off this dress code, but the closest you have.', laundry: 'Something here is in the wash.',
}
export const idsOf = (o: Pick<Outfit, 'items'>) => Object.values(o.items).map((i) => i.id)
export const remarks = (o: Outfit) => [...o.relaxed.map((r) => t(RELAXED[r])), ...o.notes.map(tm)]

/** What can be done with an outfit, shared by Today and the outfit's own page. */
export function useOutfitActions(outfit: Outfit | undefined) {
  const app = useApp(), notify = useToast(), { profile, codes, codeId, wears, feedback, owned, types } = app, today = iso(), code = codes.find((c) => c.id === codeId)!
  const ids = outfit ? idsOf(outfit) : [], key = keyOf(ids)
  const worn = wears.find((w) => w.date === today && keyOf(w.itemIds) === key), liked = feedback.find((f) => f.value === 1 && keyOf(f.itemIds) === key)
  const rate = async (value: 1 | -1) => { const id = uid(); await db.feedback.add({ id, profileId: profile.id, itemIds: ids, value, at: Date.now() }); return id }
  return {
    code, ids, worn: !!worn, liked: !!liked,
    meets: () => (outfit ? codesMet(Object.values(outfit.items), codes, types) : []),
    wear: async () => { if (worn) { await db.wears.delete(worn.id); notify(t('No longer marked as worn')) } else notify(t('Marked as worn today'), await wearOutfit(profile.id, ids, code.id)) },
    like: async () => { if (liked) await db.feedback.delete(liked.id); else { await rate(1); notify(t('Liked. You will see more like this.')) } },
    reject: async (undone?: () => void) => { const id = await rate(-1); hide(ids, true); notify(t('You will see less like this.'), async () => { await db.feedback.delete(id); hide(ids, false); undone?.() }) },
    share: async () => { if (!outfit) return; try { if ((await shareOutfit(outfit)) === 'saved') notify(t('Image saved')) } catch { notify(t('Could not make the image. Try again.')) } },
    /** The next choice for one slot, going round in a fixed order. */
    swap: (slot: Slot): Outfit | undefined => {
      if (!outfit) return
      const all = swapOptions(outfit, slot, owned, app.context(code)), at = all.findIndex((o) => o.items[slot]?.id === outfit.items[slot]?.id)
      if (all.length < 2) { notify(t('Nothing else fits here. Add more pieces, or change the occasion.')); return }
      return all[(at + 1) % all.length]
    },
  }
}

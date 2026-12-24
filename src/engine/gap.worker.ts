import type { DressCode, GarmentType, Item, Preferences } from './types'
import { typeMap } from './outfit'
import { defaultPrice, planGaps, type GapTarget } from './shop'

export interface GapRequest { items: Item[]; targets: GapTarget[]; codes: DressCode[]; prefs: Preferences; groups: string[]; custom: GarmentType[]; budget: number; prices: Record<string, number> }
self.onmessage = (e: MessageEvent<GapRequest>) => {
  const { items, targets, codes, prefs, groups, custom, budget, prices } = e.data, guess = defaultPrice(prefs.currency)
  self.postMessage(planGaps(items, targets, codes, prefs, groups, typeMap(custom), budget, (t) => prices[t.id] ?? guess(t)))
}

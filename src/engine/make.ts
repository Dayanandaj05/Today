import { TYPES } from '../data/taxonomy'
import { colourName } from './colour'
import type { GarmentType, Item, Preferences } from './types'

let n = 0
export const uid = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${n++}`)

export const defaultPrefs = (): Preferences => ({ minArms: 0, minLegs: 0, coverHead: false, fit: 'any', avoidFabrics: [], loved: [], hated: [], comfort: 2, budget: 0, currency: 'USD' })

const FABRIC: Record<string, string> = { saree: 'Silk', 'dress-trousers': 'Wool', blazer: 'Wool', coat: 'Wool', sweater: 'Wool', veshti: 'Cotton', boots: 'Leather', 'formal-shoes': 'Leather', loafers: 'Leather', belt: 'Leather', bag: 'Leather', tie: 'Silk' }

export function makeItem(typeId: string, hex: string, extra: Partial<Item> = {}, type: GarmentType | undefined = TYPES.find((t) => t.id === typeId)): Item {
  if (!type) throw new Error(`Unknown garment type: ${typeId}`)
  return {
    id: uid(), profileId: '', name: `${colourName(hex)} ${type.label.toLowerCase()}`, typeId, colours: [{ hex, share: 1 }], pattern: 'plain',
    fabric: type.tags?.includes('denim') ? 'Denim' : (FABRIC[typeId] ?? 'Cotton'), fit: type.slot === 'blouse' ? 'fitted' : 'regular',
    formality: type.formality, warmth: type.warmth, tags: [], laundry: 'clean', status: 'owned', createdAt: Date.now(), ...extra,
  }
}

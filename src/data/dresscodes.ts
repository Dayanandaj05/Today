import type { DressCode } from '../engine/types'

const base = { requires: [], onlyTags: [], preferTags: [], avoidTags: [], avoidTypes: [], maxPattern: 3, minArms: 0, minLegs: 0 } satisfies Partial<DressCode>
/** Built-in starting points. Every field can be edited in the app; an edit is stored as an override with the same id. */
export const DRESS_CODES: DressCode[] = [
  { ...base, id: 'casual', label: 'Casual', formality: [1, 3] },
  { ...base, id: 'smart-casual', label: 'Smart casual', formality: [2.5, 4], avoidTags: ['shorts'] },
  { ...base, id: 'business-casual', label: 'Business casual', formality: [3, 5], avoidTags: ['shorts'], maxPattern: 2, minArms: 1, minLegs: 1 },
  { ...base, id: 'business-formal', label: 'Business formal', formality: [4, 5], requires: ['footwear'], avoidTags: ['shorts', 'denim', 'open'], maxPattern: 1, minArms: 1, minLegs: 1 },
  { ...base, id: 'interview', label: 'Interview', formality: [3.5, 5], requires: ['footwear'], avoidTags: ['shorts', 'denim', 'open'], maxPattern: 1, minArms: 1, minLegs: 1 },
  { ...base, id: 'campus', label: 'Campus', formality: [1.5, 3.5] },
  { ...base, id: 'festive', label: 'Wedding or festive', formality: [3.5, 5], preferTags: ['festive'], avoidTags: ['shorts', 'denim'] },
  { ...base, id: 'gym', label: 'Gym', formality: [1, 2], onlyTags: ['active'] },
  { ...base, id: 'travel', label: 'Travel', formality: [1, 3.5], avoidTags: ['less-comfy'] },
  { ...base, id: 'uniform', label: 'Uniform', formality: [1, 5], onlyTags: ['uniform'] },
]

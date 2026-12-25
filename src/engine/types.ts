export type Slot = 'top' | 'bottom' | 'onepiece' | 'drape' | 'blouse' | 'layer' | 'footwear' | 'headwear' | 'scarf' | 'belt' | 'neckwear' | 'bag' | 'jewellery'
export type Level = 0 | 1 | 2 | 3
export type Pattern = 'plain' | 'stripe' | 'check' | 'print' | 'floral' | 'dots' | 'embroidery' | 'zari' | 'graphic'
export type Fit = 'fitted' | 'regular' | 'relaxed'
export type Laundry = 'clean' | 'wash'

export interface GarmentType {
  id: string
  label: string
  group: string
  slot: Slot
  shape: string
  formality: number
  warmth: Level
  /** 0 bare, 1 short, 2 elbow, 3 full */
  arms?: Level
  /** 0 short, 1 knee, 2 calf, 3 full */
  legs?: Level
  /** Covers the hair */
  head?: boolean
  tags?: string[]
  /** Rough mid-range price in US dollars, used only as an editable starting point */
  price: number
  custom?: boolean
}

export interface ItemColour { hex: string; share: number }

export interface Item {
  id: string
  profileId: string
  name: string
  typeId: string
  colours: ItemColour[]
  pattern: Pattern
  fabric: string
  fit: Fit
  formality: number
  warmth: Level
  arms?: Level
  legs?: Level
  tags: string[]
  price?: number
  laundry: Laundry
  imageId?: string
  /** The picture is the whole photo, because no cut-out was made */
  whole?: boolean
  /** Saved before anyone said what it is, so it stays out of outfits until then */
  unsorted?: boolean
  status: 'owned' | 'considering'
  sample?: boolean
  createdAt: number
}

export interface Preferences {
  minArms: Level
  minLegs: Level
  coverHead: boolean
  fit: Fit | 'any'
  avoidFabrics: string[]
  loved: string[]
  hated: string[]
  comfort: 1 | 2 | 3
  budget: number
  currency: string
}

export interface Scan {
  undertone?: { value: 'warm' | 'cool' | 'neutral'; confidence: number }
  proportion?: { value: 'longer-legs' | 'longer-torso' | 'balanced'; confidence: number }
  at: number
}

export interface Profile {
  id: string
  name: string
  groups: string[]
  prefs: Preferences
  scan?: Scan
  createdAt: number
}

export interface DressCode {
  id: string
  label: string
  formality: [number, number]
  /** Slots that must be filled, on top of the main pieces */
  requires: Slot[]
  /** Item or type must carry one of these tags, if any are listed */
  onlyTags: string[]
  /** Pieces with these tags are favoured, not required */
  preferTags: string[]
  avoidTags: string[]
  avoidTypes: string[]
  /** 0 plain only to 3 anything goes */
  maxPattern: Level
  minArms: Level
  minLegs: Level
  custom?: boolean
}

export interface Weather { tempC: number; rain: boolean }
export interface Wear { id: string; profileId: string; date: string; itemIds: string[]; dressCodeId: string }
export interface Plan { id: string; profileId: string; date: string; itemIds: string[]; dressCodeId: string }
export interface Feedback { id: string; profileId: string; itemIds: string[]; value: 1 | -1; at: number }

/** A sentence to translate: the English source text plus its parameters. */
export interface Msg { text: string; /** Used when params.n is 1 */ one?: string; params?: Record<string, string | number> }

export interface WadaMatch {
  id: number
  /** True when only some of the outfit's colours are in the combination */
  partial?: boolean
  colours: { name: string; hex: string; itemId?: string }[]
}

export interface Scores { colour: number; formality: number; pattern: number; fit: number; preference: number; weather: number }
export type Relaxed = 'recent' | 'weather' | 'formality' | 'laundry'

export interface Outfit {
  id: string
  items: Partial<Record<Slot, Item>>
  score: number
  scores: Scores
  wada?: WadaMatch
  reason: Msg
  notes: Msg[]
  relaxed: Relaxed[]
}

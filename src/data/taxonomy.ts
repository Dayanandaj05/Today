import type { GarmentType, Level, Slot } from '../engine/types'

/** Clothing categories people can switch on or off. None of them mentions gender. */
export const GROUPS = [
  { id: 'everyday', label: 'Everyday tops and bottoms' },
  { id: 'tailored', label: 'Shirts and tailoring' },
  { id: 'dresses', label: 'Dresses, skirts and jumpsuits' },
  { id: 'kurta', label: 'Kurtas, salwar and veshti' },
  { id: 'saree', label: 'Sarees and lehengas' },
  { id: 'modest', label: 'Modest wear' },
  { id: 'active', label: 'Sport and active' },
  { id: 'layers', label: 'Jackets and knitwear' },
  { id: 'shoes', label: 'Shoes and sandals' },
  { id: 'heels', label: 'Heels' },
  { id: 'accessories', label: 'Accessories' },
] as const

type Row = [id: string, label: string, group: string, slot: Slot, shape: string, formality: number, warmth: Level, price: number, extra?: Partial<GarmentType>]
const rows: Row[] = [
  ['tshirt', 'T-shirt', 'everyday', 'top', 'tee', 2, 0, 15, { arms: 1 }],
  ['long-tee', 'Long-sleeve top', 'everyday', 'top', 'longtee', 2, 1, 20, { arms: 3 }],
  ['polo', 'Polo shirt', 'everyday', 'top', 'polo', 3, 0, 25, { arms: 1 }],
  ['blouse', 'Blouse', 'everyday', 'top', 'blouse', 3, 0, 30, { arms: 3 }],
  ['tank', 'Vest top', 'everyday', 'top', 'tank', 1, 0, 12, { arms: 0 }],
  ['jeans', 'Jeans', 'everyday', 'bottom', 'jeans', 2, 1, 45, { legs: 3, tags: ['denim'] }],
  ['chinos', 'Chinos', 'everyday', 'bottom', 'trousers', 3, 1, 40, { legs: 3 }],
  ['wide-trousers', 'Wide-leg trousers', 'everyday', 'bottom', 'wide', 3, 1, 40, { legs: 3 }],
  ['shorts', 'Shorts', 'everyday', 'bottom', 'shorts', 1, 0, 25, { legs: 0, tags: ['shorts'] }],

  ['shirt', 'Button-up shirt', 'tailored', 'top', 'shirt', 4, 0, 35, { arms: 3 }],
  ['short-shirt', 'Short-sleeve shirt', 'tailored', 'top', 'shortshirt', 3, 0, 30, { arms: 1 }],
  ['dress-trousers', 'Dress trousers', 'tailored', 'bottom', 'trousers', 5, 1, 60, { legs: 3 }],
  ['blazer', 'Blazer', 'tailored', 'layer', 'blazer', 5, 1, 110, { arms: 3, tags: ['tailored'] }],
  ['waistcoat', 'Waistcoat', 'tailored', 'layer', 'waistcoat', 5, 1, 50, { arms: 0, tags: ['tailored'] }],

  ['skirt', 'Knee skirt', 'dresses', 'bottom', 'skirt', 3, 0, 35, { legs: 1 }],
  ['mini-skirt', 'Short skirt', 'dresses', 'bottom', 'mini', 2, 0, 28, { legs: 0, tags: ['shorts'] }],
  ['long-skirt', 'Long skirt', 'dresses', 'bottom', 'longskirt', 3, 1, 40, { legs: 3 }],
  ['dress', 'Dress', 'dresses', 'onepiece', 'dress', 3, 0, 50, { arms: 1, legs: 1 }],
  ['maxi-dress', 'Long dress', 'dresses', 'onepiece', 'maxi', 4, 1, 60, { arms: 1, legs: 3 }],
  ['jumpsuit', 'Jumpsuit', 'dresses', 'onepiece', 'jumpsuit', 3, 1, 55, { arms: 1, legs: 3 }],

  ['kurta', 'Long kurta', 'kurta', 'top', 'kurta', 4, 0, 30, { arms: 3, tags: ['festive', 'long-top'] }],
  ['short-kurta', 'Short kurta', 'kurta', 'top', 'kurti', 3, 0, 22, { arms: 2, tags: ['long-top'] }],
  ['salwar', 'Salwar', 'kurta', 'bottom', 'salwar', 3, 0, 18, { legs: 3, tags: ['festive'] }],
  ['churidar', 'Churidar', 'kurta', 'bottom', 'leggings', 4, 1, 15, { legs: 3, tags: ['festive', 'needs-long-top'] }],
  ['palazzo', 'Palazzo', 'kurta', 'bottom', 'wide', 3, 0, 20, { legs: 3 }],
  ['veshti', 'Veshti or mundu', 'kurta', 'bottom', 'veshti', 4, 0, 20, { legs: 3, tags: ['festive'] }],
  ['lungi', 'Lungi or sarong', 'kurta', 'bottom', 'veshti', 1, 0, 10, { legs: 3 }],
  ['sherwani', 'Sherwani', 'kurta', 'top', 'sherwani', 5, 2, 180, { arms: 3, tags: ['festive', 'long-top'] }],
  ['nehru-vest', 'Nehru waistcoat', 'kurta', 'layer', 'waistcoat', 4, 1, 45, { arms: 0, tags: ['festive', 'tailored'] }],
  ['dupatta', 'Dupatta', 'kurta', 'scarf', 'scarf', 3, 0, 12, { tags: ['festive'] }],

  ['saree', 'Saree', 'saree', 'drape', 'saree', 4, 1, 60, { legs: 3, tags: ['festive'] }],
  ['saree-blouse', 'Saree blouse', 'saree', 'blouse', 'choli', 4, 0, 18, { arms: 1, tags: ['festive'] }],
  ['long-saree-blouse', 'Long-sleeve saree blouse', 'saree', 'blouse', 'longcholi', 4, 1, 22, { arms: 3, tags: ['festive'] }],
  ['lehenga', 'Lehenga skirt', 'saree', 'bottom', 'lehenga', 5, 1, 120, { legs: 3, tags: ['festive'] }],
  ['choli', 'Lehenga choli', 'saree', 'top', 'choli', 5, 0, 40, { arms: 1, tags: ['festive', 'crop'] }],

  ['abaya', 'Abaya', 'modest', 'onepiece', 'abaya', 4, 1, 60, { arms: 3, legs: 3 }],
  ['jilbab', 'Long modest dress', 'modest', 'onepiece', 'modestdress', 3, 1, 50, { arms: 3, legs: 3 }],
  ['tunic', 'Long tunic', 'modest', 'top', 'kurta', 3, 0, 28, { arms: 3, tags: ['long-top'] }],
  ['hijab', 'Hijab', 'modest', 'headwear', 'hijab', 3, 0, 10, { head: true, tags: ['formal-ok'] }],
  ['turban', 'Turban or headwrap', 'modest', 'headwear', 'turban', 3, 0, 15, { head: true, tags: ['formal-ok'] }],

  ['sport-top', 'Sports top', 'active', 'top', 'tee', 1, 0, 22, { arms: 1, tags: ['active'] }],
  ['sport-tank', 'Sports vest', 'active', 'top', 'tank', 1, 0, 20, { arms: 0, tags: ['active'] }],
  ['leggings', 'Leggings', 'active', 'bottom', 'leggings', 1, 1, 28, { legs: 3, tags: ['active'] }],
  ['joggers', 'Joggers', 'active', 'bottom', 'joggers', 1, 1, 30, { legs: 3, tags: ['active'] }],
  ['sport-shorts', 'Sports shorts', 'active', 'bottom', 'shorts', 1, 0, 20, { legs: 0, tags: ['active', 'shorts'] }],

  ['sweater', 'Jumper', 'layers', 'layer', 'sweater', 3, 2, 45, { arms: 3 }],
  ['cardigan', 'Cardigan', 'layers', 'layer', 'cardigan', 3, 2, 40, { arms: 3 }],
  ['hoodie', 'Hoodie', 'layers', 'layer', 'hoodie', 1, 2, 40, { arms: 3, tags: ['active'] }],
  ['jacket', 'Casual jacket', 'layers', 'layer', 'jacket', 2, 2, 70, { arms: 3 }],
  ['denim-jacket', 'Denim jacket', 'layers', 'layer', 'jacket', 2, 2, 60, { arms: 3, tags: ['denim'] }],
  ['coat', 'Coat', 'layers', 'layer', 'coat', 4, 3, 130, { arms: 3 }],
  ['raincoat', 'Rain jacket', 'layers', 'layer', 'jacket', 2, 1, 60, { arms: 3, tags: ['rain', 'active'] }],

  ['sneakers', 'Trainers', 'shoes', 'footwear', 'sneaker', 2, 1, 60, { tags: ['active'] }],
  ['formal-shoes', 'Formal shoes', 'shoes', 'footwear', 'derby', 5, 1, 80],
  ['loafers', 'Loafers', 'shoes', 'footwear', 'loafer', 4, 1, 60],
  ['flats', 'Flats', 'shoes', 'footwear', 'flat', 4, 0, 40],
  ['juttis', 'Juttis or mojaris', 'shoes', 'footwear', 'flat', 4, 0, 30, { tags: ['festive'] }],
  ['sandals', 'Sandals', 'shoes', 'footwear', 'sandal', 2, 0, 30, { tags: ['open', 'festive'] }],
  ['boots', 'Boots', 'shoes', 'footwear', 'boot', 3, 2, 90, { tags: ['rain'] }],
  ['heels', 'Heels', 'heels', 'footwear', 'heel', 5, 0, 60, { tags: ['festive', 'open', 'less-comfy'] }],

  ['bag', 'Handbag', 'accessories', 'bag', 'bag', 4, 0, 50],
  ['backpack', 'Backpack', 'accessories', 'bag', 'backpack', 2, 0, 45, { tags: ['active'] }],
  ['belt', 'Belt', 'accessories', 'belt', 'belt', 4, 0, 25],
  ['tie', 'Tie', 'accessories', 'neckwear', 'tie', 5, 0, 20],
  ['scarf', 'Scarf', 'accessories', 'scarf', 'scarf', 3, 1, 18],
  ['cap', 'Cap or hat', 'accessories', 'headwear', 'cap', 1, 0, 15, { tags: ['active'] }],
  ['watch', 'Watch', 'accessories', 'jewellery', 'watch', 4, 0, 70],
  ['necklace', 'Necklace', 'accessories', 'jewellery', 'necklace', 4, 0, 30, { tags: ['festive'] }],
]

/** Pieces that dress down easily count as one formality step lower too. */
const VERSATILE = new Set(['shirt', 'blouse', 'polo', 'short-shirt', 'kurta', 'chinos', 'wide-trousers', 'veshti', 'maxi-dress', 'dress', 'skirt', 'long-skirt', 'saree', 'saree-blouse', 'long-saree-blouse', 'abaya', 'jilbab', 'loafers', 'flats', 'juttis', 'coat', 'cardigan', 'sweater'])
export const TYPES: GarmentType[] = rows.map(([id, label, group, slot, shape, formality, warmth, price, extra]) => ({
  id, label, group, slot, shape, formality, warmth, price, ...extra, tags: [...(extra?.tags ?? []), ...(VERSATILE.has(id) ? ['versatile'] : [])],
}))

/** Each structure is one way to be dressed. Add a row here to support another. */
export const STRUCTURES: { id: string; main: Slot[] }[] = [
  { id: 'separates', main: ['top', 'bottom'] },
  { id: 'onepiece', main: ['onepiece'] },
  { id: 'draped', main: ['drape', 'blouse'] },
]

export const SLOT_LABELS: Record<Slot, string> = {
  top: 'Top', bottom: 'Bottom', onepiece: 'One-piece', drape: 'Drape', blouse: 'Saree blouse', layer: 'Layer', footwear: 'Shoes',
  headwear: 'Headwear', scarf: 'Scarf or dupatta', belt: 'Belt', neckwear: 'Tie', bag: 'Bag', jewellery: 'Jewellery or watch',
}
export const SLOTS = Object.keys(SLOT_LABELS) as Slot[]
export const FABRICS = ['Cotton', 'Linen', 'Denim', 'Silk', 'Wool', 'Polyester', 'Viscose', 'Leather', 'Velvet', 'Chiffon', 'Khadi', 'Synthetic blend', 'Other']
export const PATTERNS = [
  { id: 'plain', label: 'Plain', loud: 0 }, { id: 'stripe', label: 'Striped', loud: 1 }, { id: 'check', label: 'Checked', loud: 2 },
  { id: 'dots', label: 'Dotted', loud: 1 }, { id: 'embroidery', label: 'Embroidered', loud: 1 }, { id: 'zari', label: 'Zari border', loud: 1 },
  { id: 'floral', label: 'Floral', loud: 3 }, { id: 'print', label: 'Printed', loud: 3 }, { id: 'graphic', label: 'Graphic', loud: 3 },
] as const
export const FITS = [{ id: 'fitted', label: 'Fitted' }, { id: 'regular', label: 'Regular' }, { id: 'relaxed', label: 'Relaxed' }] as const
export const ARM_LABELS = ['Bare arms', 'Short sleeves', 'Elbow length', 'Full sleeves']
export const LEG_LABELS = ['Above the knee', 'Knee length', 'Calf length', 'Full length']
export const FORMALITY_LABELS = ['Very casual', 'Casual', 'Smart casual', 'Smart', 'Formal']
export const WARMTH_LABELS = ['Light', 'Medium', 'Warm', 'Very warm']

/** Fixed, rough conversion used only to pre-fill editable price guesses. */
export const CURRENCIES: Record<string, number> = { USD: 1, EUR: 0.9, GBP: 0.8, INR: 45, AED: 3.7, AUD: 1.5, CAD: 1.4, SGD: 1.3, LKR: 170, PKR: 140, BDT: 60, NGN: 700, KES: 75, ZAR: 11, BRL: 4, MXN: 13, JPY: 120, PHP: 35, IDR: 8000, MYR: 3 }

/** Shorter names for tiles, where the full one would not fit. */
const SHORT: Record<string, string> = { chinos: 'Trousers', shirt: 'Shirt', 'short-shirt': 'Shirt', 'dress-trousers': 'Trousers', 'wide-trousers': 'Trousers', 'long-tee': 'Top', kurta: 'Kurta', 'short-kurta': 'Kurta', 'nehru-vest': 'Waistcoat', veshti: 'Veshti', lungi: 'Lungi', 'saree-blouse': 'Blouse', 'long-saree-blouse': 'Blouse', lehenga: 'Lehenga', jilbab: 'Dress', 'maxi-dress': 'Dress', polo: 'Polo', jacket: 'Jacket', 'formal-shoes': 'Shoes', juttis: 'Juttis', turban: 'Turban', cap: 'Cap', bag: 'Bag', 'long-skirt': 'Skirt', skirt: 'Skirt', 'mini-skirt': 'Skirt' }
export const shortLabel = (t: { id: string; label: string }) => SHORT[t.id] ?? t.label

/** What the day is for. Each points at a dress code, whose rules can be edited. */
export const OCCASIONS = [
  { id: 'everyday', label: 'Everyday', code: 'casual' }, { id: 'office', label: 'Office', code: 'business-casual' }, { id: 'campus', label: 'Campus', code: 'campus' }, { id: 'dinner', label: 'Dinner out', code: 'smart-casual' },
  { id: 'festive', label: 'Wedding or festive', code: 'festive' }, { id: 'interview', label: 'Interview', code: 'interview' }, { id: 'meeting', label: 'Big meeting', code: 'business-formal' }, { id: 'gym', label: 'Gym', code: 'gym' }, { id: 'travel', label: 'Travel', code: 'travel' }, { id: 'uniform', label: 'Uniform', code: 'uniform' },
] as const

/** Colour filters. Each gathers the everyday colour names that people would look for together. */
export const FAMILIES: { id: string; label: string; hex: string; names: string[] }[] = [
  { id: 'white', label: 'White and cream', hex: '#EAE5D9', names: ['White', 'Off-white', 'Cream'] }, { id: 'beige', label: 'Beige and tan', hex: '#CDB48C', names: ['Beige', 'Tan'] },
  { id: 'yellow', label: 'Yellow and gold', hex: '#D9A441', names: ['Mustard', 'Yellow', 'Pale yellow', 'Gold'] }, { id: 'orange', label: 'Orange and rust', hex: '#A84A32', names: ['Rust', 'Orange', 'Peach', 'Coral'] },
  { id: 'red', label: 'Red and maroon', hex: '#8C2430', names: ['Red', 'Maroon'] }, { id: 'pink', label: 'Pink', hex: '#D98CA3', names: ['Pink', 'Hot pink', 'Dusty rose'] },
  { id: 'purple', label: 'Purple', hex: '#6B3A94', names: ['Lavender', 'Purple', 'Plum'] }, { id: 'green', label: 'Green', hex: '#5C6B3A', names: ['Olive', 'Lime', 'Green', 'Dark green', 'Sage', 'Mint'] },
  { id: 'teal', label: 'Teal', hex: '#17757A', names: ['Teal', 'Turquoise'] }, { id: 'blue', label: 'Blue', hex: '#2A4A93', names: ['Sky blue', 'Blue', 'Royal blue', 'Denim blue'] }, { id: 'navy', label: 'Navy', hex: '#243B55', names: ['Navy'] },
  { id: 'grey', label: 'Grey', hex: '#7D8083', names: ['Grey', 'Light grey', 'Charcoal'] }, { id: 'black', label: 'Black', hex: '#1C1C1C', names: ['Black'] }, { id: 'brown', label: 'Brown', hex: '#4C2D28', names: ['Brown', 'Dark brown'] },
]

/** Plural headings for the wardrobe's tabs. */
export const TAB_LABELS: Record<Slot, string> = { top: 'Tops', bottom: 'Bottoms', onepiece: 'One-piece', drape: 'Drapes', blouse: 'Blouses', layer: 'Layers', footwear: 'Shoes', headwear: 'Headwear', scarf: 'Scarves', belt: 'Belts', neckwear: 'Ties', bag: 'Bags', jewellery: 'Jewellery' }

import { DRESS_CODES } from '../src/data/dresscodes'
import { TYPES } from '../src/data/taxonomy'
import { defaultPrefs, makeItem } from '../src/engine/make'
import { typeMap, type Context } from '../src/engine/outfit'
import type { Item } from '../src/engine/types'

export const types = typeMap()
export const code = (id: string) => DRESS_CODES.find((c) => c.id === id)!
export const ctx = (o: Partial<Context> = {}): Context => ({ types, code: code('casual'), weather: { tempC: 24, rain: false }, prefs: defaultPrefs(), now: 1e12, ...o })
const it = (t: string, hex: string, e: Partial<Item> = {}) => makeItem(t, hex, { id: `${t}-${hex}`, ...e })

export const five = [it('tshirt', '#fafafa'), it('shirt', '#93c5e8'), it('jeans', '#34496b'), it('chinos', '#d8c3a0'), it('sneakers', '#fafafa')]
export const menswear = [it('shirt', '#fafafa'), it('shirt', '#93c5e8'), it('polo', '#1c4a32'), it('dress-trousers', '#2b2f36'), it('chinos', '#d8c3a0'), it('jeans', '#34496b'), it('blazer', '#1b2545'), it('formal-shoes', '#3d281b'), it('sneakers', '#fafafa'), it('tie', '#6b1a24'), it('belt', '#3d281b')]
export const womenswear = [it('blouse', '#f1ece0'), it('dress', '#1b2545'), it('maxi-dress', '#6b1a24', { pattern: 'floral' }), it('skirt', '#141414'), it('wide-trousers', '#d8c3a0'), it('cardigan', '#a1b08f'), it('heels', '#141414'), it('flats', '#b98d5e'), it('bag', '#6d4529')]
export const sarees = [it('saree', '#7a1f3a', { pattern: 'zari' }), it('saree', '#17757a'), it('saree', '#f3d02f'), it('saree-blouse', '#c8a24a'), it('long-saree-blouse', '#141414'), it('sandals', '#b98d5e'), it('necklace', '#c8a24a')]
export const modest = [it('abaya', '#141414'), it('jilbab', '#6b6b2c'), it('tunic', '#c08488'), it('tshirt', '#fafafa'), it('wide-trousers', '#1b2545'), it('skirt', '#141414'), it('hijab', '#d8c3a0'), it('hijab', '#141414'), it('cardigan', '#85888b'), it('flats', '#141414')]
export const modestPrefs = { ...defaultPrefs(), minArms: 3 as const, minLegs: 3 as const, coverHead: true }
const hexes = ['#fafafa', '#1b2545', '#141414', '#85888b', '#d8c3a0', '#93c5e8', '#6b1a24', '#6b6b2c', '#17757a', '#c9981f', '#c08488', '#a8481f', '#2f8a45', '#6b3a94']
export const big = Array.from({ length: 300 }, (_, i) => { const t = TYPES[i % TYPES.length]!; return makeItem(t.id, hexes[(i * 5) % hexes.length]!, { id: `big${i}`, pattern: i % 7 === 0 ? 'stripe' : i % 11 === 0 ? 'floral' : 'plain' }) })
export const noShoes = menswear.filter((i) => !['formal-shoes', 'sneakers'].includes(i.typeId))

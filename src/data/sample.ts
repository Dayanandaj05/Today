import { makeItem } from '../engine/make'
import { CURRENCIES } from './taxonomy'
import type { Item } from '../engine/types'

const S = (pic: string, typeId: string, hex: string, extra: Partial<Item>) => ({ pic, item: makeItem(typeId, hex, { ...extra, sample: true }) })
/**
 * A small wardrobe to explore, from real public-domain photos cut out with Tana's own tool. Sources are in
 * public/sample/CREDITS.md. Everything is marked as a sample and can be removed in one tap.
 */
export const samples = (currency = 'USD') => [
  S('cream', 'shirt', '#ddd8cb', { name: 'Cream shirt', price: 45 }),
  S('saree', 'saree', '#e6d8df', { name: 'White saree with pink flowers', pattern: 'floral', fabric: 'Chiffon', colours: [{ hex: '#e6d8df', share: 0.6 }, { hex: '#b8488a', share: 0.4 }], price: 60 }),
  S('brown', 'chinos', '#80492b', { name: 'Brown trousers', price: 42, formality: 4 }),
  S('greenkurta', 'kurta', '#5f602c', { name: 'Green embroidered kurta', pattern: 'embroidery', fabric: 'Silk', arms: 2, colours: [{ hex: '#6b7a34', share: 0.6 }, { hex: '#a78557', share: 0.4 }], price: 48 }),
  S('oxford', 'formal-shoes', '#252420', { name: 'Black lace-up shoes', price: 85 }),
  S('tee', 'tshirt', '#5d6161', { name: 'Grey T-shirt', price: 15 }),
  S('jeans', 'jeans', '#5f7cb4', { name: 'Blue jeans', price: 55 }),
  S('red', 'shirt', '#a97f7e', { name: 'Dusty rose shirt', price: 38 }),
  S('dress', 'dress', '#191917', { name: 'Black dress', arms: 0, formality: 4, price: 70 }),
  S('white', 'formal-shoes', '#e4e2dc', { name: 'White lace-up shoes', formality: 3, price: 70 }),
  S('mustard', 'kurta', '#b8842a', { name: 'Mustard embroidered kurta', pattern: 'embroidery', fabric: 'Silk', arms: 2, price: 48 }),
  S('longtee', 'long-tee', '#c4c5c0', { name: 'Light grey long-sleeve top', price: 22 }),
  S('bag', 'bag', '#a65a32', { name: 'Rust leather bag', price: 60 }),
].map(({ pic, item }) => ({ pic, item: { ...item, price: item.price && Math.round(item.price * (CURRENCIES[currency] ?? 1)) } }))
export const sampleWardrobe = (currency?: string): Item[] => samples(currency).map((s) => s.item)

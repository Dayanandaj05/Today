import { makeItem } from '../engine/make'
import { CURRENCIES } from './taxonomy'
import type { Item } from '../engine/types'

/** A mixed wardrobe to explore. Everything is marked as a sample and can be removed in one tap. */
export const sampleWardrobe = (currency = 'USD'): Item[] => [
  makeItem('tshirt', '#fafafa', { price: 15 }),
  makeItem('shirt', '#a9c9e6', { price: 38 }),
  makeItem('shirt', '#f1ece0', { name: 'Off-white linen shirt', fabric: 'Linen', fit: 'relaxed', price: 45 }),
  makeItem('long-tee', '#8c2f39', { price: 22 }),
  makeItem('short-kurta', '#c9981f', { pattern: 'embroidery', price: 26 }),
  makeItem('kurta', '#17757a', { price: 34 }),
  makeItem('jeans', '#34496b', { name: 'Dark blue jeans', price: 55 }),
  makeItem('chinos', '#cdb48c', { price: 42 }),
  makeItem('dress-trousers', '#2b2f36', { price: 65 }),
  makeItem('salwar', '#f1ece0', { price: 18 }),
  makeItem('long-skirt', '#6b6b2c', { price: 40 }),
  makeItem('dress', '#2a3f7a', { pattern: 'dots', colours: [{ hex: '#2a3f7a', share: 0.85 }, { hex: '#f1ece0', share: 0.15 }], price: 58 }),
  makeItem('saree', '#7a1f3a', { pattern: 'zari', colours: [{ hex: '#7a1f3a', share: 0.8 }, { hex: '#c8a24a', share: 0.2 }], price: 90 }),
  makeItem('saree-blouse', '#c8a24a', { price: 20 }),
  makeItem('blazer', '#1b2545', { price: 120 }),
  makeItem('cardigan', '#a1b08f', { price: 48 }),
  makeItem('sneakers', '#fafafa', { price: 65 }),
  makeItem('loafers', '#6d4529', { price: 70 }),
  makeItem('sandals', '#b98d5e', { price: 32 }),
  makeItem('bag', '#6d4529', { price: 60 }),
  makeItem('scarf', '#d9a441', { pattern: 'stripe', colours: [{ hex: '#d9a441', share: 0.7 }, { hex: '#7a1f3a', share: 0.3 }], price: 18 }),
].map((i) => ({ ...i, sample: true, price: i.price && Math.round(i.price * (CURRENCIES[currency] ?? 1)) }))

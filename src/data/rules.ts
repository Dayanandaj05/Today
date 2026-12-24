/**
 * Which main pieces go together, as data. Each rule reads: when one piece matches `when`,
 * the other must match at least one entry of `needs`, or must not match any of `not`.
 */
export interface Selector { tag?: string; shapes?: string[]; fit?: string }
export interface PairRule { when: Selector; needs?: Selector[]; not?: Selector[] }
export const PAIR_RULES: PairRule[] = [
  { when: { tag: 'needs-long-top' }, needs: [{ tag: 'long-top' }] },
  { when: { tag: 'long-top' }, not: [{ tag: 'shorts' }, { shapes: ['saree', 'mini', 'skirt'] }] },
  { when: { tag: 'crop' }, needs: [{ shapes: ['lehenga', 'longskirt', 'wide', 'saree'] }] },
  { when: { shapes: ['lehenga'] }, needs: [{ tag: 'crop' }, { tag: 'long-top' }, { fit: 'fitted' }] },
  { when: { shapes: ['blazer'] }, not: [{ tag: 'long-top' }] },
]
/** Days before a piece is offered again after being worn. Slots not listed can repeat daily. */
export const REST_DAYS: Record<string, number> = { top: 3, onepiece: 4, drape: 6, blouse: 3, bottom: 1 }
export const WEIGHTS = { colour: 0.34, formality: 0.22, pattern: 0.12, fit: 0.1, preference: 0.14, weather: 0.08 }
/** A profile scan may move a score by this much at most. */
export const SCAN_WEIGHT = 0.03
/** A set of main pieces must reach these to count as an outfit in the gap planner and buy check. */
export const COUNT_THRESHOLD = { colour: 0.56, pattern: 0.5 }

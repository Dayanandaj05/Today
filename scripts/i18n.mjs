// Lists every string to translate in locales/template.json: calls to t() and tn(), plus labels held in data files.
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const keys = new Map(), add = (k, v = '') => keys.set(k.replace(/\\'/g, "'"), v)
const str = `'((?:[^'\\\\]|\\\\.)*)'`
for (const f of globSync('src/**/*.{ts,tsx}')) {
  const s = readFileSync(f, 'utf8')
  for (const m of s.matchAll(new RegExp(`\\btn\\(${str}, ${str}`, 'g'))) add(m[2], { one: '', other: '' })
  for (const m of s.matchAll(new RegExp(`\\bt\\(${str}`, 'g'))) add(m[1])
  for (const m of s.matchAll(new RegExp(`(?:text|label|BackupError\\(|recent|weather|formality|laundry|buy|maybe|skip):? ?${str}`, 'g'))) if (/[A-Z]/.test(m[1][0] ?? '')) add(m[1])
  for (const m of s.matchAll(new RegExp(`text: ${str}, one: ${str}`, 'g'))) add(m[1], { one: '', other: '' })
}
const { TYPES, FABRICS, SLOT_LABELS, TAB_LABELS, shortLabel, ARM_LABELS, LEG_LABELS, FORMALITY_LABELS, WARMTH_LABELS } = await import('../src/data/taxonomy.ts')
const tax = readFileSync('src/engine/colour.ts', 'utf8')
for (const x of [...TYPES.map((t) => t.label), ...TYPES.map(shortLabel), ...FABRICS, ...Object.values(SLOT_LABELS), ...Object.values(TAB_LABELS), ...ARM_LABELS, ...LEG_LABELS, ...FORMALITY_LABELS, ...WARMTH_LABELS]) add(x)
for (const m of tax.matchAll(/\['([A-Z][a-z -]+)', '#/g)) add(m[1])
mkdirSync('locales', { recursive: true })
writeFileSync('locales/template.json', JSON.stringify(Object.fromEntries([...keys].sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n')
console.log(`${keys.size} strings`)

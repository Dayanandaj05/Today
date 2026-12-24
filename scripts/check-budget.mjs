// Fails the build if the JavaScript loaded at start is over budget.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const html = readFileSync('dist/index.html', 'utf8')
const files = [...html.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.js)"/g)].map((m) => m[1])
const total = [...new Set(files)].reduce((n, f) => n + gzipSync(readFileSync(`dist/${f}`)).length, 0)
console.log(`Initial JS: ${(total / 1024).toFixed(1)} KB gzipped (budget 250)`)
if (!files.length || total > 250 * 1024) process.exit(1)

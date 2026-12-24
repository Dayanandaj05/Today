import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { chromium } from 'playwright-core'
/** Uses CHROME_PATH, then installed Chrome, then any Chrome for Testing that Playwright has cached. */
export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  if (existsSync(mac)) return mac
  const root = `${homedir()}/Library/Caches/ms-playwright`
  for (const d of existsSync(root) ? readdirSync(root).filter((x) => /^chromium-\d+$/.test(x)).sort().reverse() : []) {
    const p = `${root}/${d}/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`
    if (existsSync(p)) return p
  }
  throw new Error('Set CHROME_PATH to a Chrome or Chromium binary')
}
export const launch = (o = {}) => chromium.launch({ executablePath: chromePath(), headless: true, ...o })

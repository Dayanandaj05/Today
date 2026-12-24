// Self-hosts the MediaPipe runtime. Only the module build is needed: it runs in a module worker.
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/wasm', { recursive: true })
for (const f of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm'])
  copyFileSync(`node_modules/@mediapipe/tasks-vision/wasm/${f}`, `public/wasm/${f}`)

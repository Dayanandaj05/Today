// Re-downloads the committed models and checks them against known hashes. Not needed for a normal build.
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
const base = 'https://storage.googleapis.com/mediapipe-models'
const models = {
  'magic_touch.tflite': ['interactive_segmenter/magic_touch/float32/1/magic_touch.tflite', 'e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25'],
  'pose_landmarker_lite.task': ['pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'],
  'face_landmarker.task': ['face_landmarker/face_landmarker/float16/1/face_landmarker.task', '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'],
  'efficientnet_lite0.tflite': ['image_classifier/efficientnet_lite0/int8/1/efficientnet_lite0.tflite', 'bc2ffe19c1118de0c0c2a9088992da5589722656e0fba81421385300a4a34b16'],
}
await Promise.all(Object.entries(models).map(async ([name, [path, hash]]) => {
  const buf = Buffer.from(await (await fetch(`${base}/${path}`)).arrayBuffer())
  if (createHash('sha256').update(buf).digest('hex') !== hash) throw new Error(`${name}: hash mismatch`)
  writeFileSync(`public/models/${name}`, buf)
  console.log('ok', name)
}))

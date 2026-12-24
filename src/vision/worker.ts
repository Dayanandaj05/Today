/// <reference lib="webworker" />
// Some MediaPipe versions ship a usage-logging endpoint. Pages cannot set CSP headers for workers on static hosting,
// so everything outside this origin is refused here, before the library loads.
const realFetch = self.fetch.bind(self)
const local = (u: string) => { const x = new URL(u, self.location.href); return x.origin === self.location.origin || x.protocol === 'blob:' || x.protocol === 'data:' }
self.fetch = (input, init) => (local(input instanceof Request ? input.url : String(input)) ? realFetch(input, init) : Promise.reject(new TypeError('Blocked: Almi makes no outside requests')))
const open = XMLHttpRequest.prototype.open
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
  if (!local(String(url))) throw new TypeError('Blocked: Almi makes no outside requests')
  return (open as (...a: unknown[]) => void).call(this, method, url, ...rest)
} as typeof open

import { cleanMask } from './mask'
import type { FaceLandmarker, ImageClassifier, InteractiveSegmenter, PoseLandmarker } from '@mediapipe/tasks-vision'

const base = new URL(import.meta.env.BASE_URL, self.location.origin).href
const lib = () => import('@mediapipe/tasks-vision')
type WasmFileset = Awaited<ReturnType<Awaited<ReturnType<typeof lib>>['FilesetResolver']['forVisionTasks']>>
let files: Promise<WasmFileset> | undefined
/** MediaPipe clears its global factory after each task, and a cached module import does not set it again. */
async function fileset() {
  const f = await (files ??= lib().then((l) => l.FilesetResolver.forVisionTasks(`${base}wasm`, true)))
  const m = (await import(/* @vite-ignore */ `${base}wasm/vision_wasm_module_internal.js`)) as { default: unknown }
  ;(self as unknown as { ModuleFactory: unknown }).ModuleFactory = m.default
  return f
}
const cache = new Map<string, Promise<unknown>>()
function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined
  if (!p) { p = make(); cache.set(key, p); p.catch(() => cache.delete(key)) }
  return p
}
const model = (name: string) => ({ modelAssetPath: `${base}models/${name}`, delegate: 'CPU' as const })

const segmenter = () => once<InteractiveSegmenter>('seg', async () => (await lib()).InteractiveSegmenter.createFromOptions(await fileset(), { baseOptions: model('magic_touch.tflite'), outputConfidenceMasks: true, outputCategoryMask: false }))
const classifier = () => once<ImageClassifier>('cls', async () => (await lib()).ImageClassifier.createFromOptions(await fileset(), { baseOptions: model('efficientnet_lite0.tflite'), maxResults: 8 }))
const pose = () => once<PoseLandmarker>('pose', async () => (await lib()).PoseLandmarker.createFromOptions(await fileset(), { baseOptions: model('pose_landmarker_lite.task'), numPoses: 1 }))
const face = () => once<FaceLandmarker>('face', async () => (await lib()).FaceLandmarker.createFromOptions(await fileset(), { baseOptions: model('face_landmarker.task'), numFaces: 1 }))

const jobs = {
  async segment({ image, x, y }: { image: ImageBitmap; x: number; y: number }) {
    const s = await segmenter()
    let mask: Uint8Array = new Uint8Array(), w = 0, h = 0
    s.segment(image, { keypoint: { x, y } }, (r) => {
      const m = r.confidenceMasks!.at(-1)!, f = m.getAsFloat32Array()
      w = m.width; h = m.height
      mask = new Uint8Array(f.length)
      // Steepen the edge so garments look cut rather than faded.
      for (let i = 0; i < f.length; i++) mask[i] = Math.max(0, Math.min(255, (f[i]! - 0.35) * 850))
    })
    return { mask: cleanMask(mask, w, h, x, y), w, h }
  },
  async classify({ image }: { image: ImageBitmap }) {
    const r = (await classifier()).classify(image)
    return r.classifications[0]?.categories.map((c) => ({ label: c.categoryName || c.displayName, score: c.score })) ?? []
  },
  async pose({ image }: { image: ImageBitmap }) {
    return (await pose()).detect(image).landmarks[0]?.map((p) => ({ x: p.x, y: p.y, v: p.visibility })) ?? null
  },
  async face({ image }: { image: ImageBitmap }) {
    return (await face()).detect(image).faceLandmarks[0]?.map((p) => ({ x: p.x, y: p.y })) ?? null
  },
}
export type Jobs = typeof jobs
interface Job { id: number; job: keyof Jobs; args: never }
// One at a time: MediaPipe tasks must not be created concurrently, and phones should not run two models at once.
let queue: Promise<void> = Promise.resolve()
self.onmessage = (e: MessageEvent<Job>) => { queue = queue.then(() => handle(e.data)) }
async function handle({ id, job, args }: Job) {
  try { self.postMessage({ id, ok: await (jobs[job] as (a: never) => Promise<unknown>)(args) }) }
  catch (err) { self.postMessage({ id, error: String(err) }) }
  finally { (args as { image?: ImageBitmap }).image?.close() }
}

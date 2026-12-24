/** Shared by the service worker rules and the page, so both read and write the same cache. Change it when a model or the runtime changes. */
export const TOOLS_CACHE = 'photo-tools-0.10.35'
const RUNTIME = ['wasm/vision_wasm_module_internal.js', 'wasm/vision_wasm_module_internal.wasm']
export const CUTOUT_FILES = [...RUNTIME, 'models/magic_touch.tflite', 'models/efficientnet_lite0.tflite']
export const TOOL_FILES = [...CUTOUT_FILES, 'models/pose_landmarker_lite.task', 'models/face_landmarker.task']

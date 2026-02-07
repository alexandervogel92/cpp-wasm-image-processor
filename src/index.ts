export type DataProcessorFilter = 'grayscale' | 'edge' | 'denoise'

interface WasmExports {
  memory: WebAssembly.Memory
  __heap_base?: WebAssembly.Global | number
  grayscale_inplace: (ptr: number, length: number) => void
  edge_detect: (inputPtr: number, outputPtr: number, width: number, height: number) => void
  denoise: (inputPtr: number, outputPtr: number, width: number, height: number) => void
}

export interface DataProcessor {
  applyFilter: (filter: DataProcessorFilter, imageData: ImageData) => ImageData
}

export const DEFAULT_LIMITS = {
  acceptedTypes: ['image/png', 'image/jpeg'],
  maxFileBytes: 8 * 1024 * 1024,
  maxPixels: 12_000_000,
}

export type ValidationError = 'type' | 'size' | 'dimensions' | 'decode'

export interface ValidationResult {
  ok: boolean
  error?: ValidationError
}

const PAGE_SIZE = 65536
const DEFAULT_WASM_URL = new URL('../wasm/data-processor.wasm', import.meta.url)
let processorPromise: Promise<DataProcessor> | null = null

export function validateImageFile (file: File, limits = DEFAULT_LIMITS): ValidationResult {
  if (!limits.acceptedTypes.includes(file.type)) {
    return { ok: false, error: 'type' }
  }
  if (file.size > limits.maxFileBytes) {
    return { ok: false, error: 'size' }
  }
  return { ok: true }
}

export async function decodeImageFile (file: File, limits = DEFAULT_LIMITS) {
  const validation = validateImageFile(file, limits)
  if (!validation.ok) return { ...validation, image: null as null }

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.width * image.height > limits.maxPixels) {
      return { ok: false, error: 'dimensions' as ValidationError, image: null as null }
    }
    return { ok: true, image }
  } catch {
    return { ok: false, error: 'decode' as ValidationError, image: null as null }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function getDataProcessor () {
  if (!processorPromise) {
    processorPromise = createDataProcessor()
  }
  return processorPromise
}

export async function createDataProcessor (wasmSource: RequestInfo | URL = DEFAULT_WASM_URL) {
  const response = await fetch(wasmSource)
  if (!response.ok) {
    throw new Error(`Failed to load wasm: ${response.status}`)
  }
  const bytes = await response.arrayBuffer()
  const { instance } = await WebAssembly.instantiate(bytes, {})
  const exports = instance.exports as unknown as WasmExports

  if (!exports.memory || !exports.grayscale_inplace || !exports.edge_detect || !exports.denoise) {
    throw new Error('WebAssembly exports are missing required functions.')
  }

  const memory = exports.memory
  const heapBase = resolveHeapBase(exports)

  return {
    applyFilter (filter: DataProcessorFilter, imageData: ImageData) {
      const { width, height } = imageData
      const length = imageData.data.length
      const inputPtr = heapBase
      const outputPtr = heapBase + length
      const requiredBytes = outputPtr + length

      ensureCapacity(memory, requiredBytes)

      const view = new Uint8Array(memory.buffer)
      view.set(imageData.data, inputPtr)

      switch (filter) {
        case 'grayscale':
          exports.grayscale_inplace(inputPtr, length)
          return buildImageData(view, inputPtr, length, width, height)
        case 'edge':
          exports.edge_detect(inputPtr, outputPtr, width, height)
          return buildImageData(view, outputPtr, length, width, height)
        case 'denoise':
          exports.denoise(inputPtr, outputPtr, width, height)
          return buildImageData(view, outputPtr, length, width, height)
        default:
          return imageData
      }
    },
  }
}

function resolveHeapBase (exports: WasmExports) {
  const heapBase = exports.__heap_base
  if (typeof heapBase === 'number') return heapBase
  if (heapBase && typeof heapBase === 'object' && 'value' in heapBase) {
    return Number(heapBase.value)
  }
  return 0
}

function ensureCapacity (memory: WebAssembly.Memory, minBytes: number) {
  const currentBytes = memory.buffer.byteLength
  if (currentBytes >= minBytes) return
  const additionalPages = Math.ceil((minBytes - currentBytes) / PAGE_SIZE)
  memory.grow(additionalPages)
}

function buildImageData (
  view: Uint8Array,
  start: number,
  length: number,
  width: number,
  height: number,
) {
  const result = new Uint8ClampedArray(length)
  result.set(view.subarray(start, start + length))
  return new ImageData(result, width, height)
}

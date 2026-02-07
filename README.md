# High-Performance Data Processor (Wasm)

Browser-side image filters written in C++ and compiled to WebAssembly. The loader is small and framework-agnostic, and this module powers the Data Process demo in my portfolio.

## Structure

- `cpp/` C++ source + Makefile
- `wasm/` built `data-processor.wasm`
- `src/` TypeScript loader + minimal API
- `docs/` architecture notes

## Build the Wasm

Requires Emscripten (`emcc`) or a Clang + wasm-ld toolchain.

```bash
cd cpp
make
```

This writes the output to `wasm/data-processor.wasm`.

### Emscripten-only build

```bash
emcc processor.cpp -O3 -std=c++17 \
  -s STANDALONE_WASM=1 \
  -s ERROR_ON_UNDEFINED_SYMBOLS=0 \
  -s EXPORTED_FUNCTIONS="['_grayscale_inplace','_edge_detect','_denoise']" \
  -o ../wasm/data-processor.wasm
```

## Usage

```ts
import { getDataProcessor } from './src/index'

const processor = await getDataProcessor()
const output = processor.applyFilter('grayscale', imageData)
```

If you need to load the wasm from a custom URL (CDN, different build setup):

```ts
import { createDataProcessor } from './src/index'

const processor = await createDataProcessor('/assets/data-processor.wasm')
```

## Safety helpers (PNG + JPEG only)

This project intentionally limits user uploads to PNG and JPEG for predictable decoding.

```ts
import { decodeImageFile } from './src/index'

const result = await decodeImageFile(file)
if (!result.ok || !result.image) {
  // result.error: 'type' | 'size' | 'dimensions' | 'decode'
  return
}
```

## Exported Wasm functions

- `grayscale_inplace(uint8_t* data, int length)`
- `edge_detect(const uint8_t* input, uint8_t* output, int width, int height)`
- `denoise(const uint8_t* input, uint8_t* output, int width, int height)`

The loader allocates linear memory, copies RGBA pixels in, runs a filter, and reads the result back as `ImageData`.

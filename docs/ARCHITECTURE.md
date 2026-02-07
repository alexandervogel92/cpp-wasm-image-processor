# Architecture Notes

## Data Flow

1. The loader fetches `data-processor.wasm` and instantiates it.
2. `ImageData` RGBA bytes are copied into linear memory.
3. A filter runs in-place or writes to a second buffer.
4. The output bytes are copied back into a new `ImageData` instance.

## Memory Layout

The loader uses `__heap_base` to avoid clobbering static data. Input and output buffers are placed back-to-back, and memory grows if needed.

## Why WebAssembly

- Deterministic performance for pixel-heavy work.
- C++ filter implementations are easy to optimize.
- The JS bridge stays small and portable.

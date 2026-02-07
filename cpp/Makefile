WASM_OUT := ../wasm/data-processor.wasm
SRC := processor.cpp

EMCC := $(shell command -v emcc 2>/dev/null)

CFLAGS := -O3 -std=c++17 -fno-exceptions -fno-rtti

.PHONY: build clean

ifeq ($(EMCC),)
build:
	@mkdir -p $(dir $(WASM_OUT))
	clang++ --target=wasm32 $(CFLAGS) -nostdlib \
		-Wl,--no-entry \
		-Wl,--export=grayscale_inplace \
		-Wl,--export=edge_detect \
		-Wl,--export=denoise \
		-Wl,--export=__heap_base \
		-Wl,--export-memory \
		-Wl,--strip-all \
		-o $(WASM_OUT) $(SRC)
else
build:
	@mkdir -p $(dir $(WASM_OUT))
	emcc $(SRC) $(CFLAGS) \
		-s STANDALONE_WASM=1 \
		-s ERROR_ON_UNDEFINED_SYMBOLS=0 \
		-s EXPORTED_FUNCTIONS="['_grayscale_inplace','_edge_detect','_denoise']" \
		-o $(WASM_OUT)
endif

clean:
	rm -f $(WASM_OUT)

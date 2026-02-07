#include <stdint.h>

static inline uint8_t clamp_u8(int value) {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return static_cast<uint8_t>(value);
}

static inline uint8_t luma(uint8_t r, uint8_t g, uint8_t b) {
  // Integer approximation of 0.299r + 0.587g + 0.114b
  return static_cast<uint8_t>((r * 77 + g * 150 + b * 29) >> 8);
}

extern "C" {
  void grayscale_inplace(uint8_t* data, int length) {
    for (int i = 0; i < length; i += 4) {
      uint8_t gray = luma(data[i], data[i + 1], data[i + 2]);
      data[i] = gray;
      data[i + 1] = gray;
      data[i + 2] = gray;
    }
  }

  void edge_detect(const uint8_t* input, uint8_t* output, int width, int height) {
    if (width <= 2 || height <= 2) {
      int length = width * height * 4;
      for (int i = 0; i < length; ++i) {
        output[i] = input[i];
      }
      return;
    }

    int stride = width * 4;

    for (int y = 0; y < height; ++y) {
      for (int x = 0; x < width; ++x) {
        int idx = y * stride + x * 4;

        if (x == 0 || y == 0 || x == width - 1 || y == height - 1) {
          output[idx] = 0;
          output[idx + 1] = 0;
          output[idx + 2] = 0;
          output[idx + 3] = input[idx + 3];
          continue;
        }

        int idx00 = (y - 1) * stride + (x - 1) * 4;
        int idx01 = (y - 1) * stride + x * 4;
        int idx02 = (y - 1) * stride + (x + 1) * 4;
        int idx10 = y * stride + (x - 1) * 4;
        int idx12 = y * stride + (x + 1) * 4;
        int idx20 = (y + 1) * stride + (x - 1) * 4;
        int idx21 = (y + 1) * stride + x * 4;
        int idx22 = (y + 1) * stride + (x + 1) * 4;

        int g00 = luma(input[idx00], input[idx00 + 1], input[idx00 + 2]);
        int g01 = luma(input[idx01], input[idx01 + 1], input[idx01 + 2]);
        int g02 = luma(input[idx02], input[idx02 + 1], input[idx02 + 2]);
        int g10 = luma(input[idx10], input[idx10 + 1], input[idx10 + 2]);
        int g12 = luma(input[idx12], input[idx12 + 1], input[idx12 + 2]);
        int g20 = luma(input[idx20], input[idx20 + 1], input[idx20 + 2]);
        int g21 = luma(input[idx21], input[idx21 + 1], input[idx21 + 2]);
        int g22 = luma(input[idx22], input[idx22 + 1], input[idx22 + 2]);

        int gx = (-1 * g00) + (1 * g02) + (-2 * g10) + (2 * g12) + (-1 * g20) + (1 * g22);
        int gy = (-1 * g00) + (-2 * g01) + (-1 * g02) + (1 * g20) + (2 * g21) + (1 * g22);

        int magnitude = (gx < 0 ? -gx : gx) + (gy < 0 ? -gy : gy);
        uint8_t edge = clamp_u8(magnitude);

        output[idx] = edge;
        output[idx + 1] = edge;
        output[idx + 2] = edge;
        output[idx + 3] = input[idx + 3];
      }
    }
  }

  void denoise(const uint8_t* input, uint8_t* output, int width, int height) {
    int stride = width * 4;

    for (int y = 0; y < height; ++y) {
      for (int x = 0; x < width; ++x) {
        int sumR = 0;
        int sumG = 0;
        int sumB = 0;
        int sumA = 0;
        int count = 0;

        for (int ky = -1; ky <= 1; ++ky) {
          int ny = y + ky;
          if (ny < 0 || ny >= height) {
            continue;
          }
          for (int kx = -1; kx <= 1; ++kx) {
            int nx = x + kx;
            if (nx < 0 || nx >= width) {
              continue;
            }
            int nidx = ny * stride + nx * 4;
            sumR += input[nidx];
            sumG += input[nidx + 1];
            sumB += input[nidx + 2];
            sumA += input[nidx + 3];
            ++count;
          }
        }

        int idx = y * stride + x * 4;
        output[idx] = static_cast<uint8_t>(sumR / count);
        output[idx + 1] = static_cast<uint8_t>(sumG / count);
        output[idx + 2] = static_cast<uint8_t>(sumB / count);
        output[idx + 3] = static_cast<uint8_t>(sumA / count);
      }
    }
  }
}

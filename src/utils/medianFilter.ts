export type ColorMode = 'grayscale' | 'rgb';

export interface FilterOptions {
  noisePct: number; // 0..90
  smfKernel: 3 | 5 | 7 | 9;
  amfSmax: 5 | 7 | 9 | 11;
  seed: number;
  colorMode: ColorMode;
}

export interface ChannelMetrics {
  mse: number;
  psnr: number;
}

export interface AmfDiagnostics {
  preservedPixelsPct: number;
  replacedPixelsPct: number;
  expandedWindowPct: number;
  avgWindowSize: number;
}

export interface FilterComparisonResult {
  width: number;
  height: number;
  colorMode: ColorMode;
  rgba: {
    original: Uint8ClampedArray;
    noisy: Uint8ClampedArray;
    smf: Uint8ClampedArray;
    amf: Uint8ClampedArray;
  };
  metrics: {
    noisy: ChannelMetrics;
    smf: ChannelMetrics & { timeMs: number; label: string };
    amf: ChannelMetrics & { timeMs: number; label: string; diagnostics: AmfDiagnostics };
  };
}

/**
 * Deterministic PRNG (Mulberry32) so identical seeds produce reproducible noise.
 */
export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Convert RGBA buffer to 8-bit grayscale matching OpenCV BGR2GRAY luminance weights.
 */
export function rgbaToGrayscale(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const len = width * height;
  const gray = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    const idx = i * 4;
    const r = rgba[idx];
    const g = rgba[idx + 1];
    const b = rgba[idx + 2];
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * Convert 8-bit grayscale buffer back to RGBA with full alpha.
 */
export function grayscaleToRgba(gray: Uint8Array): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0; i < gray.length; i++) {
    const v = gray[i];
    const idx = i * 4;
    rgba[idx] = v;
    rgba[idx + 1] = v;
    rgba[idx + 2] = v;
    rgba[idx + 3] = 255;
  }
  return rgba;
}

/**
 * Pad a single-channel 2D image using replicated edge borders (matches np.pad(..., mode='edge')).
 */
export function padEdge(
  src: Uint8Array,
  width: number,
  height: number,
  pad: number
): { padded: Uint8Array; pWidth: number; pHeight: number } {
  const pWidth = width + 2 * pad;
  const pHeight = height + 2 * pad;
  const padded = new Uint8Array(pWidth * pHeight);

  for (let py = 0; py < pHeight; py++) {
    const sy = py < pad ? 0 : py >= pad + height ? height - 1 : py - pad;
    const srcRowOffset = sy * width;
    const dstRowOffset = py * pWidth;
    for (let px = 0; px < pWidth; px++) {
      const sx = px < pad ? 0 : px >= pad + width ? width - 1 : px - pad;
      padded[dstRowOffset + px] = src[srcRowOffset + sx];
    }
  }

  return { padded, pWidth, pHeight };
}

/**
 * Add Salt (255) & Pepper (0) impulse noise to a grayscale channel.
 */
export function addSaltPepperNoise(
  src: Uint8Array,
  amount: number,
  seed: number
): Uint8Array {
  const clampedAmount = Math.max(0, Math.min(1, amount));
  const out = new Uint8Array(src);
  if (clampedAmount === 0) return out;

  const rng = createSeededRng(seed);
  const saltThreshold = clampedAmount * 0.5;

  for (let i = 0; i < out.length; i++) {
    const r = rng();
    if (r < saltThreshold) {
      out[i] = 255;
    } else if (r < clampedAmount) {
      out[i] = 0;
    }
  }
  return out;
}

/**
 * Standard Median Filter using a sliding 256-bin column histogram (Huang's optimization).
 */
export function standardMedianFilter(
  src: Uint8Array,
  width: number,
  height: number,
  kernelSize: number
): Uint8Array {
  const k = kernelSize % 2 === 0 ? kernelSize + 1 : kernelSize;
  const half = k >> 1;
  const targetRank = (k * k) >> 1;
  const { padded, pWidth } = padEdge(src, width, height, half);
  const out = new Uint8Array(width * height);
  const hist = new Int32Array(256);

  for (let y = 0; y < height; y++) {
    hist.fill(0);
    // Initialize histogram for x = 0 window
    for (let dy = 0; dy < k; dy++) {
      const rowOffset = (y + dy) * pWidth;
      for (let dx = 0; dx < k; dx++) {
        hist[padded[rowOffset + dx]]++;
      }
    }

    for (let x = 0; x < width; x++) {
      if (x > 0) {
        const removeCol = x - 1;
        const addCol = x + k - 1;
        for (let dy = 0; dy < k; dy++) {
          const rowOffset = (y + dy) * pWidth;
          hist[padded[rowOffset + removeCol]]--;
          hist[padded[rowOffset + addCol]]++;
        }
      }

      let count = 0;
      let median = 0;
      for (let v = 0; v < 256; v++) {
        count += hist[v];
        if (count > targetRank) {
          median = v;
          break;
        }
      }
      out[y * width + x] = median;
    }
  }

  return out;
}

/**
 * Adaptive Median Filter (Gonzalez & Woods, Stage A / Stage B).
 * Uses incremental ring histogram expansion from 3x3 up to Smax x Smax.
 */
export function adaptiveMedianFilter(
  src: Uint8Array,
  width: number,
  height: number,
  sMax = 7
): { output: Uint8Array; diagnostics: AmfDiagnostics } {
  const maxKernel = sMax % 2 === 0 ? sMax + 1 : sMax;
  const maxHalf = maxKernel >> 1;
  const { padded, pWidth } = padEdge(src, width, height, maxHalf);
  const output = new Uint8Array(width * height);
  const hist = new Int32Array(256);

  let preservedCount = 0;
  let expandedCount = 0;
  let windowSum = 0;

  for (let y = 0; y < height; y++) {
    const py = y + maxHalf;
    for (let x = 0; x < width; x++) {
      const px = x + maxHalf;
      const zxy = padded[py * pWidth + px];

      hist.fill(0);
      let zMin = 255;
      let zMax = 0;

      // Initial 3x3 window
      for (let dy = -1; dy <= 1; dy++) {
        const rowOffset = (py + dy) * pWidth;
        for (let dx = -1; dx <= 1; dx++) {
          const val = padded[rowOffset + px + dx];
          hist[val]++;
          if (val < zMin) zMin = val;
          if (val > zMax) zMax = val;
        }
      }

      let windowSize = 3;
      let half = 1;
      let resolved = zxy;

      while (true) {
        const total = windowSize * windowSize;
        const targetRank = total >> 1;
        let acc = 0;
        let zMed = zMin;
        for (let v = zMin; v <= zMax; v++) {
          const c = hist[v];
          if (c > 0) {
            acc += c;
            if (acc > targetRank) {
              zMed = v;
              break;
            }
          }
        }

        // Stage A: Check if median is not impulse noise (Zmin < Zmed < Zmax)
        if (zMed > zMin && zMed < zMax) {
          // Stage B: Check if center pixel is clean (Zmin < Zxy < Zmax)
          if (zxy > zMin && zxy < zMax) {
            resolved = zxy;
            preservedCount++;
          } else {
            resolved = zMed;
          }
          break;
        }

        windowSize += 2;
        if (windowSize > maxKernel) {
          resolved = zMed;
          windowSize = maxKernel;
          break;
        }

        // Expand window by adding the outer perimeter ring
        half += 1;
        const topOffset = (py - half) * pWidth;
        const botOffset = (py + half) * pWidth;
        for (let dx = -half; dx <= half; dx++) {
          const vTop = padded[topOffset + px + dx];
          hist[vTop]++;
          if (vTop < zMin) zMin = vTop;
          if (vTop > zMax) zMax = vTop;

          const vBot = padded[botOffset + px + dx];
          hist[vBot]++;
          if (vBot < zMin) zMin = vBot;
          if (vBot > zMax) zMax = vBot;
        }
        for (let dy = -half + 1; dy <= half - 1; dy++) {
          const rowOffset = (py + dy) * pWidth;
          const vLeft = padded[rowOffset + px - half];
          hist[vLeft]++;
          if (vLeft < zMin) zMin = vLeft;
          if (vLeft > zMax) zMax = vLeft;

          const vRight = padded[rowOffset + px + half];
          hist[vRight]++;
          if (vRight < zMin) zMin = vRight;
          if (vRight > zMax) zMax = vRight;
        }
      }

      if (windowSize > 3) expandedCount++;
      windowSum += windowSize;
      output[y * width + x] = resolved;
    }
  }

  const totalPixels = width * height;
  const preservedPixelsPct = totalPixels > 0 ? (preservedCount / totalPixels) * 100 : 0;
  const replacedPixelsPct = 100 - preservedPixelsPct;
  const expandedWindowPct = totalPixels > 0 ? (expandedCount / totalPixels) * 100 : 0;
  const avgWindowSize = totalPixels > 0 ? windowSum / totalPixels : 3;

  return {
    output,
    diagnostics: {
      preservedPixelsPct,
      replacedPixelsPct,
      expandedWindowPct,
      avgWindowSize,
    },
  };
}

/**
 * Calculate MSE and PSNR (dB) between original and processed single-channel buffers.
 */
export function calculateMetrics(original: Uint8Array, processed: Uint8Array): ChannelMetrics {
  const n = original.length;
  if (n === 0) return { mse: 0, psnr: Infinity };

  let sqErr = 0;
  for (let i = 0; i < n; i++) {
    const diff = original[i] - processed[i];
    sqErr += diff * diff;
  }
  const mse = sqErr / n;
  const psnr = mse === 0 ? 99.99 : 10 * Math.log10((255 * 255) / mse);
  return { mse, psnr };
}

/**
 * Calculate MSE and PSNR across RGB channels (3 channels).
 */
export function calculateRgbMetrics(
  origChannels: [Uint8Array, Uint8Array, Uint8Array],
  procChannels: [Uint8Array, Uint8Array, Uint8Array]
): ChannelMetrics {
  const n = origChannels[0].length;
  if (n === 0) return { mse: 0, psnr: Infinity };

  let sqErr = 0;
  for (let c = 0; c < 3; c++) {
    const o = origChannels[c];
    const p = procChannels[c];
    for (let i = 0; i < n; i++) {
      const diff = o[i] - p[i];
      sqErr += diff * diff;
    }
  }
  const mse = sqErr / (n * 3);
  const psnr = mse === 0 ? 99.99 : 10 * Math.log10((255 * 255) / mse);
  return { mse, psnr };
}

/**
 * Full real-time comparison pipeline for Grayscale or RGB images.
 */
export function runFilterComparison(
  sourceRgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: FilterOptions
): FilterComparisonResult {
  const amount = options.noisePct / 100;

  if (options.colorMode === 'grayscale') {
    const gray = rgbaToGrayscale(sourceRgba, width, height);
    const noisy = addSaltPepperNoise(gray, amount, options.seed);
    const noisyMetrics = calculateMetrics(gray, noisy);

    const t0 = performance.now();
    const smf = standardMedianFilter(noisy, width, height, options.smfKernel);
    const smfTime = performance.now() - t0;
    const smfMetrics = calculateMetrics(gray, smf);

    const t1 = performance.now();
    const amfRes = adaptiveMedianFilter(noisy, width, height, options.amfSmax);
    const amfTime = performance.now() - t1;
    const amfMetrics = calculateMetrics(gray, amfRes.output);

    return {
      width,
      height,
      colorMode: 'grayscale',
      rgba: {
        original: grayscaleToRgba(gray),
        noisy: grayscaleToRgba(noisy),
        smf: grayscaleToRgba(smf),
        amf: grayscaleToRgba(amfRes.output),
      },
      metrics: {
        noisy: noisyMetrics,
        smf: {
          ...smfMetrics,
          timeMs: smfTime,
          label: `SMF ${options.smfKernel}×${options.smfKernel}`,
        },
        amf: {
          ...amfMetrics,
          timeMs: amfTime,
          label: `AMF (Smax=${options.amfSmax})`,
          diagnostics: amfRes.diagnostics,
        },
      },
    };
  }

  // RGB Color mode: split channels, apply synchronized salt & pepper impulse noise, denoise each channel
  const len = width * height;
  const r = new Uint8Array(len);
  const g = new Uint8Array(len);
  const b = new Uint8Array(len);
  const origRgba = new Uint8ClampedArray(len * 4);

  for (let i = 0; i < len; i++) {
    const idx = i * 4;
    r[i] = sourceRgba[idx];
    g[i] = sourceRgba[idx + 1];
    b[i] = sourceRgba[idx + 2];
    origRgba[idx] = r[i];
    origRgba[idx + 1] = g[i];
    origRgba[idx + 2] = b[i];
    origRgba[idx + 3] = 255;
  }

  const noisyR = new Uint8Array(r);
  const noisyG = new Uint8Array(g);
  const noisyB = new Uint8Array(b);
  const rng = createSeededRng(options.seed);
  const clampedAmount = Math.max(0, Math.min(1, amount));
  const saltThresh = clampedAmount * 0.5;

  for (let i = 0; i < len; i++) {
    const rnd = rng();
    if (rnd < saltThresh) {
      noisyR[i] = 255;
      noisyG[i] = 255;
      noisyB[i] = 255;
    } else if (rnd < clampedAmount) {
      noisyR[i] = 0;
      noisyG[i] = 0;
      noisyB[i] = 0;
    }
  }

  const noisyMetrics = calculateRgbMetrics([r, g, b], [noisyR, noisyG, noisyB]);

  const t0 = performance.now();
  const smfR = standardMedianFilter(noisyR, width, height, options.smfKernel);
  const smfG = standardMedianFilter(noisyG, width, height, options.smfKernel);
  const smfB = standardMedianFilter(noisyB, width, height, options.smfKernel);
  const smfTime = performance.now() - t0;
  const smfMetrics = calculateRgbMetrics([r, g, b], [smfR, smfG, smfB]);

  const t1 = performance.now();
  const amfR = adaptiveMedianFilter(noisyR, width, height, options.amfSmax);
  const amfG = adaptiveMedianFilter(noisyG, width, height, options.amfSmax);
  const amfB = adaptiveMedianFilter(noisyB, width, height, options.amfSmax);
  const amfTime = performance.now() - t1;
  const amfMetrics = calculateRgbMetrics([r, g, b], [amfR.output, amfG.output, amfB.output]);

  const packRgb = (cR: Uint8Array, cG: Uint8Array, cB: Uint8Array): Uint8ClampedArray => {
    const out = new Uint8ClampedArray(len * 4);
    for (let i = 0; i < len; i++) {
      const idx = i * 4;
      out[idx] = cR[i];
      out[idx + 1] = cG[i];
      out[idx + 2] = cB[i];
      out[idx + 3] = 255;
    }
    return out;
  };

  return {
    width,
    height,
    colorMode: 'rgb',
    rgba: {
      original: origRgba,
      noisy: packRgb(noisyR, noisyG, noisyB),
      smf: packRgb(smfR, smfG, smfB),
      amf: packRgb(amfR.output, amfG.output, amfB.output),
    },
    metrics: {
      noisy: noisyMetrics,
      smf: {
        ...smfMetrics,
        timeMs: smfTime,
        label: `SMF ${options.smfKernel}×${options.smfKernel}`,
      },
      amf: {
        ...amfMetrics,
        timeMs: amfTime,
        label: `AMF (Smax=${options.amfSmax})`,
        diagnostics: {
          preservedPixelsPct:
            (amfR.diagnostics.preservedPixelsPct +
              amfG.diagnostics.preservedPixelsPct +
              amfB.diagnostics.preservedPixelsPct) /
            3,
          replacedPixelsPct:
            (amfR.diagnostics.replacedPixelsPct +
              amfG.diagnostics.replacedPixelsPct +
              amfB.diagnostics.replacedPixelsPct) /
            3,
          expandedWindowPct:
            (amfR.diagnostics.expandedWindowPct +
              amfG.diagnostics.expandedWindowPct +
              amfB.diagnostics.expandedWindowPct) /
            3,
          avgWindowSize:
            (amfR.diagnostics.avgWindowSize +
              amfG.diagnostics.avgWindowSize +
              amfB.diagnostics.avgWindowSize) /
            3,
        },
      },
    },
  };
}

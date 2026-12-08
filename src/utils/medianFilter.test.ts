import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptiveMedianFilter,
  addSaltPepperNoise,
  calculateMetrics,
  rgbaToGrayscale,
  runFilterComparison,
  standardMedianFilter,
} from './medianFilter';

function makeGradientImage(w: number, h: number): Uint8Array {
  const img = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Smooth interior intensities [40..215] so impulses (0 / 255) are distinguishable
      img[y * w + x] = 40 + Math.round(((x + y) / (w + h - 2)) * 175);
    }
  }
  return img;
}

test('addSaltPepperNoise is deterministic with the same seed and respects noise ratio', () => {
  const clean = new Uint8Array(1000).fill(128);
  const noisyA = addSaltPepperNoise(clean, 0.3, 42);
  const noisyB = addSaltPepperNoise(clean, 0.3, 42);
  const noisyC = addSaltPepperNoise(clean, 0.3, 99);

  assert.deepEqual(noisyA, noisyB);
  assert.notDeepEqual(noisyA, noisyC);

  let corrupted = 0;
  for (let i = 0; i < noisyA.length; i++) {
    if (noisyA[i] === 0 || noisyA[i] === 255) corrupted++;
  }
  assert.ok(corrupted > 220 && corrupted < 380, `Expected ~300 corrupted pixels, got ${corrupted}`);
});

test('adaptiveMedianFilter preserves clean pixels and removes single impulse spikes', () => {
  const w = 15;
  const h = 15;
  const clean = makeGradientImage(w, h);
  const corrupted = new Uint8Array(clean);
  // Corrupt center pixel with salt (255) and another with pepper (0)
  corrupted[7 * w + 7] = 255;
  corrupted[3 * w + 10] = 0;

  const { output, diagnostics } = adaptiveMedianFilter(corrupted, w, h, 7);

  // Clean interior pixel (e.g., 5,5) must be preserved identically by Stage B
  assert.equal(output[5 * w + 5], clean[5 * w + 5]);
  // Corrupted pixels must no longer be 0 or 255
  assert.notEqual(output[7 * w + 7], 255);
  assert.notEqual(output[3 * w + 10], 0);
  assert.ok(Math.abs(output[7 * w + 7] - clean[7 * w + 7]) <= 15);
  assert.ok(diagnostics.preservedPixelsPct > 50);
});

test('AMF outperforms SMF 3x3 in PSNR at 40% salt-and-pepper noise', () => {
  const w = 48;
  const h = 48;
  const clean = makeGradientImage(w, h);
  const noisy = addSaltPepperNoise(clean, 0.4, 42);

  const smf = standardMedianFilter(noisy, w, h, 3);
  const { output: amf } = adaptiveMedianFilter(noisy, w, h, 7);

  const smfMetrics = calculateMetrics(clean, smf);
  const amfMetrics = calculateMetrics(clean, amf);

  assert.ok(
    amfMetrics.psnr > smfMetrics.psnr,
    `Expected AMF PSNR (${amfMetrics.psnr.toFixed(2)}) > SMF PSNR (${smfMetrics.psnr.toFixed(2)})`
  );
  assert.ok(amfMetrics.mse < smfMetrics.mse);
});

test('runFilterComparison handles both grayscale and RGB modes cleanly', () => {
  const w = 32;
  const h = 32;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = 80 + (i % 100);
    rgba[i * 4 + 1] = 110 + (i % 80);
    rgba[i * 4 + 2] = 60 + (i % 120);
    rgba[i * 4 + 3] = 255;
  }

  const grayRes = runFilterComparison(rgba, w, h, {
    noisePct: 25,
    smfKernel: 3,
    amfSmax: 7,
    seed: 42,
    colorMode: 'grayscale',
  });
  assert.equal(grayRes.rgba.amf.length, w * h * 4);
  assert.ok(grayRes.metrics.amf.psnr > grayRes.metrics.noisy.psnr);

  const rgbRes = runFilterComparison(rgba, w, h, {
    noisePct: 25,
    smfKernel: 3,
    amfSmax: 7,
    seed: 42,
    colorMode: 'rgb',
  });
  assert.equal(rgbRes.rgba.amf.length, w * h * 4);
  assert.ok(rgbRes.metrics.amf.psnr > rgbRes.metrics.noisy.psnr);
});

test('rgbaToGrayscale matches standard luminance formula', () => {
  const rgba = new Uint8ClampedArray([100, 150, 200, 255]);
  const gray = rgbaToGrayscale(rgba, 1, 1);
  assert.equal(gray[0], Math.round(0.299 * 100 + 0.587 * 150 + 0.114 * 200));
});

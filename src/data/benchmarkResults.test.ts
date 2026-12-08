import test from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK_ROWS, computeBenchmarkSummary } from './benchmarkResults';

test('benchmark summary aggregates 40% high-noise PSNR advantage for AMF', () => {
  assert.equal(BENCHMARK_ROWS.length, 16);
  const summary = computeBenchmarkSummary();
  const smf = summary.find((s) => s.method === 'SMF 3x3');
  const amf = summary.find((s) => s.method === 'AMF');

  assert.ok(smf && amf);
  assert.ok(amf.psnr40 > smf.psnr40 + 6, 'AMF should beat SMF by >6 dB at 40% noise');
  assert.ok(amf.avgMse < smf.avgMse, 'AMF should have lower average MSE than SMF');
  assert.ok(smf.avgTimeMs < amf.avgTimeMs, 'SMF should be faster than AMF');
});

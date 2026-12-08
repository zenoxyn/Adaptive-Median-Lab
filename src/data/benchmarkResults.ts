export interface DatasetSample {
  id: 'lenna' | 'cameraman' | 'mri_brain' | 'fingerprint';
  name: string;
  src: string;
  dimensions: string;
  description: string;
}

export const DATASET_SAMPLES: DatasetSample[] = [
  {
    id: 'lenna',
    name: 'Lenna',
    src: '/dataset/lenna.png',
    dimensions: '512 × 512',
    description: 'Potret standar uji detail halus dan tekstur gradasi.',
  },
  {
    id: 'cameraman',
    name: 'Cameraman',
    src: '/dataset/cameraman.png',
    dimensions: '256 × 256',
    description: 'Citra kontras tinggi dengan tepi tajam gedung dan tripod.',
  },
  {
    id: 'mri_brain',
    name: 'MRI Brain',
    src: '/dataset/mri_brain.png',
    dimensions: '256 × 256',
    description: 'Citra medis neurologis untuk menguji presisi tepi jaringan.',
  },
  {
    id: 'fingerprint',
    name: 'Fingerprint',
    src: '/dataset/fingerprint.png',
    dimensions: '96 × 103',
    description: 'Pola garis halus berfrekuensi tinggi (uji ekstrem noise).',
  },
];

export interface BenchmarkRow {
  image: string;
  noisePct: number;
  method: 'SMF 3x3' | 'AMF';
  mse: number;
  psnr: number;
  timeMs: number;
}

/**
 * Exact batch benchmark rows from output/results.csv in zenoxyn/adaptive-median-filter
 */
export const BENCHMARK_ROWS: BenchmarkRow[] = [
  { image: 'Lenna', noisePct: 20, method: 'SMF 3x3', mse: 81.727, psnr: 29.0071, timeMs: 0.0689 },
  { image: 'Lenna', noisePct: 20, method: 'AMF', mse: 46.7172, psnr: 31.436, timeMs: 3800.4313 },
  { image: 'Lenna', noisePct: 40, method: 'SMF 3x3', mse: 802.4276, psnr: 19.0867, timeMs: 0.072 },
  { image: 'Lenna', noisePct: 40, method: 'AMF', mse: 80.0325, psnr: 29.0981, timeMs: 3806.1113 },
  { image: 'Fingerprint', noisePct: 20, method: 'SMF 3x3', mse: 5878.1479, psnr: 10.4384, timeMs: 0.016 },
  { image: 'Fingerprint', noisePct: 20, method: 'AMF', mse: 5936.473, psnr: 10.3955, timeMs: 197.0456 },
  { image: 'Fingerprint', noisePct: 40, method: 'SMF 3x3', mse: 8529.1808, psnr: 8.8217, timeMs: 0.0193 },
  { image: 'Fingerprint', noisePct: 40, method: 'AMF', mse: 7714.1011, psnr: 9.258, timeMs: 206.7595 },
  { image: 'MRI Brain', noisePct: 20, method: 'SMF 3x3', mse: 90.737, psnr: 28.553, timeMs: 0.0253 },
  { image: 'MRI Brain', noisePct: 20, method: 'AMF', mse: 49.3228, psnr: 31.2003, timeMs: 1553.8363 },
  { image: 'MRI Brain', noisePct: 40, method: 'SMF 3x3', mse: 1136.6083, psnr: 17.5747, timeMs: 0.0315 },
  { image: 'MRI Brain', noisePct: 40, method: 'AMF', mse: 95.1818, psnr: 28.3453, timeMs: 1551.2042 },
  { image: 'Cameraman', noisePct: 20, method: 'SMF 3x3', mse: 324.5488, psnr: 23.018, timeMs: 0.0229 },
  { image: 'Cameraman', noisePct: 20, method: 'AMF', mse: 277.9996, psnr: 23.6904, timeMs: 952.6103 },
  { image: 'Cameraman', noisePct: 40, method: 'SMF 3x3', mse: 1297.384, psnr: 17.0001, timeMs: 0.0329 },
  { image: 'Cameraman', noisePct: 40, method: 'AMF', mse: 443.7766, psnr: 21.6592, timeMs: 918.8485 },
];

export interface MethodAggregate {
  method: 'SMF 3x3' | 'AMF';
  avgMse: number;
  avgPsnr: number;
  avgTimeMs: number;
  psnr20: number;
  psnr40: number;
  mse20: number;
  mse40: number;
}

export function computeBenchmarkSummary(rows: BenchmarkRow[] = BENCHMARK_ROWS): MethodAggregate[] {
  const methods: Array<'SMF 3x3' | 'AMF'> = ['SMF 3x3', 'AMF'];
  return methods.map((method) => {
    const subset = rows.filter((r) => r.method === method);
    const n20 = subset.filter((r) => r.noisePct === 20);
    const n40 = subset.filter((r) => r.noisePct === 40);
    const avg = (arr: BenchmarkRow[], key: 'mse' | 'psnr' | 'timeMs') =>
      arr.length ? arr.reduce((s, r) => s + r[key], 0) / arr.length : 0;

    return {
      method,
      avgMse: avg(subset, 'mse'),
      avgPsnr: avg(subset, 'psnr'),
      avgTimeMs: avg(subset, 'timeMs'),
      psnr20: avg(n20, 'psnr'),
      psnr40: avg(n40, 'psnr'),
      mse20: avg(n20, 'mse'),
      mse40: avg(n40, 'mse'),
    };
  });
}

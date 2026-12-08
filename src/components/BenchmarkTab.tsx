import { useMemo, useState } from 'react';
import { BENCHMARK_ROWS, computeBenchmarkSummary } from '../data/benchmarkResults';

type NoiseFilter = 'all' | 20 | 40;

export function BenchmarkTab() {
  const [noiseFilter, setNoiseFilter] = useState<NoiseFilter>('all');
  const [metricChart, setMetricChart] = useState<'psnr' | 'mse'>('psnr');

  const summary = useMemo(() => computeBenchmarkSummary(BENCHMARK_ROWS), []);
  const smfSummary = summary.find((s) => s.method === 'SMF 3x3')!;
  const amfSummary = summary.find((s) => s.method === 'AMF')!;

  const filteredRows = useMemo(() => {
    if (noiseFilter === 'all') return BENCHMARK_ROWS;
    return BENCHMARK_ROWS.filter((r) => r.noisePct === noiseFilter);
  }, [noiseFilter]);

  const images = ['Lenna', 'Cameraman', 'MRI Brain', 'Fingerprint'];

  const chartSeries = useMemo(() => {
    const noiseLevel = noiseFilter === 20 ? 20 : 40;
    return images.map((img) => {
      const smf = BENCHMARK_ROWS.find(
        (r) => r.image === img && r.noisePct === noiseLevel && r.method === 'SMF 3x3'
      );
      const amf = BENCHMARK_ROWS.find(
        (r) => r.image === img && r.noisePct === noiseLevel && r.method === 'AMF'
      );
      return {
        image: img,
        noiseLevel,
        smfVal: smf ? (metricChart === 'psnr' ? smf.psnr : smf.mse) : 0,
        amfVal: amf ? (metricChart === 'psnr' ? amf.psnr : amf.mse) : 0,
      };
    });
  }, [noiseFilter, metricChart]);

  const maxChartVal = Math.max(
    ...chartSeries.flatMap((d) => [d.smfVal, d.amfVal]),
    1
  );

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6">
      {/* Header & KPI Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Hasil Eksperimen Batch
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Data benchmark asli dari <code className="font-mono text-xs text-slate-800">main.py</code> (
              <code className="font-mono text-xs text-slate-800">output/results.csv</code>) pada 4 citra standar uji dengan noise 20% dan 40%.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            16 Pengujian · Python / OpenCV / NumPy
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Rata-rata PSNR (AMF)
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-700">
              {amfSummary.avgPsnr.toFixed(2)} <span className="text-xs font-normal text-slate-500">dB</span>
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              vs SMF {smfSummary.avgPsnr.toFixed(2)} dB
            </div>
          </div>

          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Keunggulan Noise Tinggi (40%)
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-700">
              +{(amfSummary.psnr40 - smfSummary.psnr40).toFixed(2)}{' '}
              <span className="text-xs font-normal text-slate-500">dB</span>
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              AMF {amfSummary.psnr40.toFixed(2)} dB vs SMF {smfSummary.psnr40.toFixed(2)} dB
            </div>
          </div>

          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Rata-rata MSE Terendah
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {amfSummary.avgMse.toFixed(2)}
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              AMF vs SMF {smfSummary.avgMse.toFixed(2)}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Kecepatan Komputasi (Python)
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {smfSummary.avgTimeMs.toFixed(3)}{' '}
              <span className="text-xs font-normal text-slate-500">ms</span>
            </div>
            <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              SMF OpenCV vs AMF {amfSummary.avgTimeMs.toFixed(1)} ms
            </div>
          </div>
        </div>
      </section>

      {/* Interactive SVG Chart + Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Perbandingan Per Citra ({noiseFilter === 20 ? 'Noise 20%' : 'Noise 40%'})
              </h2>
              <p className="text-xs text-slate-500">
                {metricChart === 'psnr'
                  ? 'PSNR (dB) — semakin tinggi semakin jernih.'
                  : 'MSE — semakin kecil semakin mendekati citra asli.'}
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMetricChart('psnr')}
                className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                  metricChart === 'psnr' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                PSNR (dB)
              </button>
              <button
                type="button"
                onClick={() => setMetricChart('mse')}
                className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                  metricChart === 'mse' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                MSE
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {chartSeries.map((item) => {
              const smfPct = Math.max(2, (item.smfVal / maxChartVal) * 100);
              const amfPct = Math.max(2, (item.amfVal / maxChartVal) * 100);
              return (
                <div key={item.image} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-800">
                    <span>{item.image}</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      SMF {item.smfVal.toFixed(2)} · AMF {item.amfVal.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[11px] text-slate-500">SMF</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-slate-500 transition-all duration-200"
                          style={{ width: `${smfPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 font-mono text-[11px] font-medium text-cyan-700">AMF</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-cyan-600 transition-all duration-200"
                          style={{ width: `${amfPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-base font-bold text-slate-900">Ringkasan Analisis</h2>
          <ul className="space-y-3 text-sm leading-relaxed text-slate-700">
            <li>
              Pada noise tinggi <strong className="font-semibold text-slate-900">40%</strong>, AMF unggul rata-rata{' '}
              <span className="font-mono font-semibold text-cyan-700">
                +{(amfSummary.psnr40 - smfSummary.psnr40).toFixed(2)} dB
              </span>{' '}
              dibanding SMF 3×3 karena jendela dinamis hingga 7×7 mampu menyingkirkan gugus noise padat.
            </li>
            <li>
              Pada citra <strong className="font-semibold text-slate-900">Lenna (40%)</strong>, PSNR melonjak dari{' '}
              <span className="font-mono">19.09 dB</span> (SMF) menjadi{' '}
              <span className="font-mono font-semibold text-cyan-700">29.10 dB</span> (AMF).
            </li>
            <li>
              Pada citra <strong className="font-semibold text-slate-900">Fingerprint (96×103)</strong> berfrekuensi garis sangat rapat, nilai MSE keduanya tinggi karena perubahan beberapa piksel garis berimbas besar terhadap selisih kuadrat.
            </li>
            <li>
              Demo web real-time ini mengimplementasikan algoritma AMF secara langsung di browser dengan histogram inkremental sehingga eksekusi 512×512 berlangsung puluhan milidetik.
            </li>
          </ul>
        </section>
      </div>

      {/* Full CSV Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Tabel Lengkap Hasil Eksperimen</h2>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 20, 40] as NoiseFilter[]).map((nf) => (
              <button
                key={String(nf)}
                type="button"
                onClick={() => setNoiseFilter(nf)}
                className={`rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                  noiseFilter === nf ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {nf === 'all' ? 'Semua Noise' : `Noise ${nf}%`}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Citra</th>
                <th className="py-2.5 px-3 text-right font-semibold">Noise (%)</th>
                <th className="py-2.5 px-3 font-semibold">Metode</th>
                <th className="py-2.5 px-3 text-right font-semibold">MSE</th>
                <th className="py-2.5 px-3 text-right font-semibold">PSNR (dB)</th>
                <th className="py-2.5 pl-3 text-right font-semibold">Waktu Python (ms)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => (
                <tr
                  key={`${row.image}-${row.noisePct}-${row.method}`}
                  className={row.method === 'AMF' ? 'bg-cyan-50/25' : ''}
                >
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{row.image}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {row.noisePct}%
                  </td>
                  <td
                    className={`py-2.5 px-3 font-medium ${
                      row.method === 'AMF' ? 'text-cyan-800' : 'text-slate-700'
                    }`}
                  >
                    {row.method}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                    {row.mse.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-medium tabular-nums text-slate-900">
                    {row.psnr.toFixed(2)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-500">
                    {row.timeMs.toFixed(3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

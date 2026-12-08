import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Image as ImageIcon, RotateCcw, Shuffle, Upload } from 'lucide-react';
import { DATASET_SAMPLES, DatasetSample } from '../data/benchmarkResults';
import { LoadedImageData, downloadRgbaAsPng, loadImageToRgba } from '../utils/imageLoader';
import {
  ColorMode,
  FilterComparisonResult,
  FilterOptions,
  runFilterComparison,
} from '../utils/medianFilter';
import { ImageCanvasCard } from './ImageCanvasCard';
import { CompareLayer, SplitCompareView } from './SplitCompareView';
import { ZoomModal } from './ZoomModal';

interface LabWorkspaceProps {
  onRegisterDownload: (fn: (() => void) | null) => void;
}

type ViewMode = 'grid' | 'split';

export function LabWorkspace({ onRegisterDownload }: LabWorkspaceProps) {
  const fileInputId = useId();
  const noiseInputId = useId();
  const smfSelectId = useId();
  const amfSelectId = useId();
  const seedInputId = useId();
  const maxDimSelectId = useId();

  const [selectedDatasetId, setSelectedDatasetId] = useState<DatasetSample['id']>('lenna');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [maxDim, setMaxDim] = useState<256 | 512 | 768>(512);
  const [sourceImage, setSourceImage] = useState<LoadedImageData | null>(null);
  const [loadingImage, setLoadingImage] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const [options, setOptions] = useState<FilterOptions>({
    noisePct: 20,
    smfKernel: 3,
    amfSmax: 7,
    seed: 42,
    colorMode: 'grayscale',
  });

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [result, setResult] = useState<FilterComparisonResult | null>(null);
  const [inspectLayer, setInspectLayer] = useState<CompareLayer | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load dataset sample or uploaded file whenever source or maxDim changes
  useEffect(() => {
    let cancelled = false;
    setLoadingImage(true);
    setErrorMsg(null);

    const load = async () => {
      try {
        let loaded: LoadedImageData;
        if (uploadedFile) {
          loaded = await loadImageToRgba(uploadedFile, uploadedFile.name, maxDim);
        } else {
          const sample =
            DATASET_SAMPLES.find((d) => d.id === selectedDatasetId) ?? DATASET_SAMPLES[0];
          loaded = await loadImageToRgba(sample.src, sample.name, maxDim);
        }
        if (!cancelled) {
          setSourceImage(loaded);
          setLoadingImage(false);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat gambar.');
          setLoadingImage(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedDatasetId, uploadedFile, maxDim]);

  // Real-time filter computation whenever sourceImage or filter options change
  useEffect(() => {
    if (!sourceImage) return;

    const timer = window.setTimeout(() => {
      const computed = runFilterComparison(
        sourceImage.rgba,
        sourceImage.width,
        sourceImage.height,
        options
      );
      setResult(computed);
    }, 24);

    return () => window.clearTimeout(timer);
  }, [sourceImage, options]);

  // Register top bar primary action download handler
  const handleDownloadAmf = useCallback(() => {
    if (!result || !sourceImage) return;
    const baseName = sourceImage.name.replace(/\.[^.]+$/, '');
    downloadRgbaAsPng(
      result.rgba.amf,
      result.width,
      result.height,
      `${baseName}_amf_smax${options.amfSmax}_noise${options.noisePct}.png`
    );
  }, [result, sourceImage, options.amfSmax, options.noisePct]);

  useEffect(() => {
    onRegisterDownload(result ? handleDownloadAmf : null);
    return () => onRegisterDownload(null);
  }, [result, handleDownloadAmf, onRegisterDownload]);

  const handleFileSelected = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|bmp|webp|gif)$/i.test(file.name)) {
      setErrorMsg('Format file tidak didukung. Unggah file PNG, JPG, BMP, atau WebP.');
      return;
    }
    setErrorMsg(null);
    setUploadedFile(file);
  };

  const handleSelectDataset = (id: DatasetSample['id']) => {
    setUploadedFile(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setSelectedDatasetId(id);
  };

  const handleResetDefaults = () => {
    setOptions({
      noisePct: 20,
      smfKernel: 3,
      amfSmax: 7,
      seed: 42,
      colorMode: 'grayscale',
    });
  };

  const psnrWinner =
    result && result.metrics.amf.psnr >= result.metrics.smf.psnr
      ? result.metrics.amf.label
      : result?.metrics.smf.label;

  const psnrGain =
    result ? result.metrics.amf.psnr - result.metrics.smf.psnr : 0;

  const layerLabels: Record<CompareLayer, string> = {
    original: '1. Original',
    noisy: `2. Salt & Pepper (${options.noisePct}%)`,
    smf: `3. ${result?.metrics.smf.label ?? `SMF ${options.smfKernel}×${options.smfKernel}`}`,
    amf: `4. ${result?.metrics.amf.label ?? `AMF (Smax=${options.amfSmax})`}`,
  };

  const inspectInfo = inspectLayer && result
    ? {
        title: layerLabels[inspectLayer],
        rgba: result.rgba[inspectLayer],
        subtitle:
          inspectLayer === 'original'
            ? `${result.width} × ${result.height} px · Citra Referensi`
            : inspectLayer === 'noisy'
              ? `MSE ${result.metrics.noisy.mse.toFixed(2)} · PSNR ${result.metrics.noisy.psnr.toFixed(2)} dB`
              : inspectLayer === 'smf'
                ? `MSE ${result.metrics.smf.mse.toFixed(2)} · PSNR ${result.metrics.smf.psnr.toFixed(2)} dB · ${result.metrics.smf.timeMs.toFixed(1)} ms`
                : `MSE ${result.metrics.amf.mse.toFixed(2)} · PSNR ${result.metrics.amf.psnr.toFixed(2)} dB · ${result.metrics.amf.timeMs.toFixed(1)} ms`,
        filename: `${sourceImage?.name.replace(/\.[^.]+$/, '') ?? 'citra'}_${inspectLayer}.png`,
      }
    : null;

  return (
    <div
      data-testid="lab-workspace"
      data-processing={loadingImage ? 'loading' : result ? 'ready' : 'idle'}
      className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[340px_minmax(0,1fr)]"
    >
      {/* Left Control & Parameter Column */}
      <aside className="flex flex-col gap-5 self-start rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h1 className="text-base font-bold text-slate-900">Panel Parameter Filter</h1>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset
          </button>
        </div>

        {/* Image Upload Section */}
        <section aria-label="Unggah gambar">
          <label
            htmlFor={fileInputId}
            className="mb-2 block text-xs font-semibold tracking-wide uppercase text-slate-500"
          >
            Unggah Gambar Uji
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0] ?? null;
              handleFileSelected(file);
            }}
            className={`flex flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center transition-colors ${
              isDragging
                ? 'border-cyan-600 bg-cyan-50/70'
                : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
            }`}
          >
            <Upload className="mb-2 h-5 w-5 text-slate-500" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-700">
              Seret gambar ke sini atau pilih file
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              PNG, JPG, BMP, WebP · Proses 100% lokal di browser
            </p>
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept="image/*"
              onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Pilih File Gambar
              </button>
              {uploadedFile && (
                <button
                  type="button"
                  onClick={() => handleSelectDataset(selectedDatasetId)}
                  className="text-xs font-medium text-cyan-700 hover:underline cursor-pointer"
                >
                  Pakai Dataset
                </button>
              )}
            </div>
          </div>

          {uploadedFile && sourceImage && (
            <p className="mt-2 font-mono text-[11px] text-cyan-800 truncate">
              Aktif: {uploadedFile.name} ({sourceImage.width}×{sourceImage.height}
              {sourceImage.wasResized
                ? ` dari ${sourceImage.originalWidth}×${sourceImage.originalHeight}`
                : ''}
              )
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
              {errorMsg}
            </p>
          )}
        </section>

        {/* Built-in Repo Dataset Selector */}
        <section aria-label="Dataset uji bawaan" className="border-t border-slate-100 pt-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide uppercase text-slate-500">
              Dataset Bawaan
            </span>
            <span className="text-[11px] text-slate-400">4 Citra Standar</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DATASET_SAMPLES.map((sample) => {
              const isSelected = !uploadedFile && selectedDatasetId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectDataset(sample.id)}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-2.5 rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-cyan-600 bg-cyan-50/50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <img
                    src={sample.src}
                    alt={sample.name}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded border border-slate-200 bg-slate-900 object-cover"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{sample.name}</div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-500">
                      {sample.dimensions}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Color Mode & Max Resolution */}
        <section aria-label="Mode warna dan resolusi" className="border-t border-slate-100 pt-4 flex flex-col gap-3">
          <div>
            <span className="mb-1.5 block text-xs font-semibold tracking-wide uppercase text-slate-500">
              Mode Pemrosesan
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              {(['grayscale', 'rgb'] as ColorMode[]).map((mode) => {
                const active = options.colorMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, colorMode: mode }))}
                    aria-pressed={active}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'grayscale' ? 'Grayscale (PCD)' : 'RGB Warna'}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor={maxDimSelectId} className="text-xs font-medium text-slate-700">
                Resolusi Kerja Maksimal
              </label>
              <span className="font-mono text-[11px] text-slate-400">Real-Time</span>
            </div>
            <select
              id={maxDimSelectId}
              value={maxDim}
              onChange={(e) => setMaxDim(Number(e.target.value) as 256 | 512 | 768)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-cyan-600 focus:outline-none"
            >
              <option value={256}>256 px (Sangat Cepat)</option>
              <option value={512}>512 px (Standar Demo)</option>
              <option value={768}>768 px (Detail Tinggi)</option>
            </select>
          </div>
        </section>

        {/* Noise & Filter Parameters */}
        <section aria-label="Parameter noise dan kernel" className="border-t border-slate-100 pt-4 flex flex-col gap-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor={noiseInputId} className="text-xs font-semibold text-slate-800">
                Level Noise Salt &amp; Pepper
              </label>
              <span
                data-testid="noise-readout"
                className="font-mono text-sm font-semibold tabular-nums text-cyan-700"
              >
                {options.noisePct}%
              </span>
            </div>
            <input
              id={noiseInputId}
              type="range"
              min={0}
              max={80}
              step={2}
              value={options.noisePct}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, noisePct: Number(e.target.value) }))
              }
              className="lab-slider w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-slate-400">
              <span>0%</span>
              <span>20%</span>
              <span>40%</span>
              <span>60%</span>
              <span>80%</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor={smfSelectId}
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Kernel SMF
              </label>
              <select
                id={smfSelectId}
                value={options.smfKernel}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    smfKernel: Number(e.target.value) as 3 | 5 | 7 | 9,
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-cyan-600 focus:outline-none"
              >
                <option value={3}>3 × 3 (Std)</option>
                <option value={5}>5 × 5</option>
                <option value={7}>7 × 7</option>
                <option value={9}>9 × 9</option>
              </select>
            </div>

            <div>
              <label
                htmlFor={amfSelectId}
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                S<sub>max</sub> AMF
              </label>
              <select
                id={amfSelectId}
                value={options.amfSmax}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    amfSmax: Number(e.target.value) as 5 | 7 | 9 | 11,
                  }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900 focus:border-cyan-600 focus:outline-none"
              >
                <option value={5}>5 × 5</option>
                <option value={7}>7 × 7 (Std)</option>
                <option value={9}>9 × 9</option>
                <option value={11}>11 × 11</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor={seedInputId}
              className="mb-1 block text-xs font-medium text-slate-700"
            >
              Random Seed (Reproducible)
            </label>
            <div className="flex gap-2">
              <input
                id={seedInputId}
                type="number"
                min={0}
                max={99999}
                value={options.seed}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setOptions((prev) => ({ ...prev, seed: Number.isNaN(val) ? 42 : val }));
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-cyan-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setOptions((prev) => ({ ...prev, seed: Math.floor(Math.random() * 9999) + 1 }))
                }
                aria-label="Acak seed noise"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Acak
              </button>
            </div>
          </div>
        </section>
      </aside>

      {/* Main Viewport & Live Telemetry */}
      <section className="flex min-w-0 flex-col gap-6">
        {/* Stage Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 truncate">
              {sourceImage ? sourceImage.name : 'Memuat citra...'}
            </h2>
            <p className="font-mono text-xs tabular-nums text-slate-500">
              {result
                ? `${result.width} × ${result.height} px · ${options.colorMode === 'grayscale' ? 'Grayscale' : 'RGB'} · Noise ${options.noisePct}% · AMF ${result.metrics.amf.timeMs.toFixed(1)} ms`
                : 'Menyiapkan pemrosesan real-time...'}
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Grid 4 Panel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              aria-pressed={viewMode === 'split'}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bandingkan Split
            </button>
          </div>
        </div>

        {/* Visual Canvas Stage */}
        {loadingImage || !result ? (
          <div className="flex aspect-16/9 w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-center">
            <ImageIcon className="mb-3 h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">Memuat dan memproses citra...</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ImageCanvasCard
              role="original"
              title="1. Original"
              metricSummary="Referensi"
              rgba={result.rgba.original}
              width={result.width}
              height={result.height}
              onInspect={() => setInspectLayer('original')}
            />
            <ImageCanvasCard
              role="noisy"
              title={`2. Salt & Pepper (${options.noisePct}%)`}
              metricSummary={`PSNR ${result.metrics.noisy.psnr.toFixed(2)} dB`}
              highlightTone="warn"
              rgba={result.rgba.noisy}
              width={result.width}
              height={result.height}
              onInspect={() => setInspectLayer('noisy')}
            />
            <ImageCanvasCard
              role="smf"
              title={`3. ${result.metrics.smf.label}`}
              metricSummary={`PSNR ${result.metrics.smf.psnr.toFixed(2)} dB · ${result.metrics.smf.timeMs.toFixed(1)} ms`}
              rgba={result.rgba.smf}
              width={result.width}
              height={result.height}
              onInspect={() => setInspectLayer('smf')}
            />
            <ImageCanvasCard
              role="amf"
              title={`4. ${result.metrics.amf.label}`}
              metricSummary={`PSNR ${result.metrics.amf.psnr.toFixed(2)} dB · ${result.metrics.amf.timeMs.toFixed(1)} ms`}
              highlightTone="accent"
              rgba={result.rgba.amf}
              width={result.width}
              height={result.height}
              onInspect={() => setInspectLayer('amf')}
            />
          </div>
        ) : (
          <SplitCompareView
            width={result.width}
            height={result.height}
            layers={result.rgba}
            labels={layerLabels}
          />
        )}

        {/* Real-Time Metrics & Diagnostics */}
        {result && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            {/* Quantitative Comparison Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Metrik Kualitas Real-Time</h3>
                <span className="font-mono text-xs tabular-nums text-cyan-700">
                  PSNR Terbaik: {psnrWinner} (
                  {psnrGain >= 0 ? `+${psnrGain.toFixed(2)}` : psnrGain.toFixed(2)} dB vs SMF)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-semibold">Kondisi / Metode</th>
                      <th className="py-2 px-3 text-right font-semibold">MSE</th>
                      <th className="py-2 px-3 text-right font-semibold">PSNR (dB)</th>
                      <th className="py-2 pl-3 text-right font-semibold">Waktu (ms)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-amber-700">
                        Noisy ({options.noisePct}%)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {result.metrics.noisy.mse.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {result.metrics.noisy.psnr.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-400">
                        —
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-slate-800">
                        {result.metrics.smf.label}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {result.metrics.smf.mse.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {result.metrics.smf.psnr.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                        {result.metrics.smf.timeMs.toFixed(2)}
                      </td>
                    </tr>
                    <tr className="bg-cyan-50/40">
                      <td className="py-2.5 pr-4 font-semibold text-cyan-800">
                        {result.metrics.amf.label}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-cyan-900">
                        {result.metrics.amf.mse.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-cyan-900">
                        {result.metrics.amf.psnr.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-cyan-800">
                        {result.metrics.amf.timeMs.toFixed(2)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Proportional PSNR comparison bars */}
              <div className="mt-4 border-t border-slate-100 pt-3 flex flex-col gap-2">
                {[
                  { label: 'Noisy', val: result.metrics.noisy.psnr, barClass: 'bg-amber-500' },
                  { label: result.metrics.smf.label, val: result.metrics.smf.psnr, barClass: 'bg-slate-600' },
                  { label: result.metrics.amf.label, val: result.metrics.amf.psnr, barClass: 'bg-cyan-600' },
                ].map((row) => {
                  const maxPsnr = Math.max(
                    result.metrics.noisy.psnr,
                    result.metrics.smf.psnr,
                    result.metrics.amf.psnr,
                    1
                  );
                  const pct = Math.max(4, Math.min(100, (row.val / maxPsnr) * 100));
                  return (
                    <div key={row.label} className="grid grid-cols-[120px_1fr_68px] items-center gap-3 text-xs">
                      <span className="truncate text-slate-600">{row.label}</span>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${row.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-right font-mono tabular-nums text-slate-700">
                        {row.val.toFixed(2)} dB
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* AMF Stage A / Stage B Internal Telemetry */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-1 text-sm font-bold text-slate-900">
                Diagnostik Stage A &amp; B (AMF)
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Statistik perilaku jendela adaptif pada eksekusi saat ini.
              </p>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Piksel Asli Dipertahankan
                  </dt>
                  <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                    {result.metrics.amf.diagnostics.preservedPixelsPct.toFixed(1)}%
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Piksel Diganti Z<sub>med</sub>
                  </dt>
                  <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                    {result.metrics.amf.diagnostics.replacedPixelsPct.toFixed(1)}%
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Ekspansi Jendela (&gt;3×3)
                  </dt>
                  <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-cyan-700">
                    {result.metrics.amf.diagnostics.expandedWindowPct.toFixed(1)}%
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                    Rata-rata Ukuran Jendela
                  </dt>
                  <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-slate-900">
                    {result.metrics.amf.diagnostics.avgWindowSize.toFixed(2)} px
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}
      </section>

      <ZoomModal
        open={Boolean(inspectInfo)}
        title={inspectInfo?.title ?? ''}
        subtitle={inspectInfo?.subtitle ?? ''}
        rgba={inspectInfo?.rgba ?? null}
        width={result?.width ?? 0}
        height={result?.height ?? 0}
        filename={inspectInfo?.filename ?? 'output.png'}
        onClose={() => setInspectLayer(null)}
      />
    </div>
  );
}

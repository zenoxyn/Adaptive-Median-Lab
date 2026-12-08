import { useEffect, useRef, useState } from 'react';

export type CompareLayer = 'original' | 'noisy' | 'smf' | 'amf';

interface SplitCompareViewProps {
  width: number;
  height: number;
  layers: Record<CompareLayer, Uint8ClampedArray>;
  labels: Record<CompareLayer, string>;
}

const LAYER_OPTIONS: CompareLayer[] = ['original', 'noisy', 'smf', 'amf'];

export function SplitCompareView({ width, height, layers, labels }: SplitCompareViewProps) {
  const [leftLayer, setLeftLayer] = useState<CompareLayer>('noisy');
  const [rightLayer, setRightLayer] = useState<CompareLayer>('amf');
  const [splitPct, setSplitPct] = useState<number>(50);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    const leftData = layers[leftLayer];
    const rightData = layers[rightLayer];
    if (!leftData || !rightData) return;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const splitX = Math.round((splitPct / 100) * width);
    const merged = ctx.createImageData(width, height);
    const dst = merged.data;

    for (let y = 0; y < height; y++) {
      const rowStart = y * width * 4;
      const splitOffset = rowStart + splitX * 4;
      if (splitX > 0) {
        dst.set(leftData.subarray(rowStart, splitOffset), rowStart);
      }
      if (splitX < width) {
        dst.set(rightData.subarray(splitOffset, rowStart + width * 4), splitOffset);
      }
    }

    ctx.putImageData(merged, 0, 0);
  }, [width, height, layers, leftLayer, rightLayer, splitPct]);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="split-left" className="text-xs font-medium text-slate-600">
            Sisi Kiri:
          </label>
          <select
            id="split-left"
            value={leftLayer}
            onChange={(e) => setLeftLayer(e.target.value as CompareLayer)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-cyan-600 focus:outline-none"
          >
            {LAYER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {labels[opt]}
              </option>
            ))}
          </select>
        </div>

        <span className="font-mono text-xs tabular-nums text-slate-500">
          Pembatas {splitPct}%
        </span>

        <div className="flex items-center gap-2">
          <label htmlFor="split-right" className="text-xs font-medium text-slate-600">
            Sisi Kanan:
          </label>
          <select
            id="split-right"
            value={rightLayer}
            onChange={(e) => setRightLayer(e.target.value as CompareLayer)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-cyan-600 focus:outline-none"
          >
            {LAYER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {labels[opt]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative mx-auto flex aspect-square w-full max-w-[560px] items-center justify-center overflow-hidden rounded-lg bg-slate-950">
        <canvas
          ref={canvasRef}
          data-testid="split-compare-canvas"
          className="h-full w-full object-contain [image-rendering:pixelated]"
        />

        {/* Divider line + grip handle */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-cyan-400 shadow-[0_0_0_1px_rgba(15,23,42,0.5)]"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-slate-900/85 text-[11px] font-mono text-white shadow">
            ↔
          </div>
        </div>

        {/* Corner labels */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 rounded bg-slate-900/80 px-2 py-0.5 font-mono text-[11px] text-white">
          {labels[leftLayer]}
        </span>
        <span className="pointer-events-none absolute top-2.5 right-2.5 rounded bg-cyan-900/85 px-2 py-0.5 font-mono text-[11px] text-white">
          {labels[rightLayer]}
        </span>

        {/* Interactive accessible range overlay */}
        <input
          type="range"
          min={0}
          max={100}
          value={splitPct}
          aria-label="Geser garis pembanding kiri dan kanan"
          onChange={(e) => setSplitPct(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { Maximize2 } from 'lucide-react';

interface ImageCanvasCardProps {
  role: 'original' | 'noisy' | 'smf' | 'amf';
  title: string;
  metricSummary: string;
  highlightTone?: 'neutral' | 'warn' | 'accent';
  rgba: Uint8ClampedArray | null;
  width: number;
  height: number;
  onInspect: () => void;
}

export function ImageCanvasCard({
  role,
  title,
  metricSummary,
  highlightTone = 'neutral',
  rgba,
  width,
  height,
  onInspect,
}: ImageCanvasCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !rgba || width <= 0 || height <= 0) return;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.createImageData(width, height);
    imgData.data.set(rgba);
    ctx.putImageData(imgData, 0, 0);
  }, [rgba, width, height]);

  const metricColor =
    highlightTone === 'accent'
      ? 'text-cyan-700 font-medium'
      : highlightTone === 'warn'
        ? 'text-amber-700 font-medium'
        : 'text-slate-600';

  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={onInspect}
        disabled={!rgba}
        aria-label={`Perbesar panel ${title}`}
        data-testid={`canvas-card-${role}`}
        className="group relative flex h-[250px] sm:h-[270px] xl:h-[290px] w-full items-center justify-center overflow-hidden bg-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600 cursor-zoom-in disabled:cursor-default"
      >
        <canvas
          ref={canvasRef}
          data-testid={`canvas-${role}`}
          className="h-full w-full object-contain [image-rendering:pixelated]"
        />
        {rgba && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          >
            <Maximize2 className="h-3 w-3" />
            Perbesar
          </span>
        )}
      </button>

      <figcaption className="flex items-center justify-between gap-2 border-t border-slate-100 px-3.5 py-2">
        <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">{title}</span>
        <span className={`font-mono text-[11px] sm:text-xs tabular-nums whitespace-nowrap shrink-0 ${metricColor}`}>
          {metricSummary}
        </span>
      </figcaption>
    </figure>
  );
}

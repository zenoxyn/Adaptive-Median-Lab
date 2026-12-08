import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { downloadRgbaAsPng } from '../utils/imageLoader';

interface ZoomModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  rgba: Uint8ClampedArray | null;
  width: number;
  height: number;
  filename: string;
  onClose: () => void;
}

export function ZoomModal({
  open,
  title,
  subtitle,
  rgba,
  width,
  height,
  filename,
  onClose,
}: ZoomModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [probe, setProbe] = useState<{ x: number; y: number; r: number; g: number; b: number } | null>(
    null
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !rgba || width <= 0 || height <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.createImageData(width, height);
    imgData.data.set(rgba);
    ctx.putImageData(imgData, 0, 0);
  }, [open, rgba, width, height]);

  if (!open || !rgba) return null;

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(width - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * width)));
    const y = Math.min(height - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * height)));
    const idx = (y * width + x) * 4;
    setProbe({
      x,
      y,
      r: rgba[idx],
      g: rgba[idx + 1],
      b: rgba[idx + 2],
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zoom-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2 id="zoom-modal-title" className="text-base font-semibold text-slate-900 truncate">
              {title}
            </h2>
            <p className="font-mono text-xs tabular-nums text-slate-500">
              {subtitle}
              {probe
                ? ` · Piksel (${probe.x}, ${probe.y}) RGB(${probe.r}, ${probe.g}, ${probe.b})`
                : ' · Arahkan kursor pada citra untuk inspeksi piksel'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadRgbaAsPng(rgba, width, height, filename)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Unduh PNG
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup inspeksi gambar"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-950 p-4">
          <canvas
            ref={canvasRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setProbe(null)}
            className="max-h-[72vh] w-auto max-w-full cursor-crosshair object-contain [image-rendering:pixelated]"
          />
        </div>
      </div>
    </div>
  );
}

export interface LoadedImageData {
  name: string;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  wasResized: boolean;
  rgba: Uint8ClampedArray;
}

/**
 * Load an image from a URL or Blob/File into a normalized RGBA buffer,
 * scaling down proportionally if the longest side exceeds maxDim.
 */
export async function loadImageToRgba(
  source: string | File,
  displayName: string,
  maxDim = 512
): Promise<LoadedImageData> {
  const objectUrl = typeof source === 'string' ? null : URL.createObjectURL(source);
  const srcUrl = typeof source === 'string' ? source : objectUrl!;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar tidak dapat dibaca atau format tidak didukung.'));
      el.src = srcUrl;
    });

    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;

    if (!originalWidth || !originalHeight) {
      throw new Error('Dimensi gambar tidak valid.');
    }

    const longest = Math.max(originalWidth, originalHeight);
    let width = originalWidth;
    let height = originalHeight;
    let wasResized = false;

    if (maxDim > 0 && longest > maxDim) {
      const scale = maxDim / longest;
      width = Math.max(3, Math.round(originalWidth * scale));
      height = Math.max(3, Math.round(originalHeight * scale));
      wasResized = true;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Canvas 2D context tidak tersedia.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);

    return {
      name: displayName,
      width,
      height,
      originalWidth,
      originalHeight,
      wasResized,
      rgba: new Uint8ClampedArray(imageData.data),
    };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

/**
 * Trigger a browser PNG download from an RGBA buffer.
 */
export function downloadRgbaAsPng(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  filename: string
): void {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const imgData = ctx.createImageData(width, height);
  imgData.data.set(rgba);
  ctx.putImageData(imgData, 0, 0);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 'image/png');
}

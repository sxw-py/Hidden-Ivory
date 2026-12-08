export interface OptimizeImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface PreparedUploadImages {
  displayFile: File;
  thumbFile: File | null;
  originalSize: number;
  displaySize: number;
  thumbSize: number | null;
}

const DEFAULT_DISPLAY_OPTS: Required<OptimizeImageOptions> = {
  maxWidth: 1200,
  maxHeight: 1600,
  quality: 0.82,
};

const DEFAULT_THUMB_OPTS: Required<OptimizeImageOptions> = {
  maxWidth: 420,
  maxHeight: 560,
  quality: 0.75,
};

interface DecodedImage {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, targetW: number, targetH: number) => void;
  cleanup: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement for formats/browsers where createImageBitmap fails
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(blob => resolve(blob), type, quality));
}

function replaceExtension(filename: string, newExt: string): string {
  const base = filename.replace(/\.[^/.]+$/, '') || 'image';
  return `${base}.${newExt}`;
}

export async function optimizeImageFile(
  file: File,
  options: OptimizeImageOptions = {},
): Promise<File> {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }

  const { maxWidth, maxHeight, quality } = { ...DEFAULT_DISPLAY_OPTS, ...options };
  const decoded = await decodeImage(file);

  try {
    const scale = Math.min(1, maxWidth / decoded.width, maxHeight / decoded.height);
    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    decoded.draw(ctx, targetWidth, targetHeight);

    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let outType = 'image/webp';
    let outExt = 'webp';

    // Some older browsers return null or fall back to PNG when requesting image/webp
    if (!blob || blob.type !== 'image/webp') {
      const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (jpegBlob) {
        blob = jpegBlob;
        outType = 'image/jpeg';
        outExt = 'jpg';
      }
    }

    if (!blob) return file;

    // If dimensions didn't shrink and the re-encoded file is somehow larger, keep original
    if (scale === 1 && blob.size >= file.size && file.type === outType) {
      return file;
    }

    return new File([blob], replaceExtension(file.name, outExt), {
      type: outType,
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}

export async function prepareUploadImages(
  file: File,
  generateThumb = true,
): Promise<PreparedUploadImages> {
  const displayFile = await optimizeImageFile(file, DEFAULT_DISPLAY_OPTS);

  let thumbFile: File | null = null;
  if (generateThumb && displayFile.type === 'image/webp') {
    thumbFile = await optimizeImageFile(file, DEFAULT_THUMB_OPTS);
  }

  return {
    displayFile,
    thumbFile,
    originalSize: file.size,
    displaySize: displayFile.size,
    thumbSize: thumbFile ? thumbFile.size : null,
  };
}

/**
 * Returns the sibling thumbnail URL for optimized WebP uploads (`*_opt.webp`),
 * or the original URL unchanged for legacy/static assets.
 */
export function getThumbUrl(url: string): string {
  if (!url) return url;
  if (url.includes('/product-images/thumbs/')) return url;
  if (/\/storage\/v1\/object\/public\/product-images\/[^/]+\/[^/]+_opt\.webp(?:\?.*)?$/i.test(url)) {
    return url.replace('/product-images/', '/product-images/thumbs/');
  }
  return url;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

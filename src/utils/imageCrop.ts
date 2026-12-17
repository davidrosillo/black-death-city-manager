export interface ResizedPhoto {
  base64: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode image file'));
    };
    img.src = url;
  });
}

function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = dataUrl;
  });
}

/**
 * Resizes a photo on canvas to at most `maxSide` px on its longest side (JPEG ~0.84)
 * for fast mobile upload and Gemini Vision analysis.
 */
export async function resizePhotoForAnalysis(file: File, maxSide = 1600): Promise<ResizedPhoto> {
  const img = await loadImageFromFile(file);
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, 0, 0, width, height);

  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, 0.84);
  const base64 = dataUrl.split(',')[1] || '';
  return { base64, mimeType, dataUrl, width, height };
}

/**
 * Crops a single miniature from `sourceDataUrl` using normalized Gemini [ymin, xmin, ymax, xmax] (0..1000)
 * with 10% padding, returning a compact square Data URL (~200x200 JPEG).
 */
export async function cropMiniaturePortrait(
  sourceDataUrl: string,
  box2d: [number, number, number, number],
  size = 200
): Promise<string> {
  const img = await loadImageFromDataUrl(sourceDataUrl);
  const iw = img.naturalWidth || 1;
  const ih = img.naturalHeight || 1;

  const [ymin, xmin, ymax, xmax] = box2d;
  const rawX = (Math.max(0, Math.min(1000, xmin)) / 1000) * iw;
  const rawY = (Math.max(0, Math.min(1000, ymin)) / 1000) * ih;
  const rawW = Math.max(10, ((Math.max(0, Math.min(1000, xmax)) - Math.max(0, Math.min(1000, xmin))) / 1000) * iw);
  const rawH = Math.max(10, ((Math.max(0, Math.min(1000, ymax)) - Math.max(0, Math.min(1000, ymin))) / 1000) * ih);

  // Add ~10% padding and make square around the center
  const side = Math.max(rawW, rawH) * 1.12;
  const cx = rawX + rawW / 2;
  const cy = rawY + rawH / 2;
  const sx = Math.max(0, Math.min(iw - 1, cx - side / 2));
  const sy = Math.max(0, Math.min(ih - 1, cy - side / 2));
  const sw = Math.min(iw - sx, side);
  const sh = Math.min(ih - sy, side);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return sourceDataUrl;

  ctx.fillStyle = '#1b1917';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.8);
}

/**
 * Center-crops any uploaded single-fighter image into a compact 200x200 JPEG portrait.
 */
export async function createSingleFighterPortrait(file: File, size = 200): Promise<string> {
  const img = await loadImageFromFile(file);
  const iw = img.naturalWidth || 1;
  const ih = img.naturalHeight || 1;
  const side = Math.min(iw, ih);
  const sx = (iw - side) / 2;
  const sy = (ih - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.8);
}

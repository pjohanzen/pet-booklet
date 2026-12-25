const PHOTO_MAX_DIM = 512;
const PHOTO_QUALITY = 0.8;
const UNREADABLE_PHOTO =
  "That file couldn't be read as a photo. Try a JPG or PNG.";

export function fitWithin(
  width: number,
  height: number,
  maxDim: number
): { width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decodePhoto(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // Phone photos carry their rotation as metadata.
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return loadImageElement(file);
  }
}

/** Shrinks a photo on the device before it is stored in the booklet. */
export async function compressImageFile(
  file: File,
  maxDim: number = PHOTO_MAX_DIM,
  quality: number = PHOTO_QUALITY
): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error(UNREADABLE_PHOTO);
  }

  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decodePhoto(file);
  } catch {
    throw new Error(UNREADABLE_PHOTO);
  }

  const size =
    'naturalWidth' in source
      ? fitWithin(source.naturalWidth, source.naturalHeight, maxDim)
      : fitWithin(source.width, source.height, maxDim);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(UNREADABLE_PHOTO);
  // Transparent pictures would turn black in a JPEG.
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.drawImage(source, 0, 0, size.width, size.height);
  if ('close' in source) source.close();

  // Safari cannot write WebP and silently returns a PNG instead.
  const webp = canvas.toDataURL('image/webp', quality);
  return webp.startsWith('data:image/webp')
    ? webp
    : canvas.toDataURL('image/jpeg', quality);
}

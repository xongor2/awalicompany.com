import { MAX_PRODUCT_GALLERY_IMAGE_LENGTH, MAX_PRODUCT_THUMBNAIL_LENGTH } from '../../../DataBase/shoppingProductMedia.ts';

export const PRODUCT_IMAGE_TYPES = 'image/jpeg,image/png,image/webp';
const MAX_FILE_BYTES = 8 * 1024 * 1024;

export async function prepareProductImage(file: File, thumbnail: boolean): Promise<string> {
  if (!PRODUCT_IMAGE_TYPES.split(',').includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose an image up to 8 MB.');

  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('This image could not be opened.'); });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable in this browser.');
    const maxLength = thumbnail ? MAX_PRODUCT_THUMBNAIL_LENGTH : MAX_PRODUCT_GALLERY_IMAGE_LENGTH;
    const longestSide = Math.max(image.naturalWidth, image.naturalHeight);
    for (const maxSide of thumbnail ? [480, 320, 240] : [1200, 960, 720, 480]) {
      const scale = Math.min(1, maxSide / longestSide);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL('image/webp', 0.82);
      if (result.length <= maxLength) return result;
    }
    throw new Error('This image is too large after resizing. Choose a smaller image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

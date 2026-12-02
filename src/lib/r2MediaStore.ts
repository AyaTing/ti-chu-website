import type { Media, MediaList, MediaStore, MediaUploadOptions } from 'tinacms';

async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const { error } = await res.json() as { error: string };
    return error;
  } catch {
    return fallback;
  }
}

// Uploads are re-drawn in the browser before they leave the editor's machine:
// this drops all EXIF/XMP metadata (e.g. GPS location of a client's home), keeps
// the correct orientation, and shrinks oversized phone photos.
const MAX_EDGE = 2560;
const QUALITY = 0.85;
// GIF (animation) and AVIF (browsers can't encode it) are uploaded unchanged;
// anything else that can't be re-drawn is rejected.
const PASSTHROUGH_TYPES = new Set(['image/gif', 'image/avif']);
const REENCODE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function prepareImage(file: File): Promise<File> {
  if (PASSTHROUGH_TYPES.has(file.type)) return file;
  try {
    if (!REENCODE_TYPES.has(file.type)) throw new Error('unsupported type');
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type, QUALITY));
    if (!blob) throw new Error('encode failed');
    return new File([blob], file.name, { type: blob.type, lastModified: file.lastModified });
  } catch {
    throw new Error('無法處理這張圖片，請改用 JPG、PNG、GIF、WebP 或 AVIF 檔案');
  }
}

// Tina only renders previews from item.thumbnails; R2 has no resizing, so every size is the original.
const thumbnailsFor = (src: string) => ({ '75x75': src, '400x400': src, '1000x1000': src });

interface TinaClient {
  authProvider: {
    fetchWithToken(input: string, init?: RequestInit): Promise<Response>;
  };
}

export class R2MediaStore implements MediaStore {
  accept = 'image/jpeg,image/png,image/gif,image/webp,image/avif';

  // Tina passes its client in; authProvider.fetchWithToken attaches the Tina Cloud
  // Bearer token that /api/media verifies server-side.
  constructor(private client: TinaClient) {}

  async persist(files: MediaUploadOptions[]): Promise<Media[]> {
    const results: Media[] = [];

    for (const { file, directory } of files) {
      const formData = new FormData();
      formData.append('file', await prepareImage(file));
      if (directory) formData.append('directory', directory);

      const res = await this.client.authProvider.fetchWithToken('/api/media', { method: 'POST', body: formData });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Upload failed'));
      }
      const { src } = (await res.json()) as { src: string };

      const parts = src.split('/');
      results.push({
        type: 'file',
        id: src,
        directory: directory ?? '',
        filename: parts[parts.length - 1],
        src,
        thumbnails: thumbnailsFor(src),
      });
    }

    return results;
  }

  async previewSrc(src: string): Promise<string> {
    return src;
  }

  async list(options?: { directory?: string }): Promise<MediaList> {
    const params = new URLSearchParams();
    if (options?.directory) params.set('directory', options.directory);

    const res = await this.client.authProvider.fetchWithToken(`/api/media?${params}`);
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Failed to list media'));
    }
    const { items: rawItems } = (await res.json()) as { items: Media[] };
    const items = rawItems.map((item) =>
      item.type === 'file' && item.src ? { ...item, thumbnails: thumbnailsFor(item.src) } : item,
    );

    return { items };
  }

  async delete(media: Media): Promise<void> {
    const res = await this.client.authProvider.fetchWithToken(`/api/media?src=${encodeURIComponent(media.src ?? '')}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Failed to delete media'));
    }
  }
}

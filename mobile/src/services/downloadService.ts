import { Directory, File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { buildProxyDownloadUrl } from '@/api/oxivClient';
import { MediaFormat, MediaItem } from '@/types';

export interface SaveProgressCallback {
  (progress: {
    stage: 'downloading' | 'saving';
    progress: number;
    bytesWritten?: number;
    totalBytes?: number;
  }): void;
}

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[/\\?%*:|"<>#\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 64);
}

function getCacheDownloadDir(): Directory {
  const dir = new Directory(Paths.cache, 'oxiv_downloads');
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  return dir;
}

async function ensureGalleryPermission(): Promise<boolean> {
  const existing = await MediaLibrary.getPermissionsAsync(true);
  if (existing.granted) return true;
  const requested = await MediaLibrary.requestPermissionsAsync(true);
  return requested.granted;
}

async function saveLocalFileToGallery(localUri: string, albumName: string): Promise<void> {
  const asset = await MediaLibrary.createAssetAsync(localUri);
  try {
    const existingAlbum = await MediaLibrary.getAlbumAsync(albumName);
    if (existingAlbum) {
      await MediaLibrary.addAssetsToAlbumAsync([asset], existingAlbum, false);
    } else {
      await MediaLibrary.createAlbumAsync(albumName, asset, false);
    }
  } catch {
    // Asset is already saved in the default camera roll / gallery even if album creation fails
  }
}

export function formatBytesCompact(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Downloads a single format via the Oxiv streaming proxy and saves it to the
 * device Gallery (video/image) or opens the native Share Sheet (audio / explicit share).
 */
export async function downloadAndSaveFormat(params: {
  format: MediaFormat;
  title: string;
  apiBaseUrl: string;
  albumName: string;
  forceShare?: boolean;
  onProgress?: SaveProgressCallback;
}): Promise<void> {
  const { format, title, apiBaseUrl, albumName, forceShare = false, onProgress } = params;

  const isVisualMedia = format.type === 'video' || format.type === 'image';
  const shouldSaveToGallery = isVisualMedia && !forceShare;

  if (shouldSaveToGallery) {
    const granted = await ensureGalleryPermission();
    if (!granted) {
      throw new Error('PERMISSION_DENIED');
    }
  }

  const ext = (format.extension || 'mp4').replace(/^\./, '');
  const safeBase = sanitizeFilename(title || 'oxiv_media') || 'oxiv_media';
  const filename = `${safeBase}_${Date.now()}.${ext}`;
  const proxyUrl = buildProxyDownloadUrl(apiBaseUrl, format.downloadUrl, filename);

  const destFile = new File(getCacheDownloadDir(), filename);

  onProgress?.({ stage: 'downloading', progress: 0 });

  const downloadedFile = await File.downloadFileAsync(proxyUrl, destFile, {
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => {
      const pct = totalBytes > 0 ? Math.min(0.98, bytesWritten / totalBytes) : 0;
      onProgress?.({
        stage: 'downloading',
        progress: pct,
        bytesWritten,
        totalBytes: totalBytes > 0 ? totalBytes : undefined,
      });
    },
  });

  onProgress?.({ stage: 'saving', progress: 1 });

  if (shouldSaveToGallery) {
    await saveLocalFileToGallery(downloadedFile.uri, albumName);
    // Clean up cache copy after gallery import
    try {
      downloadedFile.delete();
    } catch {}
  } else {
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      throw new Error('Sharing is unavailable on this device.');
    }
    await Sharing.shareAsync(downloadedFile.uri, {
      dialogTitle: filename,
    });
  }
}

/**
 * Batch-downloads all items of a carousel/album directly into the Oxiv Gallery album.
 */
export async function downloadCollectionToGallery(params: {
  items: MediaItem[];
  title: string;
  apiBaseUrl: string;
  albumName: string;
  onItemProgress?: (current: number, total: number, itemProgress: number) => void;
}): Promise<number> {
  const { items, title, apiBaseUrl, albumName, onItemProgress } = params;

  const granted = await ensureGalleryPermission();
  if (!granted) {
    throw new Error('PERMISSION_DENIED');
  }

  const dir = getCacheDownloadDir();
  const safeBase = sanitizeFilename(title || 'oxiv_album') || 'oxiv_album';
  let savedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const ext = (item.extension || (item.type === 'video' ? 'mp4' : 'jpg')).replace(/^\./, '');
    const filename = `${safeBase}_${i + 1}_${Date.now()}.${ext}`;
    const proxyUrl = buildProxyDownloadUrl(apiBaseUrl, item.url, filename);
    const destFile = new File(dir, filename);

    onItemProgress?.(i + 1, items.length, 0);

    const downloaded = await File.downloadFileAsync(proxyUrl, destFile, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) => {
        const pct = totalBytes > 0 ? Math.min(0.98, bytesWritten / totalBytes) : 0;
        onItemProgress?.(i + 1, items.length, pct);
      },
    });

    await saveLocalFileToGallery(downloaded.uri, albumName);
    savedCount += 1;

    try {
      downloaded.delete();
    } catch {}
  }

  return savedCount;
}

import { Directory, File, Paths } from 'expo-file-system';
import {
  Album,
  Asset,
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-media-library';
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

const BROWSER_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';

function getPlatformHeaders(targetUrl: string): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': BROWSER_UA,
    Accept: '*/*',
  };
  if (targetUrl.includes('tiktok')) {
    headers.Referer = 'https://www.tiktok.com/';
  } else if (targetUrl.includes('pinterest') || targetUrl.includes('pinimg')) {
    headers.Referer = 'https://www.pinterest.com/';
  } else if (targetUrl.includes('facebook') || targetUrl.includes('fbcdn')) {
    headers.Referer = 'https://www.facebook.com/';
  } else if (targetUrl.includes('instagram') || targetUrl.includes('cdninstagram')) {
    headers.Referer = 'https://www.instagram.com/';
  } else if (targetUrl.includes('twimg') || targetUrl.includes('x.com')) {
    headers.Referer = 'https://x.com/';
  }
  return headers;
}

function normalizeExtension(rawExt: string | undefined, fallback: string): string {
  const cleaned = (rawExt || fallback)
    .trim()
    .replace(/^\./, '')
    .toLowerCase();
  if (!cleaned || cleaned.length > 6 || !/^[a-z0-9]+$/.test(cleaned)) {
    return fallback;
  }
  if (cleaned === 'jpeg') return 'jpg';
  return cleaned;
}

function sanitizeFilename(raw: string): string {
  return raw
    .replace(/[/\\?%*:|"<>#\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 56);
}

function getCacheDownloadDir(): Directory {
  const dir = new Directory(Paths.cache, 'oxiv_downloads');
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  return dir;
}

async function ensureGalleryPermission(): Promise<boolean> {
  const existing = await getPermissionsAsync(false, ['photo', 'video']);
  if (existing.granted) return true;
  const requested = await requestPermissionsAsync(false, ['photo', 'video']);
  if (requested.granted) return true;
  // Fallback write-only check for Android versions with scoped write access
  const writeReq = await requestPermissionsAsync(true);
  return writeReq.granted;
}

/**
 * Uses Expo SDK 58 MediaLibrary Next API (Asset.create / Album.get / Album.create).
 */
async function saveLocalFileToGallery(localUri: string, albumName: string): Promise<void> {
  try {
    const existingAlbum = await Album.get(albumName);
    if (existingAlbum) {
      await Asset.create(localUri, existingAlbum);
      return;
    }
    await Album.create(albumName, [localUri], true);
  } catch {
    // Fallback: save directly to default Photos/Movies gallery if custom album fails on Android Scoped Storage
    await Asset.create(localUri);
  }
}

/**
 * Downloads directly from origin CDN first (fast, no Vercel 4.5 MB serverless limit),
 * and falls back seamlessly to the Oxiv streaming proxy if the CDN blocks direct access.
 */
async function downloadWithFallback(params: {
  mediaUrl: string;
  apiBaseUrl: string;
  filename: string;
  destFile: File;
  onProgress?: SaveProgressCallback;
}): Promise<File> {
  const { mediaUrl, apiBaseUrl, filename, destFile, onProgress } = params;

  const progressHandler = ({
    bytesWritten,
    totalBytes,
  }: {
    bytesWritten: number;
    totalBytes: number;
  }) => {
    const pct = totalBytes > 0 ? Math.min(0.98, bytesWritten / totalBytes) : 0;
    onProgress?.({
      stage: 'downloading',
      progress: pct,
      bytesWritten,
      totalBytes: totalBytes > 0 ? totalBytes : undefined,
    });
  };

  // Attempt 1: Direct CDN stream (supports files of any size at full device speed)
  try {
    const direct = await File.downloadFileAsync(mediaUrl, destFile, {
      idempotent: true,
      headers: getPlatformHeaders(mediaUrl),
      onProgress: progressHandler,
    });
    if (direct.exists && direct.size > 0) {
      return direct;
    }
  } catch {
    // Fall through to proxy
  }

  // Attempt 2: Oxiv Streaming Proxy fallback
  const proxyUrl = buildProxyDownloadUrl(apiBaseUrl, mediaUrl, filename);
  const proxied = await File.downloadFileAsync(proxyUrl, destFile, {
    idempotent: true,
    onProgress: progressHandler,
  });

  if (!proxied.exists || proxied.size <= 0) {
    throw new Error('Downloaded file was empty.');
  }

  return proxied;
}

export function formatBytesCompact(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Downloads a single format and saves it to the device Gallery (video/image)
 * or opens the native Share Sheet (audio / explicit share).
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

  const defaultExt =
    format.type === 'audio' ? 'mp3' : format.type === 'image' ? 'jpg' : 'mp4';
  const ext = normalizeExtension(format.extension, defaultExt);
  const safeBase = sanitizeFilename(title || 'oxiv_media') || 'oxiv_media';
  const filename = `${safeBase}_${Date.now()}.${ext}`;
  const destFile = new File(getCacheDownloadDir(), filename);

  onProgress?.({ stage: 'downloading', progress: 0 });

  const downloadedFile = await downloadWithFallback({
    mediaUrl: format.downloadUrl,
    apiBaseUrl,
    filename,
    destFile,
    onProgress,
  });

  onProgress?.({ stage: 'saving', progress: 1 });

  if (shouldSaveToGallery) {
    await saveLocalFileToGallery(downloadedFile.uri, albumName);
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
    const ext = normalizeExtension(
      item.extension,
      item.type === 'video' ? 'mp4' : 'jpg'
    );
    const filename = `${safeBase}_${i + 1}_${Date.now()}.${ext}`;
    const destFile = new File(dir, filename);

    onItemProgress?.(i + 1, items.length, 0);

    const downloaded = await downloadWithFallback({
      mediaUrl: item.url,
      apiBaseUrl,
      filename,
      destFile,
      onProgress: ({ progress }) => {
        onItemProgress?.(i + 1, items.length, progress);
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

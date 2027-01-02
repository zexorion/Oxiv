import { AppState, Platform } from 'react-native';
import { Directory, DownloadTask, File, FileMode, Paths } from 'expo-file-system';
import {
  Album,
  Asset,
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import {
  finishBackgroundDownloadNotification,
  isBackgroundDownloadSupported,
  requestBackgroundNotificationPermission,
  startBackgroundDownloadNotification,
  updateBackgroundDownloadNotification,
} from '../../modules/oxiv-background-download';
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

export interface BackgroundNotificationLabels {
  activeTitle: string;
  downloadingSubtitle: (percent: number) => string;
  fetchingSubtitle: string;
  savingSubtitle: string;
  batchSubtitle: (current: number, total: number) => string;
  completedTitle: string;
  completedSingleSubtitle: (album: string) => string;
  completedBatchSubtitle: (count: number, album: string) => string;
  failedTitle: string;
  failedSubtitle: string;
}

const DEFAULT_BG_LABELS: BackgroundNotificationLabels = {
  activeTitle: 'Oxiv Download',
  downloadingSubtitle: (pct) => `Downloading media (${pct}%)`,
  fetchingSubtitle: 'Fetching media stream...',
  savingSubtitle: 'Saving to gallery...',
  batchSubtitle: (cur, total) => `Downloading ${cur} of ${total}...`,
  completedTitle: 'Download Complete',
  completedSingleSubtitle: (album) => `Saved to ${album} album`,
  completedBatchSubtitle: (count, album) => `Saved ${count} items to ${album} album`,
  failedTitle: 'Download Failed',
  failedSubtitle: 'Open Oxiv to retry.',
};

const BG_PROGRESS_THROTTLE_MS = 350;
let activeBgSessions = 0;
let hasRequestedBgNotifPermission = false;
let lastBgUpdateAt = 0;

function beginBackgroundSession(title: string, subtitle: string): void {
  if (Platform.OS !== 'android' || !isBackgroundDownloadSupported()) return;

  if (!hasRequestedBgNotifPermission) {
    hasRequestedBgNotifPermission = true;
    requestBackgroundNotificationPermission();
  }

  activeBgSessions += 1;
  if (activeBgSessions === 1) {
    lastBgUpdateAt = 0;
    startBackgroundDownloadNotification(title, subtitle);
  }
}

function updateBackgroundSession(
  title: string,
  subtitle: string,
  progress01: number,
  indeterminate = false,
  force = false
): void {
  if (Platform.OS !== 'android' || activeBgSessions <= 0 || !isBackgroundDownloadSupported()) {
    return;
  }
  const now = Date.now();
  if (!force && now - lastBgUpdateAt < BG_PROGRESS_THROTTLE_MS) {
    return;
  }
  lastBgUpdateAt = now;
  const pct = Math.max(0, Math.min(100, Math.round(progress01 * 100)));
  updateBackgroundDownloadNotification(title, subtitle, pct, indeterminate);
}

function endBackgroundSession(completion?: { title: string; subtitle: string }): void {
  if (Platform.OS !== 'android' || !isBackgroundDownloadSupported()) return;

  activeBgSessions = Math.max(0, activeBgSessions - 1);
  if (activeBgSessions === 0) {
    const shouldNotify = AppState.currentState !== 'active' && Boolean(completion);
    finishBackgroundDownloadNotification(
      completion?.title ?? null,
      completion?.subtitle ?? null,
      shouldNotify
    );
  }
}

const BROWSER_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36';

const ALLOWED_VIDEO_EXTS = new Set(['mp4', 'mov', 'webm', 'mkv', 'm4v', '3gp']);
const ALLOWED_IMAGE_EXTS = new Set(['jpg', 'png', 'gif', 'webp']);
const ALLOWED_AUDIO_EXTS = new Set(['mp3', 'm4a', 'aac', 'wav', 'ogg']);

const HEIF_AVIF_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'heim',
  'heis',
  'mif1',
  'msf1',
  'avif',
  'avis',
]);

const ANDROID_SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.[a-z0-9]+$/;

function getPlatformHeaders(targetUrl: string): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': BROWSER_UA,
    Accept: '*/*',
  };
  if (targetUrl.includes('tikwm.com')) {
    headers.Referer = 'https://www.tikwm.com/';
  } else if (
    targetUrl.includes('tiktok') ||
    targetUrl.includes('muscdn') ||
    targetUrl.includes('ibytedtos') ||
    targetUrl.includes('byteoversea')
  ) {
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

/**
 * Normalizes and whitelists extensions to values guaranteed to be recognized by
 * Android's MimeTypeMap so MediaStore routes files to video/image/audio collections.
 */
function normalizeExtension(
  rawExt: string | undefined,
  mediaType: 'video' | 'image' | 'audio'
): string {
  const fallback = mediaType === 'audio' ? 'mp3' : mediaType === 'image' ? 'jpg' : 'mp4';
  const cleaned = (rawExt || fallback).trim().replace(/^\./, '').toLowerCase();
  const mapped = cleaned === 'jpeg' || cleaned === 'jfif' ? 'jpg' : cleaned;

  if (mediaType === 'video') {
    return ALLOWED_VIDEO_EXTS.has(mapped) ? mapped : fallback;
  }
  if (mediaType === 'image') {
    return ALLOWED_IMAGE_EXTS.has(mapped) ? mapped : fallback;
  }
  return ALLOWED_AUDIO_EXTS.has(mapped) ? mapped : fallback;
}

/**
 * Strict ASCII allowlist required by Android's MimeTypeMap.getFileExtensionFromUrl(),
 * which rejects filenames containing punctuation (! , ' & @ + = [ ] etc.) or unencoded
 * non-ASCII characters (Arabic, emojis, typographic symbols) and returns "" -> MimeType(null).
 */
function sanitizeFilename(raw: string, fallbackPrefix = 'oxiv_media'): string {
  const ascii = raw
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);

  if (ascii) return ascii;

  const safeFallback = fallbackPrefix
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);

  return safeFallback || 'oxiv_media';
}

function sanitizeAlbumName(raw: string | undefined): string {
  const cleaned = (raw || 'Oxiv')
    .replace(/[\u0000-\u001F\u007F"*/:<>?\\|]+/g, '')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 64);
  return cleaned || 'Oxiv';
}

function getCacheDownloadDir(): Directory {
  const dir = new Directory(Paths.cache, 'oxiv_downloads');
  if (!dir.exists) {
    dir.create({ idempotent: true });
  }
  return dir;
}

function safeDeleteFile(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {}
}

function readMagicHeader(file: File): Uint8Array | null {
  try {
    const handle = file.open(FileMode.ReadOnly);
    try {
      return handle.readBytesSync(16);
    } finally {
      handle.close();
    }
  } catch {
    return null;
  }
}

function inspectDownloadedMedia(
  file: File,
  expectedType: 'video' | 'image' | 'audio'
): { valid: boolean; detectedExt?: string } {
  const header = readMagicHeader(file);
  if (!header || header.length < 4) {
    return { valid: true };
  }

  // Reject HTML / XML / JSON error pages returned with HTTP 200 by upstream CDNs
  let textSample = '';
  for (let i = 0; i < header.length; i++) {
    textSample += String.fromCharCode(header[i]);
  }
  const trimmed = textSample.trimStart().toLowerCase();
  if (
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html') ||
    trimmed.startsWith('<head') ||
    trimmed.startsWith('<?xml') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[')
  ) {
    return { valid: false };
  }

  // JPEG: FF D8 FF
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return { valid: true, detectedExt: 'jpg' };
  }

  // PNG: 89 50 4E 47
  if (
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return { valid: true, detectedExt: 'png' };
  }

  // GIF: GIF8
  if (
    header[0] === 0x47 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x38
  ) {
    return { valid: true, detectedExt: 'gif' };
  }

  // WebP: RIFF....WEBP
  if (
    header.length >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return { valid: true, detectedExt: 'webp' };
  }

  // ISO Base Media (MP4 / MOV / HEIF / AVIF): ....ftyp<brand>
  if (
    header.length >= 12 &&
    header[4] === 0x66 &&
    header[5] === 0x74 &&
    header[6] === 0x79 &&
    header[7] === 0x70
  ) {
    const brand = String.fromCharCode(
      header[8],
      header[9],
      header[10],
      header[11]
    ).toLowerCase();
    if (HEIF_AVIF_BRANDS.has(brand)) {
      return { valid: true };
    }
    if (expectedType === 'video') {
      return { valid: true, detectedExt: 'mp4' };
    }
    return { valid: true };
  }

  // WebM / Matroska: 1A 45 DF A3
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return { valid: true, detectedExt: expectedType === 'video' ? 'webm' : undefined };
  }

  return { valid: true };
}

function reconcileFileExtension(
  file: File,
  currentExt: string,
  detectedExt: string | undefined,
  expectedType: 'video' | 'image' | 'audio'
): File {
  if (!detectedExt || detectedExt === currentExt) return file;

  const isCompatible =
    (expectedType === 'image' && ALLOWED_IMAGE_EXTS.has(detectedExt)) ||
    (expectedType === 'video' && ALLOWED_VIDEO_EXTS.has(detectedExt));

  if (!isCompatible) return file;

  const currentName = file.name;
  const dotIdx = currentName.lastIndexOf('.');
  const stem = dotIdx > 0 ? currentName.slice(0, dotIdx) : sanitizeFilename(currentName);
  const nextName = `${stem}.${detectedExt}`;

  try {
    file.rename(nextName);
  } catch {
    // Keep original file if rename fails
  }
  return file;
}

function ensureAndroidSafeMediaFile(file: File, fallbackExt: string): File {
  const currentName = file.name;
  if (!ANDROID_SAFE_FILENAME_RE.test(currentName)) {
    const safeName = `oxiv_${Date.now()}.${fallbackExt}`;
    try {
      file.rename(safeName);
    } catch {
      // Proceed with existing URI
    }
  }
  return file;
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
async function saveLocalFileToGallery(
  file: File,
  albumName: string,
  fallbackExt: string
): Promise<void> {
  const safeFile = ensureAndroidSafeMediaFile(file, fallbackExt);
  const localUri = safeFile.uri;
  const safeAlbum = sanitizeAlbumName(albumName);

  try {
    const existingAlbum = await Album.get(safeAlbum);
    if (existingAlbum) {
      await Asset.create(localUri, existingAlbum);
      return;
    }
    await Album.create(safeAlbum, [localUri], true);
  } catch (err) {
    if (__DEV__) {
      console.warn('[Oxiv] Album save failed, falling back to default gallery:', err);
    }
    // Fallback: save directly to default Photos/Movies gallery if custom album fails on Android Scoped Storage
    await Asset.create(localUri);
  }
}

async function executeNativeDownload(
  url: string,
  destFile: File,
  headers: Record<string, string> | undefined,
  progressHandler: (data: { bytesWritten: number; totalBytes: number }) => void
): Promise<File> {
  if (Platform.OS === 'ios') {
    safeDeleteFile(destFile);
    const task = new DownloadTask(url, destFile, {
      headers,
      sessionType: 'background',
      deferBackgroundSessionCompletion: true,
      onProgress: progressHandler,
    });
    try {
      const completed = await task.downloadAsync();
      if (!completed) {
        throw new Error('Download was paused unexpectedly.');
      }
      return completed;
    } finally {
      task.acknowledgeBackgroundCompletionAsync().catch(() => {});
      task.release();
    }
  }

  return File.downloadFileAsync(url, destFile, {
    idempotent: true,
    headers,
    onProgress: progressHandler,
  });
}

/**
 * Downloads directly from origin CDN first (fast, no Vercel 4.5 MB serverless limit),
 * and falls back seamlessly to the Oxiv streaming proxy if the CDN blocks direct access
 * or returns a non-media HTML/JSON error page.
 */
async function downloadWithFallback(params: {
  mediaUrl: string;
  apiBaseUrl: string;
  filename: string;
  destFile: File;
  expectedType: 'video' | 'image' | 'audio';
  ext: string;
  onProgress?: SaveProgressCallback;
}): Promise<File> {
  const { mediaUrl, apiBaseUrl, filename, destFile, expectedType, ext, onProgress } = params;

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
    const direct = await executeNativeDownload(
      mediaUrl,
      destFile,
      getPlatformHeaders(mediaUrl),
      progressHandler
    );
    if (direct.exists && direct.size > 0) {
      const inspection = inspectDownloadedMedia(direct, expectedType);
      if (inspection.valid) {
        return reconcileFileExtension(direct, ext, inspection.detectedExt, expectedType);
      }
      safeDeleteFile(direct);
    }
  } catch {
    safeDeleteFile(destFile);
    // Fall through to proxy
  }

  // Attempt 2: Oxiv Streaming Proxy fallback
  const proxyUrl = buildProxyDownloadUrl(apiBaseUrl, mediaUrl, filename);
  const proxied = await executeNativeDownload(proxyUrl, destFile, undefined, progressHandler);

  if (!proxied.exists || proxied.size <= 0) {
    safeDeleteFile(proxied);
    throw new Error('Downloaded file was empty.');
  }

  const proxyInspection = inspectDownloadedMedia(proxied, expectedType);
  if (!proxyInspection.valid) {
    safeDeleteFile(proxied);
    throw new Error('INVALID_MEDIA_PAYLOAD');
  }

  return reconcileFileExtension(proxied, ext, proxyInspection.detectedExt, expectedType);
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
  platform?: string;
  apiBaseUrl: string;
  albumName: string;
  forceShare?: boolean;
  notificationLabels?: BackgroundNotificationLabels;
  onProgress?: SaveProgressCallback;
}): Promise<void> {
  const {
    format,
    title,
    platform,
    apiBaseUrl,
    albumName,
    forceShare = false,
    notificationLabels = DEFAULT_BG_LABELS,
    onProgress,
  } = params;

  const isVisualMedia = format.type === 'video' || format.type === 'image';
  const shouldSaveToGallery = isVisualMedia && !forceShare;

  if (shouldSaveToGallery) {
    const granted = await ensureGalleryPermission();
    if (!granted) {
      throw new Error('PERMISSION_DENIED');
    }
  }

  const mediaType: 'video' | 'image' | 'audio' =
    format.type === 'audio' ? 'audio' : format.type === 'image' ? 'image' : 'video';
  const ext = normalizeExtension(format.extension, mediaType);
  const fallbackPrefix = platform ? `oxiv_${platform}` : 'oxiv_media';
  const safeBase = sanitizeFilename(title || fallbackPrefix, fallbackPrefix);
  const filename = `${safeBase}_${Date.now()}.${ext}`;
  const destFile = new File(getCacheDownloadDir(), filename);

  onProgress?.({ stage: 'downloading', progress: 0 });
  beginBackgroundSession(notificationLabels.activeTitle, notificationLabels.fetchingSubtitle);

  let completion: { title: string; subtitle: string } | undefined;
  try {
    const downloadedFile = await downloadWithFallback({
      mediaUrl: format.downloadUrl,
      apiBaseUrl,
      filename,
      destFile,
      expectedType: mediaType,
      ext,
      onProgress: (info) => {
        onProgress?.(info);
        const pct = Math.round(info.progress * 100);
        updateBackgroundSession(
          notificationLabels.activeTitle,
          pct > 0
            ? notificationLabels.downloadingSubtitle(pct)
            : notificationLabels.fetchingSubtitle,
          info.progress,
          pct <= 0
        );
      },
    });

    onProgress?.({ stage: 'saving', progress: 1 });
    updateBackgroundSession(
      notificationLabels.activeTitle,
      notificationLabels.savingSubtitle,
      1,
      true,
      true
    );

    if (shouldSaveToGallery) {
      try {
        await saveLocalFileToGallery(downloadedFile, albumName, ext);
      } finally {
        safeDeleteFile(downloadedFile);
      }
      completion = {
        title: notificationLabels.completedTitle,
        subtitle: notificationLabels.completedSingleSubtitle(sanitizeAlbumName(albumName)),
      };
    } else {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        throw new Error('Sharing is unavailable on this device.');
      }
      await Sharing.shareAsync(downloadedFile.uri, {
        dialogTitle: downloadedFile.name,
      });
    }
  } catch (err) {
    completion = {
      title: notificationLabels.failedTitle,
      subtitle: notificationLabels.failedSubtitle,
    };
    throw err;
  } finally {
    endBackgroundSession(completion);
  }
}

/**
 * Batch-downloads all items of a carousel/album directly into the Oxiv Gallery album.
 */
export async function downloadCollectionToGallery(params: {
  items: MediaItem[];
  title: string;
  platform?: string;
  apiBaseUrl: string;
  albumName: string;
  notificationLabels?: BackgroundNotificationLabels;
  onItemProgress?: (current: number, total: number, itemProgress: number) => void;
}): Promise<number> {
  const {
    items,
    title,
    platform,
    apiBaseUrl,
    albumName,
    notificationLabels = DEFAULT_BG_LABELS,
    onItemProgress,
  } = params;

  const granted = await ensureGalleryPermission();
  if (!granted) {
    throw new Error('PERMISSION_DENIED');
  }

  const dir = getCacheDownloadDir();
  const fallbackPrefix = platform ? `oxiv_${platform}` : 'oxiv_album';
  const safeBase = sanitizeFilename(title || fallbackPrefix, fallbackPrefix);
  let savedCount = 0;

  beginBackgroundSession(
    notificationLabels.activeTitle,
    notificationLabels.batchSubtitle(1, items.length)
  );

  let completion: { title: string; subtitle: string } | undefined;
  try {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const mediaType: 'video' | 'image' = item.type === 'video' ? 'video' : 'image';
      const ext = normalizeExtension(item.extension, mediaType);
      const filename = `${safeBase}_${i + 1}_${Date.now()}.${ext}`;
      const destFile = new File(dir, filename);

      onItemProgress?.(i + 1, items.length, 0);
      updateBackgroundSession(
        notificationLabels.activeTitle,
        notificationLabels.batchSubtitle(i + 1, items.length),
        i / items.length,
        false,
        true
      );

      const downloaded = await downloadWithFallback({
        mediaUrl: item.url,
        apiBaseUrl,
        filename,
        destFile,
        expectedType: mediaType,
        ext,
        onProgress: ({ progress }) => {
          onItemProgress?.(i + 1, items.length, progress);
          const overall = (i + progress) / items.length;
          updateBackgroundSession(
            notificationLabels.activeTitle,
            notificationLabels.batchSubtitle(i + 1, items.length),
            overall,
            false
          );
        },
      });

      try {
        await saveLocalFileToGallery(downloaded, albumName, ext);
        savedCount += 1;
      } finally {
        safeDeleteFile(downloaded);
      }
    }

    completion = {
      title: notificationLabels.completedTitle,
      subtitle: notificationLabels.completedBatchSubtitle(
        savedCount,
        sanitizeAlbumName(albumName)
      ),
    };
    return savedCount;
  } catch (err) {
    completion = {
      title: notificationLabels.failedTitle,
      subtitle: notificationLabels.failedSubtitle,
    };
    throw err;
  } finally {
    endBackgroundSession(completion);
  }
}

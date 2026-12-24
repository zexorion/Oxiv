export type Platform = 'tiktok' | 'instagram' | 'pinterest' | 'x' | 'facebook' | 'unknown';

export interface MediaFormat {
  id: string;
  type: 'video' | 'audio' | 'image' | 'archive';
  label: string;
  resolution?: string;
  quality?: string;
  extension: string;
  size: string;
  downloadUrl: string;
  isLossless?: boolean;
}

export interface MediaAuthor {
  name: string;
  handle: string;
  avatar?: string;
}

export interface MediaItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  thumbnail: string;
  resolution?: string;
  extension: string;
  size?: string;
  label?: string;
}

export interface MediaResult {
  id: string;
  originalUrl: string;
  platform: Platform;
  title: string;
  description?: string;
  author: MediaAuthor;
  thumbnail: string;
  duration?: string;
  dimensions?: string;
  extractedAt: string;
  formats: MediaFormat[];
  items?: MediaItem[];
  isCollection?: boolean;
  itemCount?: number;
  truncated?: boolean;
  totalAvailable?: number;
  stats?: {
    views?: string;
    likes?: string;
    shares?: string;
  };
  mediaSource?: 'direct' | 'quoted';
}

export type ExtractionStatus = 'idle' | 'extracting' | 'success' | 'error';

export interface RecentExtraction {
  id: string;
  url: string;
  title: string;
  platform: Platform;
  thumbnail?: string;
  timestamp: number;
}

export type ExtractionErrorCode =
  | 'INVALID_URL'
  | 'UNSUPPORTED_PLATFORM'
  | 'PIPELINE_PENDING'
  | 'MEDIA_UNREACHABLE'
  | 'GATEWAY_TIMEOUT'
  | 'RATE_LIMITED'
  | 'EXTRACTION_FAILED';

export interface ExtractionError {
  code: ExtractionErrorCode;
  message: string;
  technicalDetail?: string;
  platform?: Platform | string;
  platformName?: string;
  statusHint?: number;
}

export type ApiResponse =
  | {
      success: true;
      data: MediaResult;
    }
  | {
      success: false;
      error: ExtractionError;
    };

export type StreamStepStatus = 'pending' | 'active' | 'done' | 'error';

export interface StreamStepState {
  id: 'resolve' | 'fetch' | 'ready';
  label: string;
  detail: string;
  status: StreamStepStatus;
  latencyMs?: number;
}

export interface DownloadState {
  status: 'idle' | 'downloading' | 'saving' | 'saved' | 'error';
  progress: number; // 0..1
  bytesWritten?: number;
  totalBytes?: number;
  batchCurrent?: number;
  batchTotal?: number;
  error?: string;
}

export interface AppSettings {
  apiBaseUrl: string;
  autoDetectClipboard: boolean;
  hapticsEnabled: boolean;
  saveAlbumName: string;
}

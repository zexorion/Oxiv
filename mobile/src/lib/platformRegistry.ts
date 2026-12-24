import { Platform } from '@/types';

export type PlatformStatus = 'live' | 'next' | 'planned' | 'unsupported';

export interface PlatformEntry {
  id: string;
  name: string;
  domains: string[];
  status: PlatformStatus;
  formats?: string;
}

export const PLATFORM_REGISTRY: PlatformEntry[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    domains: ['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
    status: 'live',
    formats: 'MP4 (no watermark), MP3 audio, slideshows',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    domains: [
      'pinterest.com',
      'pin.it',
      'pinterest.co.uk',
      'pinterest.ca',
      'pinterest.de',
      'pinterest.fr',
      'pinterest.es',
      'pinterest.it',
      'pinterest.jp',
      'pinterest.at',
      'pinterest.ch',
      'pinimg.com',
    ],
    status: 'live',
    formats: 'Original master image, progressive MP4',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    domains: ['facebook.com', 'fb.watch', 'fb.com', 'm.facebook.com', 'web.facebook.com'],
    status: 'live',
    formats: 'HD/SD MP4 video & reels, M4A audio, 2048px photos & albums',
  },
  {
    id: 'x',
    name: 'X',
    domains: ['x.com', 'twitter.com', 't.co', 'mobile.twitter.com', 'm.twitter.com'],
    status: 'live',
    formats: 'HD/SD MP4 video, original master photos, animated GIFs',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    domains: ['instagram.com', 'instagr.am'],
    status: 'live',
    formats: 'HD Reel MP4, master photos, multi-item carousels',
  },
  {
    id: 'reddit',
    name: 'Reddit',
    domains: ['reddit.com', 'redd.it', 'v.redd.it', 'old.reddit.com'],
    status: 'unsupported',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    domains: ['snapchat.com', 'story.snapchat.com'],
    status: 'unsupported',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    domains: ['twitch.tv', 'clips.twitch.tv'],
    status: 'unsupported',
  },
  {
    id: 'vimeo',
    name: 'Vimeo',
    domains: ['vimeo.com', 'player.vimeo.com'],
    status: 'unsupported',
  },
  {
    id: 'threads',
    name: 'Threads',
    domains: ['threads.net'],
    status: 'unsupported',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    domains: ['linkedin.com'],
    status: 'unsupported',
  },
  {
    id: 'tumblr',
    name: 'Tumblr',
    domains: ['tumblr.com'],
    status: 'unsupported',
  },
];

export const LIVE_PLATFORMS: Platform[] = ['tiktok', 'instagram', 'pinterest', 'facebook', 'x'];

export interface LookupResult {
  platform: PlatformEntry | null;
  isValidUrl: boolean;
  rawHostname?: string;
  status: PlatformStatus | 'invalid' | 'no-match';
}

export function sanitizeUrlInput(input: string): string {
  return input
    .replace(/[\u200B-\u200D\uFEFF\u200E\u200F\u202A-\u202E]/g, '')
    .trim();
}

/**
 * Extracts the first http(s) URL from arbitrary shared text
 * (e.g. TikTok/X share sheets often prepend captions before the URL).
 */
export function extractFirstUrl(rawText: string): string {
  const cleaned = sanitizeUrlInput(rawText);
  const match = cleaned.match(/https?:\/\/[^\s<>"']+/i);
  if (match) {
    return match[0].replace(/[.,!?;:)\]]+$/, '');
  }
  return cleaned;
}

export function extractHostname(input: string): string | null {
  const trimmed = sanitizeUrlInput(input).replace(/^['"`\s]+|['"`\s]+$/g, '');
  if (!trimmed) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

export function lookupPlatform(inputUrl: string): LookupResult {
  const hostname = extractHostname(inputUrl);

  if (!hostname) {
    return {
      platform: null,
      isValidUrl: false,
      status: 'invalid',
    };
  }

  for (const entry of PLATFORM_REGISTRY) {
    for (const domain of entry.domains) {
      if (hostname === domain || hostname.endsWith(`.${domain}`)) {
        return {
          platform: entry,
          isValidUrl: true,
          rawHostname: hostname,
          status: entry.status,
        };
      }
    }
  }

  return {
    platform: null,
    isValidUrl: true,
    rawHostname: hostname,
    status: 'no-match',
  };
}

export function detectPlatform(url: string): Platform {
  const { platform } = lookupPlatform(url);
  if (platform && LIVE_PLATFORMS.includes(platform.id as Platform)) {
    return platform.id as Platform;
  }
  return 'unknown';
}

export function getPlatformDisplayName(platform: Platform): string {
  const entry = PLATFORM_REGISTRY.find((p) => p.id === platform);
  return entry?.name ?? 'Media';
}

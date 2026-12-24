import { MediaResult, MediaFormat, MediaItem } from '@/types';
import { ExtractionPipelineError } from './errors';
import { getRealContentLength, formatBytes, formatDuration, formatCount, sanitizeUrl } from './utils';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface TikWMResponse {
  code: number;
  msg: string;
  processed_time?: number;
  data?: {
    id: string;
    region?: string;
    title?: string;
    cover?: string;
    origin_cover?: string;
    dynamic_cover?: string;
    duration?: number;
    play?: string;
    wmplay?: string;
    hdplay?: string;
    size?: number;
    wm_size?: number;
    hd_size?: number;
    images?: string[];
    music?: string;
    music_info?: {
      id?: string;
      title?: string;
      play?: string;
      author?: string;
      duration?: number;
    };
    play_count?: number;
    digg_count?: number;
    comment_count?: number;
    share_count?: number;
    download_count?: number;
    author?: {
      id?: string;
      unique_id?: string;
      nickname?: string;
      avatar?: string;
    };
  };
}

interface TikTokOEmbed {
  title?: string;
  author_name?: string;
  author_unique_id?: string;
  thumbnail_url?: string;
}

/**
 * Resolves shortened TikTok URLs (e.g. vt.tiktok.com, vm.tiktok.com) to canonical URLs.
 */
export async function resolveTikTokUrl(inputUrl: string): Promise<string> {
  const cleanUrl = sanitizeUrl(inputUrl);
  try {
    const res = await fetch(cleanUrl, {
      method: 'HEAD',
      headers: { 'User-Agent': BROWSER_UA },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    });
    return res.url || cleanUrl;
  } catch {
    try {
      const res = await fetch(cleanUrl, {
        method: 'GET',
        headers: { 'User-Agent': BROWSER_UA },
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      });
      return res.url || cleanUrl;
    } catch {
      return cleanUrl;
    }
  }
}

async function fetchTikTokOEmbed(canonicalUrl: string): Promise<TikTokOEmbed | null> {
  try {
    const res = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(canonicalUrl)}`,
      {
        headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as TikTokOEmbed;
  } catch {
    return null;
  }
}

async function parseTikWMData(json: TikWMResponse, canonicalUrl: string): Promise<MediaResult | null> {
  if (json.code !== 0 || !json.data) return null;

  const d = json.data;
  const isSlideshow = Array.isArray(d.images) && d.images.length > 0;
  const rawImages = d.images || [];
  const videoUrl = d.hdplay || d.play || '';
  const audioUrl = d.music || d.music_info?.play || '';
  const coverUrl = d.dynamic_cover || d.origin_cover || d.cover || (rawImages[0] ?? '');
  const realVideoSize = d.hd_size || d.size;

  const formats: MediaFormat[] = [];
  const items: MediaItem[] | undefined = isSlideshow
    ? await Promise.all(
        rawImages.map(async (imgUrl, idx) => {
          const fullImg = imgUrl.startsWith('http') ? imgUrl : `https://www.tikwm.com${imgUrl}`;
          const realImageBytes = await getRealContentLength(fullImg);
          return {
            id: `tt-img-${d.id}-${idx + 1}`,
            type: 'image' as const,
            url: fullImg,
            thumbnail: fullImg,
            extension: 'JPG',
            size: formatBytes(realImageBytes),
            label: `Photo ${idx + 1}`,
          };
        })
      )
    : undefined;

  if (isSlideshow && items && items.length > 0) {
    if (items.length >= 2) {
      formats.push({
        id: `tt-zip-${d.id}`,
        type: 'archive',
        label: `All Photos (${items.length} Images)`,
        quality: 'Lossless ZIP Package',
        extension: 'ZIP',
        size: `${items.length} Files`,
        downloadUrl: '#zip',
        isLossless: true,
      });

      for (const item of items) {
        formats.push({
          id: item.id,
          type: 'image',
          label: item.label || 'Original Photo',
          quality: 'Original Master',
          extension: 'JPG',
          size: item.size || 'Direct Stream',
          downloadUrl: item.url,
          isLossless: true,
        });
      }
    } else {
      formats.push({
        id: items[0].id,
        type: 'image',
        label: 'Original Photo',
        quality: 'Original Master',
        extension: 'JPG',
        size: items[0].size || 'Direct Stream',
        downloadUrl: items[0].url,
        isLossless: true,
      });
    }
  } else if (videoUrl) {
    const fullVideoUrl = videoUrl.startsWith('http') ? videoUrl : `https://www.tikwm.com${videoUrl}`;
    formats.push({
      id: `tt-video-${d.id}`,
      type: 'video',
      label: 'Original Video (No Watermark)',
      quality: 'Original Master',
      extension: 'MP4',
      size: formatBytes(realVideoSize),
      downloadUrl: fullVideoUrl,
      isLossless: true,
    });
  }

  if (audioUrl) {
    const fullAudioUrl = audioUrl.startsWith('http') ? audioUrl : `https://www.tikwm.com${audioUrl}`;
    const realAudioBytes = await getRealContentLength(fullAudioUrl);

    formats.push({
      id: `tt-audio-${d.id}`,
      type: 'audio',
      label: 'Isolated Soundtrack',
      quality: 'Studio Audio',
      extension: 'MP3',
      size: formatBytes(realAudioBytes),
      downloadUrl: fullAudioUrl,
      isLossless: true,
    });
  }

  if (formats.length === 0) return null;

  const primaryThumbnail =
    (items && items[0]?.url) ||
    (coverUrl.startsWith('http') ? coverUrl : `https://www.tikwm.com${coverUrl}`);

  const cleanTitle = d.title?.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  return {
    id: `tt-${d.id}`,
    originalUrl: canonicalUrl,
    platform: 'tiktok',
    title: cleanTitle || (isSlideshow ? `TikTok Photo Slideshow (${d.id})` : `TikTok Video (${d.id})`),
    description: cleanTitle || undefined,
    author: {
      name: d.author?.nickname || d.author?.unique_id || 'TikTok Creator',
      handle: d.author?.unique_id ? `@${d.author.unique_id}` : '@tiktok.creator',
      avatar: d.author?.avatar,
    },
    thumbnail: primaryThumbnail,
    duration: isSlideshow ? undefined : formatDuration(d.duration),
    isCollection: isSlideshow && (items?.length ?? 0) >= 2,
    itemCount: items?.length,
    items,
    extractedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
    formats,
    stats: {
      views: formatCount(d.play_count),
      likes: formatCount(d.digg_count),
      shares: formatCount(d.share_count),
    },
  };
}

/**
 * Tier 1 & 2: TikWM API (GET first with browser headers to avoid Cloudflare POST 403, then POST).
 */
async function fetchFromTikWM(canonicalUrl: string): Promise<MediaResult | null> {
  // Attempt 1A: GET request with browser Referer/Origin
  try {
    const res = await fetch(
      `https://www.tikwm.com/api/?url=${encodeURIComponent(canonicalUrl)}&hd=1`,
      {
        method: 'GET',
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'application/json, text/plain, */*',
          Referer: 'https://www.tikwm.com/',
          Origin: 'https://www.tikwm.com',
        },
        signal: AbortSignal.timeout(10000),
      }
    );
    if (res.ok) {
      const json = (await res.json()) as TikWMResponse;
      const parsed = await parseTikWMData(json, canonicalUrl);
      if (parsed) return parsed;
    }
  } catch {
    // Fall through to POST
  }

  // Attempt 1B: POST request
  try {
    const formData = new URLSearchParams();
    formData.append('url', canonicalUrl);
    formData.append('hd', '1');

    const res = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'User-Agent': BROWSER_UA,
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Referer: 'https://www.tikwm.com/',
        Origin: 'https://www.tikwm.com',
      },
      body: formData.toString(),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const json = (await res.json()) as TikWMResponse;
      const parsed = await parseTikWMData(json, canonicalUrl);
      if (parsed) return parsed;
    }
  } catch {
    // Fall through to Tier 2 provider
  }

  return null;
}

/**
 * Tier 3 Fallback: TikVideo.app AJAX parser + TikTok oEmbed metadata.
 * Completely independent from TikWM so Cloudflare 403/429 on Vercel IPs never breaks TikTok.
 */
async function fetchFromTikVideo(canonicalUrl: string): Promise<MediaResult | null> {
  try {
    const [res, oembed] = await Promise.all([
      fetch('https://tikvideo.app/api/ajaxSearch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': BROWSER_UA,
          Accept: 'application/json, text/plain, */*',
          Origin: 'https://tikvideo.app',
          Referer: 'https://tikvideo.app/',
        },
        body: new URLSearchParams({ q: canonicalUrl, lang: 'en' }).toString(),
        signal: AbortSignal.timeout(12000),
      }),
      fetchTikTokOEmbed(canonicalUrl),
    ]);

    if (!res.ok) return null;
    const json = (await res.json()) as { status?: string; data?: string };
    if (json.status !== 'ok' || !json.data) return null;

    const html = json.data;
    const idMatch = canonicalUrl.match(/\/(?:video|photo)\/(\d+)/);
    const postId = idMatch?.[1] || String(Date.now());

    // Extract anchor links & labels
    const anchorMatches = [...html.matchAll(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
    let hdVideoUrl: string | null = null;
    let directVideoUrl: string | null = null;
    let mp3Url: string | null = null;
    const photoUrls: string[] = [];

    for (const m of anchorMatches) {
      const href = m[1].replace(/&amp;/g, '&');
      const label = m[2].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().toLowerCase();

      if (label.includes('mp3') || label.includes('audio')) {
        if (!mp3Url) mp3Url = href;
      } else if (label.includes('download image') || label.includes('download photo')) {
        if (!photoUrls.includes(href)) photoUrls.push(href);
      } else if (label.includes('mp4 hd')) {
        if (!hdVideoUrl) hdVideoUrl = href;
      } else if (label.includes('mp4')) {
        // Prefer direct tiktokcdn URLs when available
        if (!directVideoUrl || href.includes('tiktokcdn')) {
          directVideoUrl = href;
        }
      }
    }

    const coverMatch = html.match(/<img[^>]+src="(https?:\/\/[^"]+)"/i);
    const titleMatch = html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
    const htmlTitle = titleMatch?.[1]?.replace(/<[^>]+>/g, '').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

    const formats: MediaFormat[] = [];
    let items: MediaItem[] | undefined;

    if (photoUrls.length > 0) {
      items = photoUrls.map((pUrl, idx) => ({
        id: `tt-img-${postId}-${idx + 1}`,
        type: 'image',
        url: pUrl,
        thumbnail: pUrl,
        extension: 'JPG',
        size: 'Direct Stream',
        label: `Photo ${idx + 1}`,
      }));

      if (items.length >= 2) {
        formats.push({
          id: `tt-zip-${postId}`,
          type: 'archive',
          label: `All Photos (${items.length} Images)`,
          quality: 'Lossless ZIP Package',
          extension: 'ZIP',
          size: `${items.length} Files`,
          downloadUrl: '#zip',
          isLossless: true,
        });
      }

      for (const item of items) {
        formats.push({
          id: item.id,
          type: 'image',
          label: item.label || 'Original Photo',
          quality: 'Original Master',
          extension: 'JPG',
          size: item.size || 'Direct Stream',
          downloadUrl: item.url,
          isLossless: true,
        });
      }
    } else {
      const bestVideo = directVideoUrl || hdVideoUrl;
      if (bestVideo) {
        const bytes = await getRealContentLength(bestVideo);
        formats.push({
          id: `tt-video-${postId}`,
          type: 'video',
          label: 'Original Video (No Watermark)',
          quality: 'Original Master',
          extension: 'MP4',
          size: bytes && bytes > 0 ? formatBytes(bytes) : 'Direct Stream',
          downloadUrl: bestVideo,
          isLossless: true,
        });
      }
      if (hdVideoUrl && directVideoUrl && hdVideoUrl !== directVideoUrl) {
        formats.push({
          id: `tt-video-hd-${postId}`,
          type: 'video',
          label: 'HD Video (Mirror)',
          quality: 'HD Master',
          extension: 'MP4',
          size: 'Direct Stream',
          downloadUrl: hdVideoUrl,
          isLossless: true,
        });
      }
    }

    if (mp3Url) {
      const audioBytes = await getRealContentLength(mp3Url);
      formats.push({
        id: `tt-audio-${postId}`,
        type: 'audio',
        label: 'Isolated Soundtrack',
        quality: 'Studio Audio',
        extension: 'MP3',
        size: audioBytes && audioBytes > 0 ? formatBytes(audioBytes) : 'Direct Stream',
        downloadUrl: mp3Url,
        isLossless: true,
      });
    }

    if (formats.length === 0) return null;

    const handleMatch = canonicalUrl.match(/@([A-Za-z0-9._]+)/);
    const handle = oembed?.author_unique_id || handleMatch?.[1] || 'tiktok.creator';
    const authorName = oembed?.author_name || handle;
    const finalTitle =
      oembed?.title?.trim() ||
      htmlTitle ||
      (items && items.length > 0 ? `TikTok Photo Slideshow (${postId})` : `TikTok Video (${postId})`);

    return {
      id: `tt-${postId}`,
      originalUrl: canonicalUrl,
      platform: 'tiktok',
      title: finalTitle,
      description: finalTitle,
      author: {
        name: authorName,
        handle: `@${handle.replace(/^@/, '')}`,
      },
      thumbnail: oembed?.thumbnail_url || coverMatch?.[1] || items?.[0]?.url || '',
      isCollection: Boolean(items && items.length >= 2),
      itemCount: items?.length,
      items,
      extractedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
      formats,
    };
  } catch {
    return null;
  }
}

/**
 * Main TikTok Extractor with 3-tier stateless fallback (TikWM GET -> TikWM POST -> TikVideo.app).
 */
export async function extractTikTok(url: string): Promise<MediaResult> {
  const cleanUrl = sanitizeUrl(url);
  const canonicalUrl = await resolveTikTokUrl(cleanUrl);

  // Tier 1 & 2: TikWM
  const primary = await fetchFromTikWM(canonicalUrl);
  if (primary && primary.formats.length > 0) {
    return primary;
  }

  // Tier 3: Independent TikVideo.app fallback
  const fallback = await fetchFromTikVideo(canonicalUrl);
  if (fallback && fallback.formats.length > 0) {
    return fallback;
  }

  throw new ExtractionPipelineError(
    'MEDIA_UNREACHABLE',
    'Unable to extract TikTok post. Please verify that the link is public and try again.',
    {
      platform: 'tiktok',
      statusHint: 422,
    }
  );
}

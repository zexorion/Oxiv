import { MediaResult, MediaFormat, MediaItem, MediaAuthor } from '@/types';
import { ExtractionPipelineError } from './errors';
import { getRealContentLength, formatBytes, formatDuration, formatCount, sanitizeUrl } from './utils';

// ─── Strict TypeScript Interfaces for Normalized X Payloads ───

export interface SyndicationVideoVariant {
  bitrate?: number;
  content_type: string;
  url: string;
}

export interface SyndicationVideoInfo {
  aspect_ratio: [number, number];
  duration_millis?: number;
  variants: SyndicationVideoVariant[];
}

export interface SyndicationMediaPhoto {
  type: 'photo';
  media_url_https: string;
  original_info?: {
    width: number;
    height: number;
  };
  sizes?: {
    large?: { w: number; h: number };
    medium?: { w: number; h: number };
    small?: { w: number; h: number };
    thumb?: { w: number; h: number };
  };
  ext_alt_text?: string;
}

export interface SyndicationMediaVideo {
  type: 'video';
  media_url_https: string;
  video_info: SyndicationVideoInfo;
  original_info?: {
    width: number;
    height: number;
  };
}

export interface SyndicationMediaAnimatedGif {
  type: 'animated_gif';
  media_url_https: string;
  video_info: SyndicationVideoInfo;
  original_info?: {
    width: number;
    height: number;
  };
}

export type SyndicationMediaItem =
  | SyndicationMediaPhoto
  | SyndicationMediaVideo
  | SyndicationMediaAnimatedGif;

export interface SyndicationUser {
  id_str: string;
  name: string;
  screen_name: string;
  profile_image_url_https?: string;
  verified?: boolean;
  is_blue_verified?: boolean;
}

export interface SyndicationTweetResponse {
  __typename?: string;
  id_str?: string;
  text?: string;
  created_at?: string;
  favorite_count?: number;
  conversation_count?: number;
  retweet_count?: number;
  view_count?: number;
  user?: SyndicationUser;
  mediaDetails?: SyndicationMediaItem[];
  quoted_tweet?: SyndicationTweetResponse;
  possibly_sensitive?: boolean;
  error?: string;
}

// ─── Strict Interfaces for FxTwitter API ───

interface FxTwitterAuthor {
  id?: string;
  name?: string;
  screen_name?: string;
  avatar_url?: string;
}

interface FxTwitterPhoto {
  type?: 'photo';
  id?: string;
  url: string;
  width?: number;
  height?: number;
  altText?: string;
}

interface FxTwitterVideoFormat {
  url: string;
  bitrate?: number;
  container?: string;
  content_type?: string;
}

interface FxTwitterVideo {
  type?: 'video' | 'gif';
  id?: string;
  url: string;
  thumbnail_url?: string;
  duration?: number;
  width?: number;
  height?: number;
  format?: string;
  formats?: FxTwitterVideoFormat[];
  variants?: SyndicationVideoVariant[];
}

interface FxTwitterMedia {
  all?: Array<FxTwitterPhoto | FxTwitterVideo>;
  photos?: FxTwitterPhoto[];
  videos?: FxTwitterVideo[];
}

interface FxTwitterTweet {
  id?: string;
  url?: string;
  text?: string;
  created_at?: string;
  author?: FxTwitterAuthor;
  likes?: number;
  retweets?: number;
  replies?: number;
  views?: number | null;
  media?: FxTwitterMedia;
  quote?: FxTwitterTweet | null;
  possibly_sensitive?: boolean;
}

interface FxTwitterResponse {
  code?: number;
  message?: string;
  tweet?: FxTwitterTweet | null;
}

// ─── Strict Interfaces for VxTwitter API ───

interface VxTwitterMediaItem {
  type: 'image' | 'video' | 'gif';
  url: string;
  thumbnail_url?: string;
  duration_millis?: number;
  size?: {
    width: number;
    height: number;
  };
  altText?: string | null;
}

interface VxTwitterResponse {
  tweetID?: string;
  conversationID?: string;
  text?: string;
  date?: string;
  user_name?: string;
  user_screen_name?: string;
  user_profile_image_url?: string;
  likes?: number;
  retweets?: number;
  replies?: number;
  hasMedia?: boolean;
  media_extended?: VxTwitterMediaItem[];
  qrt?: VxTwitterResponse | null;
  possibly_sensitive?: boolean;
}

const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const OXIV_API_UA = 'Oxiv/1.0 (+https://github.com/zexorion/Oxiv)';

/**
 * Derives the deterministic syndication validation token computed by official X embed widgets.
 */
export function getSyndicationToken(id: string): string {
  return ((Number(id) / 1e15) * Math.PI)
    .toString(36)
    .replace(/(0+|\.)/g, '');
}

/**
 * Resolves shortened t.co links via HTTP redirect traversal to obtain canonical URL.
 */
export async function resolveXShortlink(inputUrl: string): Promise<string> {
  try {
    const res = await fetch(inputUrl, {
      method: 'HEAD',
      redirect: 'follow',
      headers: {
        'User-Agent': DESKTOP_CHROME_UA,
      },
    });
    return res.url || inputUrl;
  } catch {
    return inputUrl;
  }
}

/**
 * Normalizes input URL and extracts the numeric tweet status snowflake ID.
 */
export function extractTweetId(inputUrl: string): string | null {
  const sanitized = sanitizeUrl(inputUrl);
  if (!sanitized) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(sanitized) ? sanitized : `https://${sanitized}`;
    const parsed = new URL(withProtocol);
    const match = parsed.pathname.match(/\/status\/(\d+)/i);
    if (match && match[1]) {
      return match[1];
    }
  } catch {
    // Fall back to regex scan if URL constructor fails
  }

  const fallbackMatch = sanitized.match(/(?:status\/|status%2F)(\d+)/i);
  if (fallbackMatch && fallbackMatch[1]) {
    return fallbackMatch[1];
  }

  // Bare status ID string
  if (/^\d{1,30}$/.test(sanitized)) {
    return sanitized;
  }

  return null;
}

/**
 * Extracts resolution label from variant URL (e.g. vid/avc1/1080x1920/file.mp4 -> 1080x1920).
 */
function extractResolutionFromUrl(url: string): string | undefined {
  const match = url.match(/\/(\d+x\d+)\//);
  return match ? match[1] : undefined;
}

/**
 * Safely applies a Twitter CDN `name` size parameter (`orig`, `small`, `large`)
 * without duplicating query strings.
 */
function withTwitterImageSize(rawUrl: string, size: 'orig' | 'small' | 'large'): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('name', size);
    return parsed.toString();
  } catch {
    const base = rawUrl.split('?')[0];
    return `${base}?name=${size}`;
  }
}

/**
 * Normalizes a FxTwitter tweet object into Oxiv's canonical SyndicationTweetResponse shape.
 */
function normalizeFxTwitterTweet(tweet: FxTwitterTweet): SyndicationTweetResponse {
  const mediaDetails: SyndicationMediaItem[] = [];

  const photos = tweet.media?.photos || [];
  const videos = tweet.media?.videos || [];

  // Preserve unified ordering when `media.all` is present
  const rawAll = tweet.media?.all && tweet.media.all.length > 0
    ? tweet.media.all
    : [...videos, ...photos];

  for (const entry of rawAll) {
    if (entry.type === 'video' || entry.type === 'gif') {
      const videoEntry = entry as FxTwitterVideo;
      const isGif = videoEntry.type === 'gif';
      const variants: SyndicationVideoVariant[] = [];

      if (videoEntry.variants && videoEntry.variants.length > 0) {
        for (const v of videoEntry.variants) {
          if (v.url) {
            variants.push({
              url: v.url,
              bitrate: v.bitrate,
              content_type: v.content_type || 'video/mp4',
            });
          }
        }
      } else if (videoEntry.formats && videoEntry.formats.length > 0) {
        for (const f of videoEntry.formats) {
          if (f.url) {
            const isMp4 = f.container === 'mp4' || f.content_type === 'video/mp4';
            variants.push({
              url: f.url,
              bitrate: f.bitrate,
              content_type: f.content_type || (isMp4 ? 'video/mp4' : 'application/x-mpegURL'),
            });
          }
        }
      }

      // Ensure primary URL is present if formats/variants were omitted
      if (variants.length === 0 && videoEntry.url) {
        variants.push({
          url: videoEntry.url,
          content_type: videoEntry.format || 'video/mp4',
        });
      }

      const width = videoEntry.width || 1280;
      const height = videoEntry.height || 720;
      const durationMillis =
        typeof videoEntry.duration === 'number'
          ? Math.round(videoEntry.duration * 1000)
          : undefined;

      mediaDetails.push({
        type: isGif ? 'animated_gif' : 'video',
        media_url_https: videoEntry.thumbnail_url || '',
        original_info: videoEntry.width && videoEntry.height ? { width, height } : undefined,
        video_info: {
          aspect_ratio: [width, height],
          duration_millis: durationMillis,
          variants,
        },
      });
    } else if (entry.url) {
      const photoEntry = entry as FxTwitterPhoto;
      mediaDetails.push({
        type: 'photo',
        media_url_https: photoEntry.url,
        original_info:
          photoEntry.width && photoEntry.height
            ? { width: photoEntry.width, height: photoEntry.height }
            : undefined,
        ext_alt_text: photoEntry.altText,
      });
    }
  }

  return {
    id_str: tweet.id,
    text: tweet.text,
    created_at: tweet.created_at,
    favorite_count: tweet.likes,
    conversation_count: tweet.replies,
    retweet_count: tweet.retweets,
    view_count: typeof tweet.views === 'number' ? tweet.views : undefined,
    possibly_sensitive: tweet.possibly_sensitive,
    user: tweet.author
      ? {
          id_str: tweet.author.id || '',
          name: tweet.author.name || 'X User',
          screen_name: tweet.author.screen_name || 'x',
          profile_image_url_https: tweet.author.avatar_url,
        }
      : undefined,
    mediaDetails,
    quoted_tweet: tweet.quote ? normalizeFxTwitterTweet(tweet.quote) : undefined,
  };
}

/**
 * Normalizes a VxTwitter tweet payload into Oxiv's canonical SyndicationTweetResponse shape.
 */
function normalizeVxTwitterTweet(tweet: VxTwitterResponse): SyndicationTweetResponse {
  const mediaDetails: SyndicationMediaItem[] = [];

  for (const item of tweet.media_extended || []) {
    if (item.type === 'video' || item.type === 'gif') {
      const width = item.size?.width || 1280;
      const height = item.size?.height || 720;
      mediaDetails.push({
        type: item.type === 'gif' ? 'animated_gif' : 'video',
        media_url_https: item.thumbnail_url || '',
        original_info: item.size ? { width, height } : undefined,
        video_info: {
          aspect_ratio: [width, height],
          duration_millis: item.duration_millis,
          variants: [
            {
              url: item.url,
              content_type: 'video/mp4',
            },
          ],
        },
      });
    } else if (item.url) {
      mediaDetails.push({
        type: 'photo',
        media_url_https: item.url,
        original_info: item.size
          ? { width: item.size.width, height: item.size.height }
          : undefined,
        ext_alt_text: item.altText || undefined,
      });
    }
  }

  return {
    id_str: tweet.tweetID || tweet.conversationID,
    text: tweet.text,
    created_at: tweet.date,
    favorite_count: tweet.likes,
    conversation_count: tweet.replies,
    retweet_count: tweet.retweets,
    possibly_sensitive: tweet.possibly_sensitive,
    user:
      tweet.user_name || tweet.user_screen_name
        ? {
            id_str: '',
            name: tweet.user_name || 'X User',
            screen_name: tweet.user_screen_name || 'x',
            profile_image_url_https: tweet.user_profile_image_url,
          }
        : undefined,
    mediaDetails,
    quoted_tweet: tweet.qrt ? normalizeVxTwitterTweet(tweet.qrt) : undefined,
  };
}

/**
 * Performs a bounded fetch with an AbortController timeout.
 */
async function fetchWithTimeout(
  url: string,
  headers: HeadersInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Provider 1 (Primary): FxTwitter public JSON API.
 * Preserves full progressive MP4 bitrate ladders, original master photos, GIFs, and quoted tweets.
 */
async function fetchFromFxTwitter(
  tweetId: string
): Promise<{ data?: SyndicationTweetResponse; terminalError?: ExtractionPipelineError; failureNote?: string }> {
  const apiUrl = `https://api.fxtwitter.com/status/${tweetId}`;
  try {
    const res = await fetchWithTimeout(
      apiUrl,
      {
        'User-Agent': OXIV_API_UA,
        Accept: 'application/json',
      },
      10000
    );

    if (res.status === 404) {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This post was deleted or does not exist.',
          {
            technicalDetail: `FxTwitter returned 404 NOT_FOUND for tweet ${tweetId}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    if (res.status === 401) {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This account is private or suspended.',
          {
            technicalDetail: `FxTwitter returned 401 PROTECTED for tweet ${tweetId}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    if (res.status === 429) {
      return { failureNote: 'FxTwitter rate-limited (429)' };
    }

    if (!res.ok) {
      return { failureNote: `FxTwitter HTTP ${res.status}` };
    }

    const json = (await res.json()) as FxTwitterResponse;
    if (json.code === 404 || (!json.tweet && json.message === 'NOT_FOUND')) {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This post was deleted or does not exist.',
          {
            technicalDetail: `FxTwitter payload returned code ${json.code} for tweet ${tweetId}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    if (json.code === 401 || json.message === 'PRIVATE_TWEET') {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This account is private or suspended.',
          {
            technicalDetail: `FxTwitter payload returned ${json.message || json.code} for tweet ${tweetId}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    if (!json.tweet) {
      return { failureNote: `FxTwitter returned empty tweet payload (${json.message || 'unknown'})` };
    }

    return { data: normalizeFxTwitterTweet(json.tweet) };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { failureNote: `FxTwitter error: ${msg}` };
  }
}

/**
 * Provider 2 (Fallback): VxTwitter public JSON API.
 */
async function fetchFromVxTwitter(
  tweetId: string
): Promise<{ data?: SyndicationTweetResponse; failureNote?: string }> {
  const apiUrl = `https://api.vxtwitter.com/Twitter/status/${tweetId}`;
  try {
    const res = await fetchWithTimeout(
      apiUrl,
      {
        'User-Agent': OXIV_API_UA,
        Accept: 'application/json',
      },
      10000
    );

    if (!res.ok) {
      return { failureNote: `VxTwitter HTTP ${res.status}` };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { failureNote: `VxTwitter returned non-JSON (${contentType || 'unknown'})` };
    }

    const json = (await res.json()) as VxTwitterResponse;
    if (!json || (!json.tweetID && !json.conversationID && !json.text && !json.media_extended)) {
      return { failureNote: 'VxTwitter returned empty payload' };
    }

    return { data: normalizeVxTwitterTweet(json) };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { failureNote: `VxTwitter error: ${msg}` };
  }
}

/**
 * Provider 3 (Last-Resort Fallback): X Official Syndication CDN.
 */
async function fetchFromSyndication(
  tweetId: string
): Promise<{ data?: SyndicationTweetResponse; terminalError?: ExtractionPipelineError; failureNote?: string }> {
  const token = getSyndicationToken(tweetId);
  const syndicationUrl = `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&lang=en&token=${token}`;

  try {
    const res = await fetchWithTimeout(
      syndicationUrl,
      {
        'User-Agent': DESKTOP_CHROME_UA,
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://platform.twitter.com/',
      },
      10000
    );

    if (res.status === 404) {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This post was deleted or does not exist.',
          {
            technicalDetail: `Syndication endpoint returned 404 for tweet ${tweetId}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    if (!res.ok) {
      return { failureNote: `Syndication HTTP ${res.status}` };
    }

    const body = (await res.json()) as SyndicationTweetResponse;
    if (body.__typename === 'TweetTombstone' || !body || Object.keys(body).length === 0) {
      return {
        terminalError: new ExtractionPipelineError(
          'MEDIA_UNREACHABLE',
          'This account is private or suspended.',
          {
            technicalDetail: `Tweet ${tweetId} tombstoned or unavailable: ${body.__typename || 'Empty payload'}`,
            platform: 'x',
            statusHint: 422,
          }
        ),
      };
    }

    return { data: body };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { failureNote: `Syndication error: ${msg}` };
  }
}

/**
 * Fetches normalized tweet metadata through resilient stateless providers:
 * 1. FxTwitter API (primary — full progressive MP4 ladder + master photos)
 * 2. VxTwitter API (fallback)
 * 3. X Syndication CDN (last resort)
 */
async function fetchTweetPayload(tweetId: string): Promise<SyndicationTweetResponse> {
  const notes: string[] = [];

  const fx = await fetchFromFxTwitter(tweetId);
  if (fx.data) return fx.data;
  if (fx.terminalError) throw fx.terminalError;
  if (fx.failureNote) notes.push(fx.failureNote);

  const vx = await fetchFromVxTwitter(tweetId);
  if (vx.data) return vx.data;
  if (vx.failureNote) notes.push(vx.failureNote);

  const synd = await fetchFromSyndication(tweetId);
  if (synd.data) return synd.data;
  if (synd.terminalError) throw synd.terminalError;
  if (synd.failureNote) notes.push(synd.failureNote);

  const combined = notes.join(' | ');
  if (combined.includes('429')) {
    throw new ExtractionPipelineError(
      'RATE_LIMITED',
      'Upstream X extraction rate limit reached. Please wait a moment.',
      {
        technicalDetail: combined,
        platform: 'x',
        statusHint: 429,
      }
    );
  }

  if (combined.toLowerCase().includes('abort')) {
    throw new ExtractionPipelineError(
      'GATEWAY_TIMEOUT',
      'Connection to X timed out. Please try again.',
      {
        technicalDetail: combined,
        platform: 'x',
        statusHint: 504,
      }
    );
  }

  throw new ExtractionPipelineError(
    'EXTRACTION_FAILED',
    'Failed to fetch X post data from upstream gateways.',
    {
      technicalDetail: combined || `All X providers failed for tweet ${tweetId}`,
      platform: 'x',
      statusHint: 500,
    }
  );
}

/**
 * High-precision, unauthenticated media extractor for public X (Twitter) posts.
 * Resolves progressive MP4 ladders, original master photos, looping GIFs, and quoted media.
 */
export async function extractX(url: string): Promise<MediaResult> {
  let resolvedUrl = sanitizeUrl(url);

  if (resolvedUrl.includes('t.co/')) {
    resolvedUrl = await resolveXShortlink(resolvedUrl);
  }

  const tweetId = extractTweetId(resolvedUrl);
  if (!tweetId) {
    throw new ExtractionPipelineError('INVALID_URL', 'Invalid X post URL or post ID.', {
      technicalDetail: `Could not parse tweet snowflake ID from input: ${url}`,
      platform: 'x',
      statusHint: 400,
    });
  }

  const body = await fetchTweetPayload(tweetId);

  // ─── Smart Fallback for Quoted Tweets ───
  let targetTweet = body;
  let mediaSource: 'direct' | 'quoted' = 'direct';

  const parentMedia = body.mediaDetails && body.mediaDetails.length > 0 ? body.mediaDetails : [];
  if (
    parentMedia.length === 0 &&
    body.quoted_tweet?.mediaDetails &&
    body.quoted_tweet.mediaDetails.length > 0
  ) {
    targetTweet = body.quoted_tweet;
    mediaSource = 'quoted';
  }

  const mediaDetails = targetTweet.mediaDetails || [];
  if (mediaDetails.length === 0) {
    throw new ExtractionPipelineError(
      'MEDIA_UNREACHABLE',
      'This post contains only text and has no downloadable media.',
      {
        technicalDetail: `Neither tweet ${tweetId} nor quoted tweet contained any media items.`,
        platform: 'x',
        statusHint: 422,
      }
    );
  }

  // Author Metadata
  const user = targetTweet.user || body.user;
  const authorName = user?.name || 'X User';
  const authorHandle = user?.screen_name ? `@${user.screen_name}` : '@x';
  const rawAvatar = user?.profile_image_url_https;
  // Upgrade avatar to 400x400 master resolution
  const authorAvatar = rawAvatar
    ? rawAvatar.replace(/_(normal|200x200|bigger)\./, '_400x400.')
    : undefined;

  const author: MediaAuthor = {
    name: authorName,
    handle: authorHandle,
    avatar: authorAvatar,
  };

  const rawText = body.text || targetTweet.text || '';
  const cleanTitle = rawText.replace(/https?:\/\/t\.co\/\S+/g, '').trim() || 'X Media';

  const formats: MediaFormat[] = [];
  let items: MediaItem[] | undefined;
  let isCollection = false;
  let itemCount: number | undefined;
  let duration: string | undefined;
  let dimensions: string | undefined;
  let thumbnail = '';

  const firstMedia = mediaDetails[0];

  // ─── Case 1: Multi-Item Collection (Multi-Video, Multi-Photo, or Mixed Media) ───
  if (mediaDetails.length > 1) {
    const collectionItems: MediaItem[] = [];

    for (let idx = 0; idx < mediaDetails.length; idx++) {
      const entry = mediaDetails[idx];

      if (entry.type === 'video' || entry.type === 'animated_gif') {
        const isGif = entry.type === 'animated_gif';
        const mp4Variants = (entry.video_info.variants || [])
          .filter((v) => v.content_type === 'video/mp4' && v.url)
          .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

        const topVariant = mp4Variants[0];
        if (!topVariant) continue;

        const res =
          extractResolutionFromUrl(topVariant.url) ||
          (entry.original_info
            ? `${entry.original_info.width}x${entry.original_info.height}`
            : undefined);

        collectionItems.push({
          id: isGif ? `x-gif-${idx + 1}` : `x-video-${idx + 1}`,
          type: 'video',
          url: topVariant.url,
          thumbnail: entry.media_url_https,
          resolution: res,
          extension: 'mp4',
          label: isGif ? `GIF ${idx + 1}` : `Video ${idx + 1}`,
        });
      } else if (entry.media_url_https) {
        const masterUrl = withTwitterImageSize(entry.media_url_https, 'orig');
        const res = entry.original_info
          ? `${entry.original_info.width}x${entry.original_info.height}`
          : undefined;

        collectionItems.push({
          id: `x-photo-${idx + 1}`,
          type: 'image',
          url: masterUrl,
          thumbnail: withTwitterImageSize(entry.media_url_https, 'small'),
          resolution: res,
          extension: 'jpg',
          label: `Photo ${idx + 1}`,
        });
      }
    }

    if (collectionItems.length === 0) {
      throw new ExtractionPipelineError(
        'EXTRACTION_FAILED',
        'No downloadable media streams found in this post.',
        {
          technicalDetail: `All ${mediaDetails.length} media items failed stream resolution for tweet ${targetTweet.id_str || tweetId}`,
          platform: 'x',
          statusHint: 500,
        }
      );
    }

    thumbnail =
      firstMedia.type === 'photo' && firstMedia.media_url_https
        ? withTwitterImageSize(firstMedia.media_url_https, 'large')
        : collectionItems[0].thumbnail || collectionItems[0].url;
    dimensions = collectionItems[0].resolution;

    if (collectionItems.length === 1) {
      const only = collectionItems[0];
      const sizeBytes = await getRealContentLength(only.url);
      const isVideo = only.type === 'video';
      formats.push({
        id: only.id,
        type: isVideo ? 'video' : 'image',
        label: only.resolution
          ? `${isVideo ? 'HD Video' : 'Original Master Photo'} (${only.resolution})`
          : isVideo
          ? 'High Definition (MP4)'
          : 'Original Master Photo (JPG)',
        quality: isVideo ? 'HD Master' : 'Master 100%',
        resolution: only.resolution,
        extension: only.extension,
        size: sizeBytes && sizeBytes > 0 ? formatBytes(sizeBytes) : 'Direct Stream',
        downloadUrl: only.url,
        isLossless: true,
      });
    } else {
      isCollection = true;
      itemCount = collectionItems.length;
      items = collectionItems;

      const videoCount = collectionItems.filter((it) => it.type === 'video').length;
      const photoCount = collectionItems.filter((it) => it.type === 'image').length;

      const archiveLabel =
        videoCount > 0 && photoCount > 0
          ? `Download All Media (${collectionItems.length} Items) + ZIP`
          : videoCount > 0
          ? `Download All Videos (${collectionItems.length}) + ZIP`
          : `Download All Photos (${collectionItems.length}) + ZIP`;

      const archiveSize =
        videoCount > 0 && photoCount > 0
          ? `${collectionItems.length} Items`
          : videoCount > 0
          ? `${collectionItems.length} Videos`
          : `${collectionItems.length} Photos`;

      // Archive format row for multi-item collection packaging
      formats.push({
        id: 'x-collection-zip',
        type: 'archive',
        label: archiveLabel,
        quality: 'Master Package',
        extension: 'zip',
        size: archiveSize,
        downloadUrl: '#zip',
        isLossless: true,
      });

      // Add individual stream download rows in original post order
      for (let i = 0; i < collectionItems.length; i++) {
        const it = collectionItems[i];
        const isVideo = it.type === 'video';
        const baseLabel = it.label || (isVideo ? `Video ${i + 1}` : `Photo ${i + 1}`);

        formats.push({
          id: it.id,
          type: isVideo ? 'video' : 'image',
          label: it.resolution
            ? `${baseLabel} (${it.resolution})`
            : `${baseLabel} (${it.extension.toUpperCase()})`,
          quality: isVideo ? 'HD Master' : 'Master',
          resolution: it.resolution,
          extension: it.extension,
          size: 'Direct Stream',
          downloadUrl: it.url,
          isLossless: true,
        });
      }
    }
  } else if (firstMedia.type === 'video' || firstMedia.type === 'animated_gif') {
    // ─── Case 2: Single Video or Looping Animated GIF ───
    const isGif = firstMedia.type === 'animated_gif';
    thumbnail = firstMedia.media_url_https;

    if (firstMedia.original_info) {
      dimensions = `${firstMedia.original_info.width}x${firstMedia.original_info.height}`;
    }

    if (firstMedia.video_info.duration_millis) {
      const durSecs = Math.round(firstMedia.video_info.duration_millis / 1000);
      duration = formatDuration(durSecs);
    }

    // Filter progressive MP4 variants, strictly excluding HLS m3u8 playlists
    const mp4Variants = (firstMedia.video_info.variants || [])
      .filter((v) => v.content_type === 'video/mp4' && v.url)
      .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

    if (mp4Variants.length === 0) {
      throw new ExtractionPipelineError('EXTRACTION_FAILED', 'No progressive MP4 video streams found.', {
        technicalDetail: `No video/mp4 variants found for tweet ${targetTweet.id_str || tweetId}`,
        platform: 'x',
        statusHint: 500,
      });
    }

    // Resolve real byte sizes for all video stream variants in parallel via HEAD requests
    const variantSizes = await Promise.all(
      mp4Variants.map((v) => getRealContentLength(v.url))
    );

    for (let i = 0; i < mp4Variants.length; i++) {
      const variant = mp4Variants[i];
      const resFromUrl = extractResolutionFromUrl(variant.url) || dimensions;
      const isTop = i === 0;
      const isLast = i === mp4Variants.length - 1;

      let quality = 'SD';
      let label = isGif ? 'Looping GIF (MP4)' : 'Video (MP4)';

      if (isGif) {
        quality = 'Lossless GIF';
        label = resFromUrl ? `GIF (${resFromUrl})` : 'Animated GIF (MP4)';
      } else if (isTop) {
        quality = resFromUrl && parseInt(resFromUrl.split('x')[1] || '0', 10) >= 1080 ? 'HD 1080p' : 'HD Master';
        label = resFromUrl ? `HD Video (${resFromUrl})` : 'High Definition (MP4)';
      } else if (isLast) {
        quality = 'Mobile / SD';
        label = resFromUrl ? `SD Video (${resFromUrl})` : 'Standard Definition (MP4)';
      } else {
        quality = 'Medium';
        label = resFromUrl ? `Medium Video (${resFromUrl})` : 'Medium Quality (MP4)';
      }

      const sizeBytes = variantSizes[i] || 0;
      const variantSize = sizeBytes > 0 ? formatBytes(sizeBytes) : 'Direct Stream';

      let id: string;
      if (isGif) {
        id = `x-gif-${i + 1}`;
      } else if (isTop) {
        id = 'x-video-hd';
      } else if (isLast) {
        id = 'x-video-sd';
      } else {
        id = mp4Variants.length === 3 ? 'x-video-medium' : `x-video-medium-${i}`;
      }

      formats.push({
        id,
        type: 'video',
        label,
        quality,
        resolution: resFromUrl,
        extension: 'mp4',
        size: variantSize,
        downloadUrl: variant.url,
        isLossless: isGif || isTop,
      });
    }
  } else {
    // ─── Case 3: Single Photo Post ───
    thumbnail = firstMedia.media_url_https
      ? withTwitterImageSize(firstMedia.media_url_https, 'large')
      : '';
    if (firstMedia.original_info) {
      dimensions = `${firstMedia.original_info.width}x${firstMedia.original_info.height}`;
    }

    const masterUrl = withTwitterImageSize(firstMedia.media_url_https, 'orig');
    const sizeBytes = await getRealContentLength(masterUrl);
    const res = firstMedia.original_info
      ? `${firstMedia.original_info.width}x${firstMedia.original_info.height}`
      : dimensions;

    formats.push({
      id: 'x-photo-1',
      type: 'image',
      label: res ? `Original Master Photo (${res})` : 'Original Master Photo (JPG)',
      quality: 'Master 100%',
      resolution: res,
      extension: 'jpg',
      size: sizeBytes && sizeBytes > 0 ? formatBytes(sizeBytes) : 'Direct Stream',
      downloadUrl: masterUrl,
      isLossless: true,
    });
  }

  const result: MediaResult = {
    id: targetTweet.id_str || tweetId,
    originalUrl: url,
    platform: 'x',
    title: cleanTitle,
    description: targetTweet.text || cleanTitle,
    author,
    thumbnail,
    duration,
    dimensions,
    extractedAt: new Date().toISOString(),
    formats,
    items,
    isCollection,
    itemCount,
    mediaSource,
    stats: {
      likes: formatCount(targetTweet.favorite_count ?? body.favorite_count),
      views: formatCount(
        targetTweet.view_count ??
          body.view_count ??
          targetTweet.conversation_count ??
          body.conversation_count
      ),
      shares: formatCount(targetTweet.retweet_count ?? body.retweet_count),
    },
  };

  return result;
}

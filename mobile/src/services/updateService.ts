import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

export const GITHUB_RELEASES_PAGE_URL = 'https://github.com/zexorion/Oxiv/releases';
const GITHUB_RELEASES_API_URL =
  'https://api.github.com/repos/zexorion/Oxiv/releases?per_page=10';

const CACHE_KEY = 'oxiv_mobile_update_cache_v1';
const DISMISSED_VERSION_KEY = 'oxiv_mobile_update_dismissed_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FETCH_TIMEOUT_MS = 8000;

export interface UpdateInfo {
  currentVersion: string;
  latestVersion: string;
  tagName: string;
  releaseUrl: string;
  apkDownloadUrl?: string;
  hasUpdate: boolean;
}

interface CachedUpdateRecord {
  checkedAt: number;
  latestVersion: string;
  tagName: string;
  releaseUrl: string;
  apkDownloadUrl?: string;
}

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GitHubReleaseItem {
  tag_name?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export function getInstalledAppVersion(): string {
  return Constants.expoConfig?.version?.trim() || '1.0.5';
}

/**
 * Extracts numeric SemVer parts from tags like "v1.0.6-mobile" or "1.0.6".
 */
export function parseSemver(raw: string): [number, number, number] {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0] || '';
  const parts = cleaned.split('.').map((n) => {
    const parsed = Number.parseInt(n, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  });
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const [cMaj, cMin, cPat] = parseSemver(candidate);
  const [curMaj, curMin, curPat] = parseSemver(current);
  if (cMaj !== curMaj) return cMaj > curMaj;
  if (cMin !== curMin) return cMin > curMin;
  return cPat > curPat;
}

export async function getDismissedUpdateVersion(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(DISMISSED_VERSION_KEY);
  } catch {
    return null;
  }
}

export async function dismissUpdateVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_VERSION_KEY, version);
  } catch {}
}

function buildUpdateInfo(
  currentVersion: string,
  record: {
    latestVersion: string;
    tagName: string;
    releaseUrl: string;
    apkDownloadUrl?: string;
  }
): UpdateInfo {
  return {
    currentVersion,
    latestVersion: record.latestVersion,
    tagName: record.tagName,
    releaseUrl: record.releaseUrl || GITHUB_RELEASES_PAGE_URL,
    apkDownloadUrl: record.apkDownloadUrl,
    hasUpdate: isNewerVersion(record.latestVersion, currentVersion),
  };
}

/**
 * Checks GitHub Releases for a newer `v*-mobile` release.
 * Uses a 6-hour client-side cache unless `forceRefresh` is true.
 * Never throws on network/rate-limit errors — returns null silently.
 */
export async function checkForMobileUpdate(
  forceRefresh = false
): Promise<UpdateInfo | null> {
  const currentVersion = getInstalledAppVersion();

  if (!forceRefresh) {
    try {
      const rawCache = await AsyncStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const cached = JSON.parse(rawCache) as CachedUpdateRecord;
        if (
          cached &&
          typeof cached.checkedAt === 'number' &&
          Date.now() - cached.checkedAt < CACHE_TTL_MS &&
          cached.latestVersion
        ) {
          return buildUpdateInfo(currentVersion, cached);
        }
      }
    } catch {}
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(GITHUB_RELEASES_API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `Oxiv-Mobile/${currentVersion}`,
      },
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const releases = (await res.json()) as GitHubReleaseItem[];
    if (!Array.isArray(releases)) return null;

    const latestMobile = releases.find(
      (r) =>
        !r.draft &&
        !r.prerelease &&
        typeof r.tag_name === 'string' &&
        r.tag_name.toLowerCase().endsWith('-mobile')
    );

    if (!latestMobile?.tag_name) return null;

    const tagName = latestMobile.tag_name.trim();
    const latestVersion = tagName.replace(/^v/i, '').replace(/-mobile$/i, '');
    const apkAsset = latestMobile.assets?.find(
      (a) =>
        typeof a.name === 'string' &&
        a.name.toLowerCase().endsWith('.apk') &&
        typeof a.browser_download_url === 'string'
    );

    const record: CachedUpdateRecord = {
      checkedAt: Date.now(),
      latestVersion,
      tagName,
      releaseUrl: latestMobile.html_url || GITHUB_RELEASES_PAGE_URL,
      apkDownloadUrl: apkAsset?.browser_download_url,
    };

    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(record)).catch(() => {});

    return buildUpdateInfo(currentVersion, record);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

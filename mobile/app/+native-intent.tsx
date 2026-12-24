/**
 * Intercepts Expo Share Intent deep links (e.g. oxiv://dataUrl=oxivShareKey)
 * so Expo Router routes cleanly to the main Downloader screen instead of 404.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (path.includes('dataUrl=')) {
    return '/';
  }
  return path;
}

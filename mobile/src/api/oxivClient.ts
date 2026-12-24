import { ApiResponse } from '@/types';
import { DEFAULT_API_BASE_URL } from '@/context/AppStateContext';

const REQUEST_TIMEOUT_MS = 25000;

export function normalizeBaseUrl(raw?: string): string {
  const cleaned = (raw || DEFAULT_API_BASE_URL).trim().replace(/\/+$/, '');
  if (!cleaned) return DEFAULT_API_BASE_URL;
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

export function buildProxyDownloadUrl(
  apiBaseUrl: string,
  mediaUrl: string,
  filename: string
): string {
  const base = normalizeBaseUrl(apiBaseUrl);
  return `${base}/api/download?url=${encodeURIComponent(mediaUrl)}&filename=${encodeURIComponent(filename)}`;
}

export async function extractMediaFromApi(
  url: string,
  apiBaseUrl: string
): Promise<{ response: ApiResponse; latencyMs: number }> {
  const base = normalizeBaseUrl(apiBaseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const startTime = Date.now();

  try {
    const res = await fetch(`${base}/api/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startTime;
    const text = await res.text();

    let parsed: ApiResponse;
    try {
      parsed = JSON.parse(text) as ApiResponse;
    } catch {
      return {
        latencyMs,
        response: {
          success: false,
          error: {
            code: 'EXTRACTION_FAILED',
            message: `Unexpected server response (HTTP ${res.status}).`,
            technicalDetail: text.slice(0, 140),
            statusHint: res.status,
          },
        },
      };
    }

    return { response: parsed, latencyMs };
  } catch (err: unknown) {
    const latencyMs = Date.now() - startTime;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      latencyMs,
      response: {
        success: false,
        error: {
          code: isAbort ? 'GATEWAY_TIMEOUT' : 'EXTRACTION_FAILED',
          message: isAbort
            ? 'Request timed out while contacting the extraction engine.'
            : 'Network error reaching the Oxiv server. Check your connection.',
          technicalDetail: err instanceof Error ? err.message : String(err),
          statusHint: isAbort ? 504 : 500,
        },
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

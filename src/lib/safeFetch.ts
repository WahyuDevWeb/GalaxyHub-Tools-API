export interface SafeFetchOptions {
  /** Number of retries after the first attempt on network or transient 5xx/429 errors. */
  retries?: number;
  /** Per-attempt timeout in milliseconds. */
  timeoutMs?: number;
  /** Retry transient gateway HTTP statuses (502, 503, 504, 429). Default true when retries > 0. */
  retryOnHttpStatus?: boolean;
  /** Base backoff delay in milliseconds (multiplied by attempt index). */
  backoffMs?: number;
}

export function isNetworkFetchError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : String(err || '');
  return /failed to fetch|networkerror|load failed|network request failed/i.test(msg);
}

export function isTimeoutFetchError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export function formatFetchError(
  err: unknown,
  fallback = 'Koneksi terputus saat menghubungi server. Silakan coba lagi.'
): string {
  if (isTimeoutFetchError(err)) {
    return 'Koneksi ke server terlalu lambat. Periksa sinyal internet Anda lalu coba lagi.';
  }
  if (isNetworkFetchError(err)) {
    return 'Koneksi terputus saat menghubungi server. Pastikan internet aktif lalu coba lagi.';
  }
  const msg = err instanceof Error ? err.message.trim() : '';
  return msg || fallback;
}

export async function safeFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: SafeFetchOptions = {}
): Promise<Response> {
  const retries = Math.max(0, options.retries ?? 0);
  const timeoutMs = Math.max(1000, options.timeoutMs ?? 15000);
  const retryOnHttpStatus = options.retryOnHttpStatus ?? true;
  const backoffMs = Math.max(100, options.backoffMs ?? 600);
  const maxAttempts = retries + 1;

  let lastErr: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const resp = await fetch(input, {
        cache: 'no-store',
        ...init,
        signal: init.signal ?? controller.signal,
      });
      window.clearTimeout(timeoutId);

      const isTransientStatus =
        resp.status === 502 || resp.status === 503 || resp.status === 504 || resp.status === 429;
      if (retryOnHttpStatus && isTransientStatus && attempt < maxAttempts - 1) {
        await new Promise((resolve) => window.setTimeout(resolve, backoffMs * (attempt + 1)));
        continue;
      }
      return resp;
    } catch (err) {
      window.clearTimeout(timeoutId);
      lastErr = err;
      const canRetry =
        attempt < maxAttempts - 1 && (isNetworkFetchError(err) || isTimeoutFetchError(err));
      if (!canRetry) {
        throw err;
      }
      await new Promise((resolve) => window.setTimeout(resolve, backoffMs * (attempt + 1)));
    }
  }

  throw lastErr ?? new Error('Koneksi terputus saat menghubungi server.');
}

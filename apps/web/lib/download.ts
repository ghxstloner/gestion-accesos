'use client';

import { API_BASE_URL } from '@/lib/api-config';
import { getAccessToken, refreshAccessToken } from '@/lib/auth-session';

/**
 * Extracts the filename from a `Content-Disposition` header. Supports both the
 * RFC 5987 `filename*=UTF-8''…` form and the plain `filename="…"` form.
 */
export function filenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const extended = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (extended) {
    try {
      return decodeURIComponent(extended[1].trim().replace(/^"|"$/g, ''));
    } catch {
      /* fall through to the plain form */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : null;
}

/**
 * Downloads a protected API file (PDF, Excel, …) with the session's Bearer
 * token and saves it through a temporary object URL.
 *
 * The API only authenticates through the `Authorization` header, so a plain
 * `<a href>` would be rejected with 401. Retries once after refreshing an
 * expired access token. Throws an `Error` with the API message on failure.
 *
 * @param path API path relative to `API_BASE_URL` (e.g. `/requests/:id/official-form.pdf`)
 *             or an absolute URL.
 * @param fallbackFilename Name used when the response has no readable
 *             `Content-Disposition` header.
 */
export async function downloadAuthenticated(
  path: string,
  fallbackFilename: string,
): Promise<void> {
  const url = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const doFetch = () => {
    const token = getAccessToken();
    return fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  };

  let res = await doFetch();
  if (res.status === 401 && (await refreshAccessToken())) {
    res = await doFetch();
  }

  if (!res.ok) {
    let message = res.statusText || `Error ${res.status}`;
    try {
      const payload: unknown = await res.json();
      if (payload && typeof payload === 'object' && 'message' in payload) {
        const raw = (payload as { message: unknown }).message;
        message = Array.isArray(raw) ? raw.join(', ') : String(raw);
      }
    } catch {
      /* non-JSON error body */
    }
    const err = new Error(message) as Error & { status: number };
    err.status = res.status;
    throw err;
  }

  const blob = await res.blob();
  const filename =
    filenameFromContentDisposition(res.headers.get('Content-Disposition')) ??
    fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Give the browser a tick to start the download before revoking.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

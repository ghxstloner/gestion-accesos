'use client';

import { useEffect, useState } from 'react';
import { getAccessToken, refreshAccessToken } from '@/lib/auth-session';

/**
 * Downloads a protected API asset (e.g. a credential photo) with the session's
 * Bearer token and exposes it as a local object URL.
 *
 * The API only authenticates through the `Authorization` header, so a plain
 * `<img src="…/photo-file">` is rejected with 401 and renders as a broken
 * image. Returns `null` while loading or when the asset is unavailable.
 */
export function useAuthenticatedObjectUrl(url: string | null): string | null {
  // Keyed by source URL so a stale object URL is never shown for a new source.
  const [loaded, setLoaded] = useState<{ src: string; objectUrl: string } | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    let created: string | null = null;
    const load = async (retry: boolean): Promise<void> => {
      const token = getAccessToken();
      const res = await fetch(url, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401 && retry && (await refreshAccessToken())) {
        return load(false);
      }
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      if (cancelled) return;
      created = URL.createObjectURL(blob);
      setLoaded({ src: url, objectUrl: created });
    };
    load(true).catch(() => {
      /* unavailable asset: the caller shows its empty state */
    });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [url]);

  return url && loaded?.src === url ? loaded.objectUrl : null;
}

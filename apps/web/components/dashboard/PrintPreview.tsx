'use client';

import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api-config';
import { Printer, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getAccessToken, refreshAccessToken } from '@/lib/auth-session';

export interface PrintPreviewProps {
  credentialId: string;
  /** Tall (default) or compact preview height. */
  height?: number;
}

/**
 * Shows the backend-rendered, print-ready HTML of a credential.
 *
 * The API authenticates with a Bearer header only, and an iframe `src` (or a
 * top-level navigation) cannot send one — the request came back 401 and the
 * preview stayed blank. The HTML is therefore fetched with the session token
 * and rendered through `srcDoc`; "Abrir" opens the same HTML from a blob URL.
 */
export function PrintPreview({
  credentialId,
  height = 520,
}: PrintPreviewProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const url = `${API_BASE_URL}/credentials/${credentialId}/print`;
    const load = async (retry: boolean): Promise<void> => {
      const token = getAccessToken();
      const res = await fetch(url, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.status === 401 && retry && (await refreshAccessToken())) {
        return load(false);
      }
      if (!res.ok) throw new Error(`No se pudo generar la vista de impresión (${res.status})`);
      const text = await res.text();
      if (!cancelled) setHtml(text);
    };
    load(true).catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : 'Error al cargar la vista de impresión');
    });
    return () => {
      cancelled = true;
    };
  }, [credentialId]);

  const handlePrint = () => {
    const iframe = document.getElementById(
      `print-iframe-${credentialId}`,
    ) as HTMLIFrameElement | null;
    iframe?.contentWindow?.print();
  };

  const handleOpen = () => {
    if (!html) return;
    const blobUrl = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    window.open(blobUrl, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Vista previa lista para imprimir. Usa el botón para enviar a tu impresora.
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleOpen} disabled={!html}>
            <ExternalLink className="mr-2 h-4 w-4" />
            Abrir
          </Button>
          <Button type="button" size="sm" onClick={handlePrint} disabled={!html}>
            <Printer className="mr-2 h-4 w-4" />
            Imprimir
          </Button>
        </div>
      </div>
      {error ? (
        <p className="rounded-lg border border-danger/40 bg-danger-soft/30 p-4 text-sm text-danger">{error}</p>
      ) : (
        <iframe
          id={`print-iframe-${credentialId}`}
          title={`Credencial ${credentialId}`}
          srcDoc={html ?? '<p style="font-family:sans-serif;color:#888;padding:16px">Generando vista de impresión…</p>'}
          style={{ height, width: '100%' }}
          className="rounded-lg border border-input bg-white"
        />
      )}
    </div>
  );
}

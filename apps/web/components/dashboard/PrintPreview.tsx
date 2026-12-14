'use client';

import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/lib/api-config';
import {
  RiPrinterLine as Printer,
  RiExternalLinkLine as ExternalLink,
} from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Notification } from '@/components/base/notification/notification';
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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-body-2-regular text-text-tertiary">
          Vista previa lista para imprimir. Usa el botón para enviar a tu impresora.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={ExternalLink}
            onClick={handleOpen}
            disabled={!html}
          >
            Abrir
          </Button>
          <Button type="button" size="small" leadingIcon={Printer} onClick={handlePrint} disabled={!html}>
            Imprimir
          </Button>
        </div>
      </div>
      {error ? (
        <Notification
          role="alert"
          status="error"
          dismissible={false}
          title="No se pudo cargar la vista de impresión"
          description={error}
          className="w-full max-w-none"
        />
      ) : (
        // The iframe hosts the printed credential document; only its frame is styled here.
        <iframe
          id={`print-iframe-${credentialId}`}
          title={`Credencial ${credentialId}`}
          srcDoc={html ?? '<p style="font-family:sans-serif;color:#888;padding:16px">Generando vista de impresión…</p>'}
          style={{ height, width: '100%', background: '#fff' }}
          className="rounded-2xl border border-border-button-default shadow-xs"
        />
      )}
    </div>
  );
}

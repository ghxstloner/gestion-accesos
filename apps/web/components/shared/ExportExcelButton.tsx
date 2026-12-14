"use client";

import { useState } from "react";
import { RiFileExcel2Line, RiLoader4Line } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { downloadAuthenticated } from "@/lib/download";
import { toast } from "@/hooks/use-toast";

type ExportParamValue = string | number | null | undefined;

/**
 * Builds `/exports/<resource>.xlsx?…` from the page's current filters,
 * dropping empty values and the UI's "ALL" sentinel.
 */
export function buildExportPath(
  resource: string,
  params: Record<string, ExportParamValue> = {},
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (!text || text === "ALL") continue;
    search.set(key, text);
  }
  const qs = search.toString();
  return `/exports/${resource}.xlsx${qs ? `?${qs}` : ""}`;
}

/**
 * "Exportar Excel" action for list pages: downloads the authenticated .xlsx
 * export of `resource` with the page's current filters.
 */
export function ExportExcelButton({
  resource,
  params,
  filename,
  label = "Exportar Excel",
}: {
  /** Export resource under `/exports`, e.g. `requests`, `credentials`. */
  resource: string;
  /** Current page filters, forwarded as query params. */
  params?: Record<string, ExportParamValue>;
  /** Fallback filename when the response has no Content-Disposition. */
  filename?: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await downloadAuthenticated(
        buildExportPath(resource, params),
        filename ?? `${resource}.xlsx`,
      );
    } catch (err) {
      toast({
        title: "No se pudo exportar a Excel",
        description:
          err instanceof Error && err.message
            ? err.message
            : "Inténtalo de nuevo en unos segundos.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
    >
      {loading ? (
        <RiLoader4Line className="size-4.5 animate-spin" aria-hidden />
      ) : (
        <RiFileExcel2Line className="size-4.5" aria-hidden />
      )}
      {loading ? "Exportando…" : label}
    </Button>
  );
}

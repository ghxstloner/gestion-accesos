"use client";

import { useState } from "react";
import { RiFilePdf2Line, RiLoader4Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { downloadAuthenticated } from "@/lib/download";
import { toast } from "@/hooks/use-toast";
import { cx } from "@/utils/cx";

function SpinnerIcon({ className }: { className?: string }) {
  return <RiLoader4Line className={cx(className, "animate-spin")} aria-hidden />;
}

/**
 * Downloads the official Tocumen form ("Autorización de Solicitud Único de
 * Carnés y Permisos") filled with the request data, as a PDF.
 */
export function OfficialFormPdfButton({
  requestId,
  requestNumber,
}: {
  requestId: string;
  /** Used for the fallback filename. */
  requestNumber?: string | null;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await downloadAuthenticated(
        `/requests/${requestId}/official-form.pdf`,
        `Solicitud-${requestNumber || requestId.slice(0, 8)}.pdf`,
      );
    } catch (err) {
      toast({
        title: "No se pudo exportar el formulario oficial",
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
      variant="secondary"
      leadingIcon={loading ? SpinnerIcon : RiFilePdf2Line}
      onClick={handleClick}
      disabled={loading}
      aria-busy={loading}
      title="Descarga el formulario oficial de Tocumen lleno con los datos de la solicitud"
    >
      {loading ? "Generando PDF…" : "Exportar formulario oficial (PDF)"}
    </Button>
  );
}

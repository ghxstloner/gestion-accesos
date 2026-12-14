"use client";

import Link from "next/link";
import {
  RiArrowLeftLine as ArrowLeft,
  RiSaveLine as Save,
  RiSendPlaneLine as Send,
  RiErrorWarningLine as AlertCircle,
  RiLoader4Line as Loader2,
  RiLockLine as Lock,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/shared/StatusBadge";
import { ValidationSummary } from "./ValidationSummary";

/**
 * Barra superior del editor: título, indicador de cambios sin guardar,
 * estado de validación, botones Guardar / Publicar / Volver.
 * El modo read-only (PUBLISHED) oculta los botones.
 */
export function EditorToolbar({
  title,
  versionLabel,
  dirty,
  readOnly,
  validationErrors,
  validationValid,
  saving,
  publishing,
  canPublish,
  onSave,
  onPublish,
}: {
  title: string;
  versionLabel: string;
  dirty: boolean;
  readOnly: boolean;
  validationErrors: string[];
  validationValid: boolean;
  saving: boolean;
  publishing: boolean;
  canPublish: boolean;
  onSave: () => void;
  onPublish: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-separator-border px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href="/workflows">
              <ArrowLeft className="size-4" aria-hidden />
              Volver
            </Link>
          </Button>
          <span className="hidden h-6 w-px bg-separator-border sm:block" aria-hidden />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="m-0 truncate text-headline-semibold text-text-primary">{title}</h1>
            <p className="text-body-2-regular text-text-tertiary">{versionLabel}</p>
          </div>
          {dirty && (
            <Badge tone="warning">
              <AlertCircle className="size-3.5" aria-hidden />
              Cambios sin guardar
            </Badge>
          )}
          {readOnly && (
            <Badge tone="neutral">
              <Lock className="size-3.5" aria-hidden />
              Solo lectura
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <Button
              variant="secondary"
              onClick={onSave}
              disabled={saving || !dirty || !validationValid}
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Save className="size-4" aria-hidden />
              )}
              {saving ? "Guardando…" : "Guardar borrador"}
            </Button>
          )}
          {!readOnly && canPublish && (
            <Button
              variant="default"
              onClick={onPublish}
              disabled={publishing || !validationValid || dirty}
              title={
                dirty
                  ? "Guarda el borrador antes de publicar"
                  : !validationValid
                    ? "El grafo no es válido"
                    : "Publicar como nueva versión inmutable"
              }
            >
              {publishing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Send className="size-4" aria-hidden />
              )}
              Publicar
            </Button>
          )}
        </div>
      </div>
      <ValidationSummary
        errors={validationErrors}
        valid={validationValid}
        saving={saving}
      />
    </div>
  );
}

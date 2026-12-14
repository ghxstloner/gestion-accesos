import type { ChipColor } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";

export type NodeKind = "start" | "end" | "human" | "system" | "decision";

/** Etiqueta + color de chip + tono del icono por tipo de nodo (tokens BoardUI). */
export const NODE_KIND_META: Record<
  NodeKind,
  { label: string; chip: ChipColor; icon: string }
> = {
  start: { label: "Inicio", chip: "lime", icon: "text-status-lime-text" },
  end: { label: "Fin", chip: "rose", icon: "text-status-rose-text" },
  human: { label: "Tarea humana", chip: "blue", icon: "text-accent-500" },
  system: { label: "Sistema", chip: "neutral", icon: "text-foreground-icon-secondary" },
  decision: { label: "Decisión", chip: "yellow", icon: "text-status-yellow-text" },
};

/**
 * Clases base para cualquier nodo de workflow: tarjeta BoardUI (rounded-2xl,
 * borde de botón, superficie primaria, shadow-xs). `selected` usa el acento y
 * `invalid` el borde de error para señalar fallos del GraphValidator.
 */
export function nodeBaseClass(opts: {
  type: NodeKind;
  selected?: boolean;
  invalid?: boolean;
}): string {
  return cx(
    "flex w-60 flex-col gap-2.5 rounded-2xl border bg-background-primary-default p-3 shadow-xs",
    "transition-[border-color,box-shadow] duration-150 ease-out hover:shadow-sm",
    opts.invalid
      ? "border-border-error-default ring-3 ring-border-error-default/20"
      : opts.selected
        ? "border-accent-500 ring-3 ring-accent-500/20"
        : "border-border-button-default hover:border-border-button-hover",
  );
}

/** Handles de React Flow con tokens neutros; acento al pasar el cursor. */
export const handleClass =
  "size-2.5! border-2! border-foreground-icon-tertiary! bg-background-primary-default! transition-colors hover:border-accent-500! hover:bg-accent-500!";

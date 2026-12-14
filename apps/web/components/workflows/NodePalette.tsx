"use client";

import {
  RiUserFollowLine as UserCheck,
  RiSettings3Line as Cog,
  RiGitForkLine as GitFork,
  RiPlayLine as Play,
  RiCheckboxBlankLine as Square,
  RiInformationLine as Info,
  RiDraggable as Grip,
} from "@remixicon/react";
import type { WorkflowNodeType } from "@/lib/workflow-types";
import { cx } from "@/utils/cx";
import { NODE_KIND_META, type NodeKind } from "./nodes/shared";

interface PaletteItem {
  type: WorkflowNodeType;
  kind: NodeKind;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  description: string;
}

const ITEMS: PaletteItem[] = [
  {
    type: "START",
    kind: "start",
    label: "Inicio",
    icon: Play,
    description: "Punto de entrada del flujo (máximo 1).",
  },
  {
    type: "END",
    kind: "end",
    label: "Fin",
    icon: Square,
    description: "Cierre del flujo (mínimo 1).",
  },
  {
    type: "HUMAN_TASK",
    kind: "human",
    label: "Tarea humana",
    icon: UserCheck,
    description: "Revisión/aprobación por un rol o usuario.",
  },
  {
    type: "SYSTEM",
    kind: "system",
    label: "Acción sistema",
    icon: Cog,
    description: "Actualiza estado de la solicitud automáticamente.",
  },
  {
    type: "DECISION",
    kind: "decision",
    label: "Decisión",
    icon: GitFork,
    description: "Bifurca según condiciones (EVALUATE).",
  },
];

/**
 * Paleta lateral que enumera los tipos de nodo arrastrables. El destino
 * (canvas) escucha el drop y procesa `data-workflow-node-type`. El DnD se
 * implementa con HTML5 nativo para no añadir dependencias.
 */
export function NodePalette({ readOnly = false }: { readOnly?: boolean }) {
  return (
    <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-e border-separator-border bg-background-primary-default p-4">
      <div className="flex flex-col gap-0.5">
        <h3 className="m-0 text-headline-semibold text-text-primary">Tipos de nodo</h3>
        <p className="text-body-2-regular text-text-tertiary">
          {readOnly
            ? "Modo solo lectura: no se puede editar."
            : "Arrastra al lienzo para añadirlos."}
        </p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <li
              key={item.type}
              draggable={!readOnly}
              onDragStart={(e) => {
                e.dataTransfer.setData(
                  "application/workflow-node-type",
                  item.type,
                );
                e.dataTransfer.effectAllowed = "move";
              }}
              className={cx(
                "group flex cursor-grab items-start gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3 shadow-xs",
                "transition-[border-color,background-color] duration-150 ease-out hover:border-border-button-hover hover:bg-background-primary-hover active:cursor-grabbing",
                readOnly && "cursor-not-allowed opacity-60",
              )}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
                <Icon className={cx("size-4", NODE_KIND_META[item.kind].icon)} aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-body-medium text-text-primary">{item.label}</p>
                <p className="text-caption-1-regular text-text-tertiary">{item.description}</p>
              </div>
              {!readOnly && (
                <Grip
                  className="mt-0.5 size-4 shrink-0 text-foreground-icon-quaternary transition-colors group-hover:text-foreground-icon-secondary"
                  aria-hidden
                />
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-auto flex items-start gap-2 rounded-2xl bg-background-secondary-default p-3 text-caption-1-regular text-text-secondary">
        <Info className="mt-px size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
        <p>Las posiciones se guardan al “Guardar borrador”.</p>
      </div>
    </aside>
  );
}

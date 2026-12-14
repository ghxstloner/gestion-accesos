"use client";

import type { ComponentType, ReactNode } from "react";
import { Handle, Position } from "@xyflow/react";
import { Chip } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";
import { NODE_KIND_META, handleClass, nodeBaseClass, type NodeKind } from "./shared";

/**
 * Tarjeta BoardUI común a todos los nodos del lienzo: icono en tile,
 * nombre en `text-body-medium`, chip con el tipo y cuerpo opcional.
 */
export function NodeCard({
  kind,
  icon: Icon,
  name,
  selected,
  invalid,
  target = true,
  source = true,
  children,
}: {
  kind: NodeKind;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
  name: string;
  selected?: boolean;
  invalid?: boolean;
  target?: boolean;
  source?: boolean;
  children?: ReactNode;
}) {
  const meta = NODE_KIND_META[kind];
  return (
    <div className={nodeBaseClass({ type: kind, selected, invalid })}>
      {target && <Handle type="target" position={Position.Left} className={handleClass} />}
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-background-secondary-default">
          <Icon className={cx("size-4", meta.icon)} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <p className="w-full truncate text-body-medium text-text-primary">{name}</p>
          <Chip variant="caption" color={meta.chip} className="py-0.5">
            {meta.label}
          </Chip>
        </div>
      </div>
      {children && (
        <div className="flex flex-col gap-1.5 border-t border-separator-border pt-2.5 text-body-2-regular text-text-tertiary">
          {children}
        </div>
      )}
      {source && <Handle type="source" position={Position.Right} className={handleClass} />}
    </div>
  );
}

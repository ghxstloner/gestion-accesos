"use client";

import type { NodeProps } from "@xyflow/react";
import { RiSettings3Line as Cog } from "@remixicon/react";
import { type WorkflowNodeData } from "@/lib/workflow-mapping";
import { NodeCard } from "./NodeCard";

export function SystemNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  const action = nodeData.config?.systemAction;
  const target = nodeData.config?.targetRequestStatus;
  return (
    <NodeCard
      kind="system"
      icon={Cog}
      name={nodeData.name}
      selected={Boolean(selected)}
      invalid={Boolean(nodeData._invalid)}
    >
      {action === "UPDATE_REQUEST_STATUS" ? (
        <p>
          Estado →{" "}
          <span className="text-body-2-medium text-text-primary">{target ?? "—"}</span>
        </p>
      ) : (
        <p>Acción: sin cambios (NOOP)</p>
      )}
    </NodeCard>
  );
}

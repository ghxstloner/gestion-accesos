"use client";

import type { NodeProps } from "@xyflow/react";
import { RiCheckboxBlankLine as Square } from "@remixicon/react";
import { type WorkflowNodeData } from "@/lib/workflow-mapping";
import { NodeCard } from "./NodeCard";

export function EndNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  return (
    <NodeCard
      kind="end"
      icon={Square}
      name={nodeData.name}
      selected={Boolean(selected)}
      invalid={Boolean(nodeData._invalid)}
      source={false}
    />
  );
}

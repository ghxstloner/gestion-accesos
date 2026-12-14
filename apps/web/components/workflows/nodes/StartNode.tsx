"use client";

import type { NodeProps } from "@xyflow/react";
import { RiPlayLine as Play } from "@remixicon/react";
import { type WorkflowNodeData } from "@/lib/workflow-mapping";
import { NodeCard } from "./NodeCard";

export function StartNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  return (
    <NodeCard
      kind="start"
      icon={Play}
      name={nodeData.name}
      selected={Boolean(selected)}
      invalid={Boolean(nodeData._invalid)}
      target={false}
    />
  );
}

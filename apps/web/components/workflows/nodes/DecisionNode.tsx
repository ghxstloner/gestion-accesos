"use client";

import type { NodeProps } from "@xyflow/react";
import { RiGitForkLine as GitFork } from "@remixicon/react";
import { type WorkflowNodeData } from "@/lib/workflow-mapping";
import { NodeCard } from "./NodeCard";

export function DecisionNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  return (
    <NodeCard
      kind="decision"
      icon={GitFork}
      name={nodeData.name}
      selected={Boolean(selected)}
      invalid={Boolean(nodeData._invalid)}
    />
  );
}

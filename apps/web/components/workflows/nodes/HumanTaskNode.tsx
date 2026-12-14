"use client";

import type { NodeProps } from "@xyflow/react";
import { RiUserFollowLine as UserCheck } from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { type WorkflowNodeData } from "@/lib/workflow-mapping";
import { NodeCard } from "./NodeCard";

const OUTCOME_LABEL: Record<string, string> = {
  APPROVE: "Aprobar",
  REJECT: "Rechazar",
  RETURN_FOR_CORRECTION: "Devolver",
  RESUBMIT: "Reenviar",
  CANCEL: "Cancelar",
  COMPLETE: "Completar",
};

const ROLE_LABEL: Record<string, string> = {
  SYSTEM_ADMIN: "Admin general",
  COMPANY_ADMIN: "Admin empresa",
  DOCUMENT_RECEIVER: "Receptor docs",
  ACCESS_DOCUMENTS_MANAGER: "Jefe docs",
  CARD_ISSUER: "Emisor carné",
  APPLICANT: "Solicitante",
};

export function HumanTaskNode({ data, selected }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  const outcomes = nodeData.config?.outcomes ?? [];
  const role = nodeData.assignment?.roleCode;
  const userId = nodeData.assignment?.userId;
  return (
    <NodeCard
      kind="human"
      icon={UserCheck}
      name={nodeData.name}
      selected={Boolean(selected)}
      invalid={Boolean(nodeData._invalid)}
    >
      <p className="truncate">
        {role && (ROLE_LABEL[role] ?? role)}
        {userId && ` · usuario ${userId.slice(0, 8)}…`}
        {!role && !userId && (
          <span className="text-text-error-primary">Sin asignación</span>
        )}
      </p>
      {outcomes.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {outcomes.map((o) => (
            <Chip key={o} variant="caption" color="soft" className="py-0.5">
              {OUTCOME_LABEL[o] ?? o}
            </Chip>
          ))}
        </div>
      ) : (
        <p className="text-text-error-primary">Sin outcomes</p>
      )}
    </NodeCard>
  );
}

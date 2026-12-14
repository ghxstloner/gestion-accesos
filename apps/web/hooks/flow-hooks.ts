"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export type FlowCode = "A" | "B" | "C" | "D";
export type IntakeChannel = "PORTAL" | "SERVICE_DESK";
export type ExamStatus = "PENDING" | "PASSED" | "FAILED";

export interface FlowStep {
  key: string;
  label: string;
  role: string;
}

export interface RequestFlowView {
  requestId: string;
  flow: FlowCode;
  flowLabel: string;
  steps: FlowStep[];
  intakeChannel: IntakeChannel;
  examRequired: boolean;
  examStatus: ExamStatus | null;
  examCheckedAt: string | null;
  examCheckedByUserId: string | null;
  examNotes: string | null;
  escortRequired: boolean;
  escortUserId: string | null;
  escortName: string | null;
  escortIdentification: string | null;
  escortPhone: string | null;
  escortNotifiedAt: string | null;
  custodyRequired: boolean;
}

const key = (requestId: string) => ["requests", requestId, "flow"] as const;

export function useRequestFlow(requestId: string | undefined) {
  return useQuery({
    queryKey: key(requestId ?? ""),
    queryFn: () => apiFetch<RequestFlowView>(`/requests/${requestId}/flow`),
    enabled: !!requestId,
  });
}

function useFlowMutation<TInput>(
  requestId: string,
  path: string,
  method: "PUT" | "POST",
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) =>
      apiFetch<RequestFlowView>(`/requests/${requestId}/flow/${path}`, {
        method,
        json: input,
      }),
    onSuccess: (data) => {
      qc.setQueryData(key(requestId), data);
      void qc.invalidateQueries({ queryKey: ["requests", requestId] });
    },
  });
}

export function useSetIntakeChannel(requestId: string) {
  return useFlowMutation<{ intakeChannel: IntakeChannel }>(
    requestId,
    "intake-channel",
    "PUT",
  );
}

export function useSetEscort(requestId: string) {
  return useFlowMutation<{
    escortUserId?: string | null;
    escortName: string;
    escortIdentification: string;
    escortPhone?: string | null;
  }>(requestId, "escort", "PUT");
}

export function useRecordExam(requestId: string) {
  return useFlowMutation<{ result: ExamStatus; notes?: string | null }>(
    requestId,
    "exam",
    "POST",
  );
}

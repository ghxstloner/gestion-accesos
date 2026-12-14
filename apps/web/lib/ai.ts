"use client";

import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { apiFetch } from "@/lib/api-client";
import { API_BASE_URL } from "@/lib/api-config";
import {
  getAccessToken,
  onAccessTokenChange,
  refreshAccessToken,
} from "@/lib/auth-session";

export type AiProviderId = "ANTHROPIC" | "OPENAI" | "GEMINI";

export interface AiProvider {
  id: AiProviderId;
  name: string;
  vendor: string;
  model: string;
  configured: boolean;
}

export interface AiProvidersResponse {
  defaultProvider: AiProviderId;
  providers: AiProvider[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: AiProviderId;
  error?: boolean;
}

export function useAiProviders(enabled = true) {
  return useQuery({
    queryKey: ["ai", "providers"],
    queryFn: () => apiFetch<AiProvidersResponse>("/ai/providers"),
    enabled,
    staleTime: 60_000,
  });
}

/* ---------------------------------------------------------------- store */

const STORAGE_KEY = "sga-assistant";

interface AssistantState {
  open: boolean;
  provider: AiProviderId | null;
  messages: ChatMessage[];
  setOpen: (open: boolean) => void;
  toggle: () => void;
  setProvider: (provider: AiProviderId) => void;
  setMessages: (update: (messages: ChatMessage[]) => ChatMessage[]) => void;
  reset: () => void;
}

function load(): Pick<AssistantState, "provider" | "messages"> {
  if (typeof window === "undefined") return { provider: null, messages: [] };
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { provider: null, messages: [] };
    const parsed = JSON.parse(raw) as Partial<AssistantState>;
    return {
      provider: parsed.provider ?? null,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { provider: null, messages: [] };
  }
}

function persist(state: Pick<AssistantState, "provider" | "messages">) {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ provider: state.provider, messages: state.messages }),
    );
  } catch {
    /* storage full or unavailable */
  }
}

export const useAssistant = create<AssistantState>((set, get) => ({
  open: false,
  ...load(),
  setOpen: (open) => set({ open }),
  toggle: () => set({ open: !get().open }),
  setProvider: (provider) => {
    set({ provider });
    persist(get());
  },
  setMessages: (update) => {
    set({ messages: update(get().messages) });
    persist(get());
  },
  reset: () => {
    set({ messages: [] });
    persist(get());
  },
}));

/** Clears the conversation from this tab (call on logout). */
export function clearAssistant() {
  useAssistant.setState({ messages: [], open: false });
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/* --------------------------------------------------------------- stream */

export class AssistantError extends Error {}

/**
 * Sends the conversation to the API and yields text deltas as they arrive
 * (Server-Sent Events over a POST request).
 */
export async function* streamChat(
  provider: AiProviderId,
  messages: Pick<ChatMessage, "role" | "content">[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  const send = () =>
    fetch(`${API_BASE_URL}/ai/chat`, {
      method: "POST",
      credentials: "include",
      signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(getAccessToken()
          ? { Authorization: `Bearer ${getAccessToken()}` }
          : {}),
      },
      body: JSON.stringify({ provider, messages }),
    });

  let res = await send();
  if (res.status === 401 && (await refreshAccessToken())) res = await send();

  if (!res.ok || !res.body) {
    let message = "No fue posible contactar al asistente.";
    try {
      const payload = (await res.json()) as { message?: unknown };
      if (payload?.message) message = String(payload.message);
    } catch {
      /* not JSON */
    }
    if (res.status === 429)
      message = "Demasiadas solicitudes. Espera unos segundos e inténtalo de nuevo.";
    throw new AssistantError(message);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const frame = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      boundary = buffer.indexOf("\n\n");
      const data = frame
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (!data) continue;
      const event = JSON.parse(data) as
        | { type: "delta"; text: string }
        | { type: "done" }
        | { type: "error"; message: string };
      if (event.type === "delta") yield event.text;
      else if (event.type === "error") throw new AssistantError(event.message);
      else return;
    }
  }
}

// Signing out (or losing the session) wipes the conversation from this tab.
if (typeof window !== "undefined") {
  onAccessTokenChange((token) => {
    if (!token) clearAssistant();
  });
}

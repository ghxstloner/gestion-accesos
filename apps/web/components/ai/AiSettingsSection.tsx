"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  RiCheckboxCircleFill,
  RiDeleteBin6Line,
  RiEyeLine,
  RiEyeOffLine,
  RiSaveLine,
} from "@remixicon/react";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Chip } from "@/components/base/badges/chip";
import {
  useUpdateSettingsMutation,
  type SystemSettingsResponse,
} from "@/hooks/api-hooks";
import { toast } from "@/hooks/use-toast";
import type { AiProviderId } from "@/lib/ai";
import { cn } from "@/lib/utils";
import { AssistantOrb } from "./AssistantOrb";
import { ProviderTile } from "./ProviderLogo";

const PROVIDERS: Array<{
  id: AiProviderId;
  name: string;
  vendor: string;
  keyField: "anthropicApiKey" | "openaiApiKey" | "geminiApiKey";
  modelField: "anthropicModel" | "openaiModel" | "geminiModel";
  configuredField:
    | "anthropicApiKeyConfigured"
    | "openaiApiKeyConfigured"
    | "geminiApiKeyConfigured";
  defaultModel: string;
  models: string[];
  keyHint: string;
}> = [
  {
    id: "ANTHROPIC",
    name: "Claude",
    vendor: "Anthropic",
    keyField: "anthropicApiKey",
    modelField: "anthropicModel",
    configuredField: "anthropicApiKeyConfigured",
    defaultModel: "claude-opus-5-5",
    models: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5", "claude-fable-5-2"],
    keyHint: "sk-ant-…",
  },
  {
    id: "OPENAI",
    name: "ChatGPT",
    vendor: "OpenAI",
    keyField: "openaiApiKey",
    modelField: "openaiModel",
    configuredField: "openaiApiKeyConfigured",
    defaultModel: "gpt-6.3-astra",
    models: ["gpt-6.3-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6-luna"],
    keyHint: "sk-…",
  },
  {
    id: "GEMINI",
    name: "Gemini",
    vendor: "Google",
    keyField: "geminiApiKey",
    modelField: "geminiModel",
    configuredField: "geminiApiKeyConfigured",
    defaultModel: "gemini-3.8-flash",
    models: ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-4-carbon", "gemini-4-neon"],
    keyHint: "AIza…",
  },
];

type Draft = {
  aiDefaultProvider: AiProviderId;
  keys: Record<AiProviderId, string>;
  models: Record<AiProviderId, string>;
  clear: AiProviderId[];
};

function draftFrom(data: SystemSettingsResponse): Draft {
  return {
    aiDefaultProvider: data.aiDefaultProvider ?? "ANTHROPIC",
    keys: { ANTHROPIC: "", OPENAI: "", GEMINI: "" },
    models: {
      ANTHROPIC: data.anthropicModel ?? "",
      OPENAI: data.openaiModel ?? "",
      GEMINI: data.geminiModel ?? "",
    },
    clear: [],
  };
}

export function AiSettingsSection({ data }: { data: SystemSettingsResponse }) {
  const update = useUpdateSettingsMutation();
  const [draft, setDraft] = useState<Draft>(() => draftFrom(data));
  const [reveal, setReveal] = useState<AiProviderId | null>(null);

  const isConfigured = (p: (typeof PROVIDERS)[number]) =>
    (Boolean(data[p.configuredField]) && !draft.clear.includes(p.id)) ||
    Boolean(draft.keys[p.id].trim());

  const save = async () => {
    try {
      const saved = await update.mutateAsync({
        aiDefaultProvider: draft.aiDefaultProvider,
        anthropicApiKey: draft.keys.ANTHROPIC || undefined,
        openaiApiKey: draft.keys.OPENAI || undefined,
        geminiApiKey: draft.keys.GEMINI || undefined,
        anthropicModel: draft.models.ANTHROPIC.trim(),
        openaiModel: draft.models.OPENAI.trim(),
        geminiModel: draft.models.GEMINI.trim(),
        clearAiKeys: draft.clear.length ? draft.clear : undefined,
      });
      setDraft(draftFrom(saved));
      setReveal(null);
      toast({
        title: "Asistente actualizado",
        description: "Las claves se guardaron cifradas.",
      });
    } catch (error) {
      toast({
        title: "No se pudo guardar",
        description: error instanceof Error ? error.message : "Verifica los datos.",
        variant: "destructive",
      });
    }
  };

  return (
    <section
      id="ia"
      className="flex min-w-0 scroll-mt-24 flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs"
    >
      <header className="relative flex flex-wrap items-start gap-3 px-5 pb-4 pt-5">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(60%_100%_at_0%_0%,rgba(31,91,255,0.10),transparent),radial-gradient(50%_100%_at_100%_0%,rgba(255,100,130,0.08),transparent)]"
        />
        <AssistantOrb className="relative size-9" />
        <div className="relative flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="m-0 text-headline-semibold text-text-primary">
            Inteligencia artificial
          </h3>
          <p className="text-body-2-regular text-text-tertiary">
            Conecta Claude, ChatGPT o Gemini para el Asistente SGA. Las claves se guardan
            cifradas y nunca se muestran.
          </p>
        </div>
        <Button
          className="relative"
          size="small"
          leadingIcon={RiSaveLine}
          onClick={save}
          disabled={update.isPending}
        >
          {update.isPending ? "Guardando…" : "Guardar IA"}
        </Button>
      </header>

      <div className="grid gap-3 px-5 pb-5 lg:grid-cols-3">
        {PROVIDERS.map((p, i) => {
          const configured = isConfigured(p);
          const isDefault = draft.aiDefaultProvider === p.id;
          const pendingRemoval = draft.clear.includes(p.id);
          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 32, delay: i * 0.05 }}
              className={cn(
                "flex min-w-0 flex-col gap-4 rounded-2xl border p-4 transition-[border-color,box-shadow] duration-300",
                isDefault
                  ? "border-accent-300 shadow-[0_0_0_4px_rgba(31,91,255,0.08)]"
                  : "border-border-button-default",
              )}
            >
              <div className="flex items-center gap-3">
                <ProviderTile provider={p.id} size="lg" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body-semibold text-text-primary">{p.name}</span>
                  <span className="text-caption-1-regular text-text-tertiary">{p.vendor}</span>
                </div>
                {configured ? (
                  <Chip variant="caption" color="lime" className="gap-1">
                    <RiCheckboxCircleFill className="size-3.5" aria-hidden />
                    Activo
                  </Chip>
                ) : (
                  <Chip variant="caption" color="neutral">
                    {pendingRemoval ? "Se quitará" : "Sin clave"}
                  </Chip>
                )}
              </div>

              <Field>
                <FieldLabel>Clave API</FieldLabel>
                <div className="relative">
                  <Input
                    type={reveal === p.id ? "text" : "password"}
                    value={draft.keys[p.id]}
                    onChange={(e) => {
                      const value = e.target.value;
                      setDraft((d) => ({
                        ...d,
                        keys: { ...d.keys, [p.id]: value },
                        clear: d.clear.filter((x) => x !== p.id),
                      }));
                    }}
                    placeholder={
                      data[p.configuredField] && !pendingRemoval
                        ? "•••••••• (guardada)"
                        : p.keyHint
                    }
                    autoComplete="off"
                    spellCheck={false}
                    className="pe-11 font-mono text-[13px]"
                  />
                  <IconButton
                    type="button"
                    icon={reveal === p.id ? RiEyeOffLine : RiEyeLine}
                    size="small"
                    aria-label={reveal === p.id ? "Ocultar clave" : "Mostrar clave"}
                    onClick={() => setReveal((r) => (r === p.id ? null : p.id))}
                    className="absolute end-1.5 top-1/2 -translate-y-1/2"
                  />
                </div>
              </Field>

              <Field>
                <FieldLabel>Modelo</FieldLabel>
                <Input
                  list={`ai-models-${p.id}`}
                  value={draft.models[p.id]}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDraft((d) => ({ ...d, models: { ...d.models, [p.id]: value } }));
                  }}
                  placeholder={p.defaultModel}
                  spellCheck={false}
                  className="font-mono text-[13px]"
                />
                <datalist id={`ai-models-${p.id}`}>
                  {p.models.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>

              <div className="mt-auto flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-body-2-regular text-text-secondary">
                  <input
                    type="radio"
                    name="ai-default-provider"
                    checked={isDefault}
                    onChange={() => setDraft((d) => ({ ...d, aiDefaultProvider: p.id }))}
                    className="size-4 accent-[var(--color-accent-500)]"
                  />
                  Predeterminado
                </label>
                {data[p.configuredField] && !pendingRemoval && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        keys: { ...d.keys, [p.id]: "" },
                        clear: [...d.clear, p.id],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-caption-1-regular text-text-tertiary transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"
                  >
                    <RiDeleteBin6Line className="size-3.5" aria-hidden />
                    Quitar clave
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

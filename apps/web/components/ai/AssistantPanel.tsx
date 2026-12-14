"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  RiArrowUpLine,
  RiChatNewLine,
  RiCloseLine,
  RiFileCopyLine,
  RiCheckLine,
  RiSettings4Line,
  RiStopFill,
} from "@remixicon/react";
import { cn } from "@/lib/utils";
import { useCurrentUserData } from "@/lib/store";
import {
  AssistantError,
  streamChat,
  useAiProviders,
  useAssistant,
  type AiProviderId,
  type ChatMessage,
} from "@/lib/ai";
import { AssistantOrb } from "./AssistantOrb";
import "./assistant.css";
import { ProviderLogo, ProviderTile } from "./ProviderLogo";

const SUGGESTIONS = [
  "¿Cómo creo una solicitud de carné permanente?",
  "¿Qué significa que una solicitud fue devuelta para corrección?",
  "Explícame el ciclo completo de aprobación",
  "¿Qué documentos se revisan en una solicitud?",
];

const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function AssistantPanel() {
  const open = useAssistant((s) => s.open);
  const setOpen = useAssistant((s) => s.setOpen);
  const toggle = useAssistant((s) => s.toggle);
  const reduce = useReducedMotion();

  // ⌘J / Ctrl+J opens the assistant from anywhere; Esc closes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        toggle();
      } else if (event.key === "Escape" && useAssistant.getState().open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="assistant-scrim"
            className="fixed inset-0 z-[90] bg-slate-950/10 backdrop-blur-[2px] md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            key="assistant-panel"
            role="dialog"
            aria-label="Asistente SGA"
            className={cn(
              "fixed z-[95] flex flex-col overflow-hidden",
              "inset-0 md:inset-auto md:bottom-3 md:right-3 md:top-3 md:w-[420px] md:rounded-[28px]",
              "border border-white/60 bg-white/80 shadow-[0_24px_80px_-20px_rgba(15,40,120,0.45),0_2px_6px_rgba(15,23,42,0.06)] backdrop-blur-2xl backdrop-saturate-150",
              "dark:border-white/10 dark:bg-[#0E1424]/85",
            )}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: 40, scale: 0.97 }}
            transition={spring}
            style={{ transformOrigin: "bottom right" }}
          >
            <AssistantBody onClose={() => setOpen(false)} />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function AssistantBody({ onClose }: { onClose: () => void }) {
  const user = useCurrentUserData();
  const { data, isLoading } = useAiProviders();
  const messages = useAssistant((s) => s.messages);
  const setMessages = useAssistant((s) => s.setMessages);
  const reset = useAssistant((s) => s.reset);
  const storedProvider = useAssistant((s) => s.provider);
  const setProvider = useAssistant((s) => s.setProvider);
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isAdmin = user?.role === "ADMIN_GENERAL";

  const providers = data?.providers ?? [];
  const configured = providers.filter((p) => p.configured);
  const provider: AiProviderId | null =
    (storedProvider && configured.some((p) => p.id === storedProvider)
      ? storedProvider
      : (configured.find((p) => p.id === data?.defaultProvider)?.id ??
        configured[0]?.id)) ?? null;
  const active = providers.find((p) => p.id === provider);

  // Keep the newest message in view while streaming.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? "auto" : "smooth" });
  }, [messages, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || !provider || streaming) return;
      const history = useAssistant.getState().messages.filter((m) => !m.error);
      const userMsg: ChatMessage = { id: uid(), role: "user", content };
      const reply: ChatMessage = { id: uid(), role: "assistant", content: "", provider };
      setMessages((prev) => [...prev, userMsg, reply]);
      setStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const turns = [...history, userMsg]
          .slice(-30)
          .map(({ role, content: c }) => ({ role, content: c }));
        for await (const delta of streamChat(provider, turns, controller.signal)) {
          setMessages((prev) =>
            prev.map((m) => (m.id === reply.id ? { ...m, content: m.content + delta } : m)),
          );
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          const message =
            error instanceof AssistantError
              ? error.message
              : "Se perdió la conexión con el asistente.";
          setMessages((prev) =>
            prev.map((m) =>
              m.id === reply.id ? { ...m, content: m.content || message, error: !m.content } : m,
            ),
          );
        }
      } finally {
        setMessages((prev) =>
          prev.filter((m) => !(m.id === reply.id && !m.content)),
        );
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [provider, streaming, setMessages],
  );

  const stop = () => abortRef.current?.abort();

  return (
    <>
      {/* Header */}
      <header className="flex items-center gap-3 px-4 pb-3 pt-4">
        <AssistantOrb className="size-9" active={streaming} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold tracking-[-0.01em] text-text-primary">
            Asistente SGA
          </p>
          <p className="truncate text-xs text-text-tertiary">
            {active ? `${active.name} · ${active.model}` : "Inteligencia artificial"}
          </p>
        </div>
        <IconAction label="Nueva conversación" onClick={reset} disabled={streaming || !messages.length}>
          <RiChatNewLine className="size-[18px]" />
        </IconAction>
        <IconAction label="Cerrar asistente" onClick={onClose}>
          <RiCloseLine className="size-5" />
        </IconAction>
      </header>

      {/* Provider switcher */}
      <div className="px-4 pb-3">
        <ProviderSwitcher
          value={provider}
          loading={isLoading}
          providers={providers}
          disabled={streaming}
          onChange={setProvider}
        />
      </div>

      <div className="mx-4 h-px bg-gradient-to-r from-transparent via-border-button-default to-transparent" />

      {/* Conversation */}
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {!isLoading && configured.length === 0 ? (
          <NotConfigured isAdmin={isAdmin} />
        ) : messages.length === 0 ? (
          <Welcome name={user?.firstName} onPick={send} disabled={!provider} />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            <AnimatePresence initial={false}>
              {messages.map((m, i) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  typing={streaming && i === messages.length - 1 && m.role === "assistant"}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <Composer
        disabled={!provider}
        streaming={streaming}
        onSend={send}
        onStop={stop}
        providerName={active?.name}
      />
    </>
  );
}

function IconAction({
  label,
  children,
  onClick,
  disabled,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex size-9 items-center justify-center rounded-full text-text-secondary transition-[background-color,transform,color] duration-200 hover:bg-black/[0.05] hover:text-text-primary active:scale-90 disabled:pointer-events-none disabled:opacity-40 dark:hover:bg-white/10"
    >
      {children}
    </button>
  );
}

function ProviderSwitcher({
  value,
  providers,
  loading,
  disabled,
  onChange,
}: {
  value: AiProviderId | null;
  providers: { id: AiProviderId; name: string; configured: boolean }[];
  loading: boolean;
  disabled: boolean;
  onChange: (id: AiProviderId) => void;
}) {
  const layoutId = useId();
  if (loading) {
    return <div className="h-10 animate-pulse rounded-2xl bg-black/[0.04] dark:bg-white/5" />;
  }
  return (
    <div
      role="radiogroup"
      aria-label="Modelo de IA"
      className="grid grid-cols-3 gap-1 rounded-2xl bg-black/[0.045] p-1 dark:bg-white/[0.06]"
    >
      {providers.map((p) => {
        const selected = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={!p.configured || disabled}
            title={p.configured ? p.name : `${p.name} · sin configurar`}
            onClick={() => onChange(p.id)}
            className={cn(
              "relative flex h-8 items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium transition-colors duration-200",
              selected ? "text-text-primary" : "text-text-secondary hover:text-text-primary",
              !p.configured && "cursor-not-allowed opacity-40",
            )}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.12),0_0_0_0.5px_rgba(15,23,42,0.06)] dark:bg-white/15"
                transition={spring}
              />
            )}
            <span className="relative flex items-center gap-1.5">
              <ProviderLogo
                provider={p.id}
                className={cn(
                  "size-4 transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)]",
                  selected && "scale-110",
                )}
              />
              {p.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Welcome({
  name,
  onPick,
  disabled,
}: {
  name?: string;
  onPick: (text: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex h-full flex-col justify-end gap-6 pb-2">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.05 }}
        className="flex flex-col items-start gap-3"
      >
        <AssistantOrb className="size-14" />
        <h2 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-text-primary">
          Hola{name ? `, ${name}` : ""}.
          <br />
          <span className="bg-gradient-to-r from-[#1F5BFF] via-[#7D5CFF] to-[#FF6482] bg-clip-text text-transparent">
            ¿En qué te ayudo hoy?
          </span>
        </h2>
        <p className="text-sm text-text-tertiary">
          Pregúntame sobre solicitudes, revisiones, carnés o cómo usar el sistema.
        </p>
      </motion.div>
      <div className="flex flex-col gap-2">
        {SUGGESTIONS.map((s, i) => (
          <motion.button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => onPick(s)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.12 + i * 0.05 }}
            whileHover={{ x: 3 }}
            whileTap={{ scale: 0.98 }}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white/70 px-3.5 py-2.5 text-left text-[13px] text-text-secondary shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-accent-200 hover:text-text-primary disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04]"
          >
            {s}
            <RiArrowUpLine className="size-4 shrink-0 rotate-45 text-text-placeholder transition-colors group-hover:text-accent-500" />
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function NotConfigured({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex -space-x-2">
        {(["ANTHROPIC", "OPENAI", "GEMINI"] as const).map((p, i) => (
          <motion.span
            key={p}
            initial={{ opacity: 0, y: 8, rotate: -6 }}
            animate={{ opacity: 1, y: 0, rotate: (i - 1) * 6 }}
            transition={{ ...spring, delay: i * 0.06 }}
          >
            <ProviderTile provider={p} size="lg" className="ring-4 ring-white dark:ring-[#0E1424]" />
          </motion.span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-semibold text-text-primary">El asistente aún no está activo</p>
        <p className="text-sm text-text-tertiary">
          {isAdmin
            ? "Registra una clave de Claude, ChatGPT o Gemini para empezar."
            : "Pide a un administrador que configure un proveedor de IA."}
        </p>
      </div>
      {isAdmin && (
        <Link
          href="/settings#ia"
          onClick={() => useAssistant.getState().setOpen(false)}
          className="inline-flex items-center gap-1.5 rounded-full bg-accent-500 px-4 py-2 text-sm font-medium text-white shadow-[0_6px_16px_-6px_rgba(31,91,255,0.7)] transition-transform hover:bg-accent-600 active:scale-95"
        >
          <RiSettings4Line className="size-4" />
          Configurar IA
        </Link>
      )}
    </div>
  );
}

function MessageBubble({ message, typing }: { message: ChatMessage; typing: boolean }) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={spring}
      className={cn("group flex gap-2.5", isUser ? "justify-end" : "justify-start")}
    >
      {!isUser && message.provider && (
        <ProviderTile provider={message.provider} size="sm" className="mt-0.5" />
      )}
      <div className={cn("flex min-w-0 max-w-[85%] flex-col gap-1", isUser && "items-end")}>
        <div
          className={cn(
            "rounded-[20px] px-3.5 py-2.5 text-[14px] leading-relaxed",
            isUser
              ? "rounded-br-md bg-gradient-to-b from-[#3B7BFF] to-[#1F5BFF] text-white shadow-[0_4px_14px_-6px_rgba(31,91,255,0.8)]"
              : message.error
                ? "rounded-bl-md border border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                : "rounded-bl-md bg-black/[0.045] text-text-primary dark:bg-white/[0.07]",
          )}
        >
          {isUser || message.error ? (
            <p className="m-0 whitespace-pre-wrap break-words">{message.content}</p>
          ) : message.content ? (
            <div className="sga-markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
              {typing && <span className="sga-caret" aria-hidden />}
            </div>
          ) : (
            <TypingDots />
          )}
        </div>
        {!isUser && !typing && message.content && !message.error && (
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-text-placeholder opacity-0 transition-opacity hover:text-text-secondary focus-visible:opacity-100 group-hover:opacity-100"
          >
            {copied ? <RiCheckLine className="size-3.5 text-[#34C759]" /> : <RiFileCopyLine className="size-3.5" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        )}
      </div>
    </motion.li>
  );
}

function TypingDots() {
  return (
    <span className="flex h-5 items-center gap-1" aria-label="Escribiendo">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-[sga-typing_1.1s_ease-in-out_infinite] rounded-full bg-text-tertiary motion-reduce:animate-none"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

function Composer({
  disabled,
  streaming,
  onSend,
  onStop,
  providerName,
}: {
  disabled: boolean;
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  providerName?: string;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  const autosize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const submit = () => {
    if (!value.trim() || disabled || streaming) return;
    onSend(value);
    setValue("");
    requestAnimationFrame(autosize);
  };

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="px-3 pb-3 pt-1">
      <div
        className={cn(
          "flex items-end gap-2 rounded-[22px] border border-black/[0.08] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition-[border-color,box-shadow] duration-200",
          "focus-within:border-accent-300 focus-within:shadow-[0_0_0_4px_rgba(31,91,255,0.12)]",
          "dark:border-white/10 dark:bg-white/[0.05]",
        )}
      >
        <textarea
          ref={ref}
          rows={1}
          value={value}
          disabled={disabled}
          maxLength={12000}
          onChange={(e) => {
            setValue(e.target.value);
            autosize();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={providerName ? `Escribe a ${providerName}…` : "Escribe tu pregunta…"}
          aria-label="Mensaje para el asistente"
          className="max-h-40 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[14px] leading-6 text-text-primary outline-none placeholder:text-text-placeholder disabled:cursor-not-allowed"
        />
        <AnimatePresence mode="popLayout" initial={false}>
          {streaming ? (
            <motion.button
              key="stop"
              type="button"
              onClick={onStop}
              aria-label="Detener respuesta"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={spring}
              className="mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-text-primary text-background-primary-default active:scale-90"
            >
              <RiStopFill className="size-3.5" />
            </motion.button>
          ) : (
            <motion.button
              key="send"
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label="Enviar"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              whileTap={{ scale: 0.88 }}
              transition={spring}
              className={cn(
                "mb-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full transition-colors duration-200",
                canSend
                  ? "bg-gradient-to-b from-[#3B7BFF] to-[#1F5BFF] text-white shadow-[0_4px_12px_-4px_rgba(31,91,255,0.9)]"
                  : "bg-black/[0.07] text-text-placeholder dark:bg-white/10",
              )}
            >
              <RiArrowUpLine className="size-[18px]" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-2 text-center text-[11px] text-text-placeholder">
        La IA puede equivocarse. Verifica la información importante.
      </p>
    </div>
  );
}

/** Header trigger: a compact glass pill with the living orb. */
export function AssistantButton({ className }: { className?: string }) {
  const toggle = useAssistant((s) => s.toggle);
  const open = useAssistant((s) => s.open);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-keyshortcuts="Control+J Meta+J"
      title="Asistente SGA (Ctrl J)"
      className={cn(
        "group inline-flex h-9 items-center gap-2 rounded-full border border-black/[0.07] bg-white/80 pl-1.5 pr-3 text-[13px] font-medium text-text-primary shadow-[0_1px_2px_rgba(15,23,42,0.06)] backdrop-blur transition-[transform,box-shadow,border-color] duration-200",
        "hover:border-accent-200 hover:shadow-[0_6px_18px_-8px_rgba(31,91,255,0.55)] active:scale-95",
        "dark:border-white/10 dark:bg-white/[0.06]",
        className,
      )}
    >
      <AssistantOrb className="size-6 transition-transform duration-500 ease-[cubic-bezier(.34,1.56,.64,1)] group-hover:rotate-[20deg] group-hover:scale-110" />
      <span className="hidden sm:inline">Asistente</span>
    </button>
  );
}

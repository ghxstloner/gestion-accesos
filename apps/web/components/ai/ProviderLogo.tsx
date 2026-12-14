import type { AiProviderId } from "@/lib/ai";
import { cn } from "@/lib/utils";
import { ClaudeLogo, GeminiLogo, OpenAILogo } from "./brand-logos";

export function ProviderLogo({
  provider,
  className,
}: {
  provider: AiProviderId;
  className?: string;
}) {
  if (provider === "ANTHROPIC") return <ClaudeLogo className={className} aria-hidden />;
  if (provider === "GEMINI") return <GeminiLogo className={className} aria-hidden />;
  return (
    <OpenAILogo
      className={cn("text-[#0D0D0D] dark:text-white", className)}
      aria-hidden
    />
  );
}

/** Logo inside a soft white tile, like an app icon. */
export function ProviderTile({
  provider,
  size = "md",
  className,
}: {
  provider: AiProviderId;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box = { sm: "size-6 rounded-lg", md: "size-8 rounded-[10px]", lg: "size-11 rounded-[14px]" }[size];
  const icon = { sm: "size-3.5", md: "size-[18px]", lg: "size-6" }[size];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-white shadow-[0_1px_2px_rgba(15,23,42,0.12),inset_0_0_0_1px_rgba(15,23,42,0.06)] dark:bg-white/10 dark:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]",
        box,
        className,
      )}
    >
      <ProviderLogo provider={provider} className={icon} />
    </span>
  );
}

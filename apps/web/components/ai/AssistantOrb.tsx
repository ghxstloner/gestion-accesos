import { cn } from "@/lib/utils";

/**
 * Living gradient orb used as the assistant's identity: a slowly rotating
 * conic gradient under a glass highlight. Pauses for reduced motion.
 */
export function AssistantOrb({
  className,
  active = false,
}: {
  className?: string;
  /** Spins faster and breathes while the assistant is answering. */
  active?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 overflow-hidden rounded-full shadow-[0_4px_14px_-4px_rgba(31,91,255,0.6)]",
        active && "animate-[sga-orb-breathe_1.6s_ease-in-out_infinite] motion-reduce:animate-none",
        className,
      )}
    >
      <span
        className={cn(
          "absolute -inset-1/2 bg-[conic-gradient(from_0deg,#5AC8FA,#1F5BFF,#7D5CFF,#FF6482,#FFB340,#5AC8FA)]",
          "animate-[spin_9s_linear_infinite] motion-reduce:animate-none",
          active && "animate-[spin_2.4s_linear_infinite]",
        )}
      />
      <span className="absolute inset-[18%] rounded-full bg-white/30 blur-[3px]" />
      <span className="absolute inset-0 rounded-full bg-[radial-gradient(90%_70%_at_30%_20%,rgba(255,255,255,0.75),rgba(255,255,255,0)_55%)]" />
      <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/40" />
    </span>
  );
}

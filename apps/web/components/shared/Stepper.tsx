'use client';

import { RiCheckLine } from '@remixicon/react';
import { ProgressTrack } from '@/components/base/progress/progress';
import { cx } from '@/utils/cx';

export interface Step {
  id: number;
  label: string;
}

/** Wizard progress: BoardUI progress rail + numbered step pills. */
export function Stepper({
  steps,
  current,
  onStepClick,
  className,
}: {
  steps: Step[];
  current: number;
  onStepClick?: (id: number) => void;
  className?: string;
}) {
  const percentage = steps.length ? (current / steps.length) * 100 : 0;
  const currentLabel = steps.find((s) => s.id === current)?.label;

  return (
    <>
      {/* Desktop */}
      <nav aria-label="Progreso del formulario" className={cx('hidden flex-col gap-4 md:flex', className)}>
        <ProgressTrack percentage={percentage} size="sm" />
        <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0 xl:grid-cols-8">
          {steps.map((step) => {
            const done = step.id < current;
            const active = step.id === current;
            const locked = step.id > current;
            return (
              <li key={step.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => onStepClick?.(step.id)}
                  disabled={locked}
                  aria-current={active ? 'step' : undefined}
                  className={cx(
                    'group flex w-full min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-start outline-none transition-colors duration-150',
                    'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                    !locked && 'cursor-pointer hover:bg-background-secondary-hover',
                    locked && 'cursor-not-allowed',
                  )}
                >
                  <span
                    className={cx(
                      'flex size-7 shrink-0 items-center justify-center rounded-full text-caption-1-semibold tabular-nums transition-colors',
                      done && 'bg-accent-500 text-text-white',
                      active && 'bg-background-primary-default text-accent-500 ring-2 ring-accent-500 ring-inset',
                      locked && 'border border-border-button-default bg-background-secondary-default text-text-tertiary',
                    )}
                  >
                    {done ? <RiCheckLine className="size-4" aria-hidden /> : step.id}
                  </span>
                  <span
                    className={cx(
                      'min-w-0 text-caption-1-semibold',
                      active ? 'text-text-primary' : done ? 'text-text-secondary' : 'text-text-tertiary',
                    )}
                  >
                    {step.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Mobile */}
      <div className={cx('flex flex-col gap-2 md:hidden', className)}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-body-medium text-text-primary">
            Paso {current} de {steps.length}
          </span>
          {currentLabel && (
            <span className="truncate text-body-2-regular text-text-tertiary">{currentLabel}</span>
          )}
        </div>
        <ProgressTrack percentage={percentage} size="sm" />
      </div>
    </>
  );
}

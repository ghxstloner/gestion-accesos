'use client';

import { useLayoutEffect, useRef } from 'react';
import type { CSSProperties, ComponentType, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { animate, useReducedMotion } from 'motion/react';
import { Chip } from '@/components/base/badges/chip';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

/** Section shown as the eyebrow above every page title, from the first path segment. */
const SECTION_BY_ROUTE: Record<string, string> = {
  dashboard: 'Panel general',
  companies: 'Administración',
  users: 'Administración',
  'authorized-signers': 'Administración',
  catalogs: 'Administración',
  settings: 'Administración',
  workflows: 'Administración',
  requests: 'Operación',
  reviews: 'Operación',
  issuance: 'Operación',
  custody: 'Operación',
  alerts: 'Operación',
  reports: 'Operación',
  audit: 'Operación',
  'change-password': 'Mi cuenta',
};

function useSectionEyebrow() {
  const pathname = usePathname() ?? '';
  const segment = pathname.split('/').filter(Boolean)[0] ?? '';
  return SECTION_BY_ROUTE[segment];
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Small label above the title. Defaults to the app section of the current route; `false` hides it. */
  eyebrow?: string | false;
  className?: string;
}) {
  const section = useSectionEyebrow();
  const label = eyebrow === false ? undefined : (eyebrow ?? section);
  return (
    <div className={cx('page-heading flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        {label && (
          <p
            className="stagger-in inline-flex w-fit items-center gap-1.5 text-caption-1-semibold tracking-wide text-accent-600 uppercase dark:text-accent-400"
            style={{ '--i': 0 } as CSSProperties}
          >
            <span className="size-1.5 rounded-full bg-accent-500 shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent-500)_18%,transparent)]" />
            {label}
          </p>
        )}
        <h1
          className="stagger-in m-0 text-title-1-semibold tracking-[-0.025em] text-text-primary"
          style={{ '--i': 1 } as CSSProperties}
        >
          {title}
        </h1>
        {description && (
          <p
            className="stagger-in max-w-2xl text-body-regular text-text-tertiary"
            style={{ '--i': 2 } as CSSProperties}
          >
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div
          className="stagger-in flex flex-wrap items-center gap-2"
          style={{ '--i': 2 } as CSSProperties}
        >
          {actions}
        </div>
      )}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-0.5">
        <h3 className="m-0 text-headline-semibold text-text-primary">{title}</h3>
        {description && <p className="text-body-2-regular text-text-tertiary">{description}</p>}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

/** BoardUI card surface with a title row (reference `Panel`). */
export function DetailSection({
  title,
  children,
  className,
  action,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section
      className={cx(
        'flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs',
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-4">
        <h3 className="m-0 text-headline-semibold text-text-primary">{title}</h3>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </header>
      <div className="flex min-w-0 flex-col px-5 pb-5">{children}</div>
    </section>
  );
}

export type StatTone = 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const statIconTone: Record<StatTone, string> = {
  brand: 'text-accent-600 dark:text-accent-400',
  success: 'text-status-lime-text',
  warning: 'text-status-yellow-text',
  danger: 'text-status-rose-text',
  info: 'text-status-blue-text',
  neutral: 'text-foreground-icon-secondary',
};

const statIconSurface: Record<StatTone, string> = {
  brand: 'bg-accent-50 ring-accent-100 dark:bg-accent-950/60 dark:ring-accent-900/60',
  success: 'bg-success-soft ring-success/10',
  warning: 'bg-warning-soft ring-warning/10',
  danger: 'bg-danger-soft ring-danger/10',
  info: 'bg-info-soft ring-info/10',
  neutral: 'bg-background-secondary-default ring-border-button-default',
};

const formatStat = (n: number) => n.toLocaleString('es-PA');

/** Cifra que cuenta desde el valor anterior (desde 0 al montar) con curva suave. */
function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = previous.current;
    previous.current = value;
    if (reduce || from === value) {
      el.textContent = formatStat(value);
      return;
    }
    const controls = animate(from, value, {
      duration: Math.min(1.2, 0.5 + Math.log10(Math.abs(value - from) + 1) * 0.3),
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => {
        el.textContent = formatStat(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);

  return (
    <>
      <span ref={ref} aria-hidden>
        {formatStat(value)}
      </span>
      <span className="sr-only">{formatStat(value)}</span>
    </>
  );
}

/** Metric card (reference overview-metric / KPI look). */
export function StatCard({
  label,
  value,
  icon: Icon,
  trend,
  tone = 'brand',
  caption,
  className,
  index,
}: {
  label: string;
  value: string | number;
  icon?: IconComponent;
  trend?: { value: string; positive?: boolean };
  tone?: StatTone;
  /** Footer line under the value, separated by a hairline. */
  caption?: ReactNode;
  className?: string;
  /** Orden en la rejilla: escalona la entrada. */
  index?: number;
}) {
  return (
    <section
      className={cx(
        'card-lift group flex min-w-0 flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 shadow-xs sm:p-6',
        index !== undefined && 'stagger-in',
        className,
      )}
      style={index !== undefined ? ({ '--i': index + 2 } as CSSProperties) : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-body-medium text-text-secondary">{label}</p>
        {Icon && (
          <span
            className={cx(
              'sga-icon-pop flex size-10 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset',
              statIconSurface[tone],
            )}
          >
            <Icon className={cx('size-5', statIconTone[tone])} aria-hidden />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <strong className="truncate text-display-4-medium tracking-[-0.03em] text-text-primary tabular-nums">
          {typeof value === 'number' ? <CountUp value={value} /> : value}
        </strong>
        {trend && (
          <Chip variant="bold" color={trend.positive ? 'lime' : 'rose'} className="pop-in">
            {trend.value}
          </Chip>
        )}
      </div>
      {caption && (
        <footer className="border-t border-separator-border pt-3 text-body-2-regular text-text-tertiary">
          {caption}
        </footer>
      )}
    </section>
  );
}

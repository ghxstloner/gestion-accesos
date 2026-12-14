'use client';

import { cx } from '@/utils/cx';

/**
 * Marca SGA (misma geometría que public/brand/sga-mark.svg y app/icon.svg):
 * escudo bicolor con una «A» de acceso sobre un cuadrado grafito.
 *
 * `variant="glass"` añade un filo claro para que el cuadrado oscuro se recorte
 * sobre superficies de color (sidebar azul, panel del login).
 */
export function SgaMark({
  size = 32,
  variant = 'color',
  className,
  title,
}: {
  size?: number;
  variant?: 'color' | 'glass';
  className?: string;
  /** Texto accesible; sin título la marca es decorativa. */
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={cx('shrink-0', className)}
    >
      <rect width="64" height="64" rx="14" fill="#0C111D" />
      <rect
        x=".75"
        y=".75"
        width="62.5"
        height="62.5"
        rx="13.25"
        stroke="#fff"
        strokeOpacity={variant === 'glass' ? 0.28 : 0.08}
        strokeWidth="1.5"
      />
      <path
        d="M32 11 49 17.2v13c0 10.8-7.1 19-17 23-9.9-4-17-12.2-17-23v-13Z"
        fill="#1E5BFF"
      />
      <path d="M32 11v42.2c-9.9-4-17-12.2-17-23v-13Z" fill="#4C86FF" />
      <path
        d="M25 40.5 32 25.5l7 15M28 35h8"
        stroke="#fff"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Marca + logotipo "SGA / Gestión de Accesos". */
export function SgaLogo({
  size = 36,
  variant = 'color',
  tone = 'default',
  subtitle = 'Gestión de Accesos',
  className,
}: {
  size?: number;
  variant?: 'color' | 'glass';
  /** `inverse` para texto blanco sobre superficies oscuras o azules. */
  tone?: 'default' | 'inverse';
  subtitle?: string | false;
  className?: string;
}) {
  const inverse = tone === 'inverse';
  return (
    <span className={cx('inline-flex min-w-0 items-center gap-3', className)}>
      <SgaMark size={size} variant={variant} />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cx(
            'text-headline-semibold font-extrabold tracking-[0.04em]',
            inverse ? 'text-white' : 'text-text-primary',
          )}
        >
          SGA
        </span>
        {subtitle && (
          <span
            className={cx(
              'mt-1 truncate text-caption-2-semibold tracking-[0.12em] uppercase',
              inverse ? 'text-white/65' : 'text-text-tertiary',
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

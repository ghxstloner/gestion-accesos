'use client';

import { useId } from 'react';
import { cx } from '@/utils/cx';

/**
 * Marca SGA (misma geometría que public/brand/sga-mark.svg y app/icon.svg):
 * arco de acceso con cerradura sobre un cuadrado azul con brillo superior.
 *
 * `variant="glass"` dibuja la misma marca en blanco translúcido para superficies
 * azules (sidebar), donde el cuadrado azul se perdería contra el fondo.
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
  const uid = useId().replace(/:/g, '');
  const bg = `sga-bg-${uid}`;
  const gloss = `sga-gloss-${uid}`;
  const mark = `sga-mark-${uid}`;
  const glass = variant === 'glass';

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
      <defs>
        <linearGradient id={bg} x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          {glass ? (
            <>
              <stop offset="0" stopColor="#fff" stopOpacity=".34" />
              <stop offset="1" stopColor="#fff" stopOpacity=".12" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#4C8DFF" />
              <stop offset=".55" stopColor="#1F55E0" />
              <stop offset="1" stopColor="#0A2A99" />
            </>
          )}
        </linearGradient>
        <radialGradient
          id={gloss}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="matrix(0 30 -44 0 32 0)"
        >
          <stop offset="0" stopColor="#fff" stopOpacity={glass ? '.3' : '.42'} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={mark} x1="32" y1="17" x2="32" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#DCE8FF" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${bg})`} />
      <rect width="64" height="64" rx="15" fill={`url(#${gloss})`} />
      <rect
        x=".5"
        y=".5"
        width="63"
        height="63"
        rx="14.5"
        stroke="#fff"
        strokeOpacity={glass ? '.35' : '.18'}
      />
      <path
        d="M20 47.5V30.5a12 12 0 0 1 24 0v17"
        stroke={`url(#${mark})`}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M15.5 47.5h33" stroke={`url(#${mark})`} strokeWidth="5" strokeLinecap="round" />
      <circle cx="32" cy="31.5" r="4.4" fill={`url(#${mark})`} />
      <path d="M30 34.5h4l1.3 7h-6.6z" fill={`url(#${mark})`} />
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
  /** `inverse` para texto blanco sobre superficies azules. */
  tone?: 'default' | 'inverse';
  subtitle?: string | false;
  className?: string;
}) {
  const inverse = tone === 'inverse';
  return (
    <span className={cx('inline-flex min-w-0 items-center gap-2.5', className)}>
      <SgaMark size={size} variant={variant} />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={cx(
            'text-headline-semibold tracking-[-0.02em]',
            inverse ? 'text-white' : 'text-text-primary',
          )}
        >
          SGA
        </span>
        {subtitle && (
          <span
            className={cx(
              'mt-0.5 truncate text-caption-1-medium',
              inverse ? 'text-white/70' : 'text-text-tertiary',
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}

import type { ReactNode } from 'react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { REQUEST_STATUS_META, ENTITY_STATUS_META } from '@/lib/constants';
import type { RequestStatus, EntityStatus } from '@/lib/types';
import { cx } from '@/utils/cx';

/** Request lifecycle → BoardUI chip colour (same mapping idea as the reference `Status`). */
const REQUEST_STATUS_COLOR: Record<RequestStatus, ChipColor> = {
  BORRADOR: 'neutral',
  ENVIADA: 'blue',
  EN_REVISION_DOCUMENTAL: 'yellow',
  DEVUELTA_PARA_CORRECCION: 'orange',
  DOCUMENTOS_APROBADOS: 'blue',
  PENDIENTE_APROBACION: 'yellow',
  APROBADA: 'lime',
  RECHAZADA: 'rose',
  EN_CONFECCION: 'purple',
  LISTA_PARA_ENTREGA: 'cyan',
  ENTREGADA: 'lime',
  CANCELADA: 'neutral',
};

const ENTITY_STATUS_COLOR: Record<EntityStatus, ChipColor> = {
  ACTIVE: 'lime',
  INACTIVE: 'neutral',
  BLOCKED: 'rose',
};

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'brand';

const TONE_COLOR: Record<BadgeTone, ChipColor> = {
  neutral: 'neutral',
  info: 'blue',
  warning: 'yellow',
  success: 'lime',
  danger: 'rose',
  brand: 'purple',
};

export function StatusBadge({ status, className }: { status: RequestStatus; className?: string }) {
  const meta = REQUEST_STATUS_META[status];
  return (
    <Chip
      variant="caption"
      color={REQUEST_STATUS_COLOR[status] ?? TONE_COLOR[meta?.tone ?? 'neutral']}
      data-status={status}
      className={cx('gap-1', className)}
    >
      {meta?.label ?? status}
    </Chip>
  );
}

export function EntityStatusBadge({ status, className }: { status: EntityStatus; className?: string }) {
  const meta = ENTITY_STATUS_META[status];
  return (
    <Chip
      variant="caption"
      color={ENTITY_STATUS_COLOR[status] ?? 'neutral'}
      data-status={status}
      className={cx('gap-1', className)}
    >
      {meta?.label ?? status}
    </Chip>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <Chip variant="caption" color={TONE_COLOR[tone] ?? 'neutral'} className={cx('gap-1', className)}>
      {children}
    </Chip>
  );
}

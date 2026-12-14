'use client';

import type { ComponentType } from 'react';
import { RiCarLine, RiIdCardLine, RiToolsLine, RiUserLine } from '@remixicon/react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { REQUEST_TYPE_META } from '@/lib/constants';
import type { RequestType } from '@/lib/types';
import { cx } from '@/utils/cx';

type IconComponent = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

const icons: Record<string, IconComponent> = {
  'id-card': RiIdCardLine,
  user: RiUserLine,
  car: RiCarLine,
  wrench: RiToolsLine,
};

const TYPE_COLOR: Record<RequestType, ChipColor> = {
  CARNE_PERMANENTE: 'blue',
  PERMISO_PERSONA: 'purple',
  PERMISO_VEHICULO: 'cyan',
  PERMISO_HERRAMIENTA: 'orange',
};

export function RequestTypeBadge({ type, className }: { type: RequestType; className?: string }) {
  const meta = REQUEST_TYPE_META[type];
  const Icon = (meta && icons[meta.icon]) ?? RiUserLine;
  return (
    <Chip
      variant="caption"
      color={TYPE_COLOR[type] ?? 'neutral'}
      title={meta?.label}
      className={cx('gap-1', className)}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {meta?.short ?? type}
    </Chip>
  );
}

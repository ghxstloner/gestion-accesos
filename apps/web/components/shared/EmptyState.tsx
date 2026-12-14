'use client';

import type { ComponentType, ReactNode } from 'react';
import { RiFolderOpenLine } from '@remixicon/react';
import { cx } from '@/utils/cx';

export function EmptyState({
  icon: Icon = RiFolderOpenLine,
  title,
  description,
  action,
  className,
}: {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border-button-default px-6 py-12 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-full bg-background-secondary-default text-foreground-icon-secondary shadow-xs">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-headline-semibold text-text-primary">{title}</p>
        {description && <p className="text-body-regular text-text-tertiary">{description}</p>}
      </div>
      {action}
    </div>
  );
}

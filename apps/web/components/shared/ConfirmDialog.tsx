'use client';

import { cloneElement, isValidElement, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { AlertDialog } from '@/components/base/modal/modal';

type ClickableProps = { onClick?: (event: MouseEvent<HTMLElement>) => void; disabled?: boolean };

/**
 * Confirmation prompt on BoardUI's AlertDialog (Modal preset). `trigger` is any
 * clickable element; it opens the dialog on click, keeping its own onClick.
 */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);

  const opener = isValidElement<ClickableProps>(trigger) ? (
    cloneElement(trigger as ReactElement<ClickableProps>, {
      onClick: (event: MouseEvent<HTMLElement>) => {
        trigger.props.onClick?.(event);
        if (!event.defaultPrevented) setOpen(true);
      },
    })
  ) : (
    <span role="presentation" onClick={() => setOpen(true)}>
      {trigger}
    </span>
  );

  return (
    <>
      {opener}
      <AlertDialog
        isOpen={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        variant={destructive ? 'danger' : 'default'}
        icon={destructive ? undefined : false}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        onConfirm={onConfirm}
      />
    </>
  );
}

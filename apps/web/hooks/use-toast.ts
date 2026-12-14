'use client';

import type { ReactNode } from 'react';
import { toast as boardToast } from '@/components/base/toast/toast';

/**
 * Compatibilidad con la API shadcn `toast({ title, description, variant })`,
 * dibujada con el Toaster de BoardUI (mismo aviso que el administrativo ARA).
 */
type ToastInput = {
  title?: ReactNode;
  description?: ReactNode;
  variant?: 'default' | 'destructive' | 'success';
  duration?: number;
  action?: unknown;
};

function toast({ title, description, variant, duration }: ToastInput) {
  const status = variant === 'destructive' ? 'error' : 'success';
  const id = boardToast(title ?? description ?? '', {
    status,
    description: title ? description : undefined,
    duration,
  });
  return {
    id: String(id),
    dismiss: () => boardToast.dismiss(id),
    update: (next: ToastInput) =>
      boardToast.update(id, {
        title: next.title,
        description: next.description,
        status: next.variant === 'destructive' ? 'error' : 'success',
      }),
  };
}

function useToast() {
  return { toast, dismiss: (id?: string) => id && boardToast.dismiss(id) };
}

export { useToast, toast };

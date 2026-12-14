'use client';

import { Toaster as Sonner } from 'sonner';

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="system"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:rounded-2xl group-[.toaster]:bg-background-primary-default group-[.toaster]:text-text-primary group-[.toaster]:border-border-button-default group-[.toaster]:shadow-dropdown group-[.toaster]:text-body-medium',
          description: 'group-[.toast]:text-body-regular group-[.toast]:text-text-secondary',
          actionButton:
            'group-[.toast]:rounded-lg group-[.toast]:bg-button-primary group-[.toast]:text-text-white',
          cancelButton:
            'group-[.toast]:rounded-lg group-[.toast]:bg-background-tertiary-default group-[.toast]:text-text-secondary',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };

'use client';

import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';

import { cx } from '@/utils/cx';

/** BoardUI checkbox glyph (base/checkbox/checkbox-glyph.tsx) on a Radix root. */
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cx(
      'peer group/checkbox flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm',
      'border border-border-checkbox-default bg-background-primary-default shadow-xs',
      'transition-[background-color,border-color,box-shadow] duration-150 ease',
      'hover:border-border-checkbox-hover',
      'data-[state=checked]:border-0 data-[state=checked]:bg-linear-to-b data-[state=checked]:from-accent-500 data-[state=checked]:to-accent-600 data-[state=checked]:shadow-checkbox-selected',
      'data-[state=indeterminate]:border-0 data-[state=indeterminate]:bg-linear-to-b data-[state=indeterminate]:from-accent-500 data-[state=indeterminate]:to-accent-600 data-[state=indeterminate]:shadow-checkbox-selected',
      'hover:data-[state=checked]:from-accent-400 hover:data-[state=checked]:to-accent-500',
      'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'aria-invalid:border-border-error-default',
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center">
      <svg viewBox="0 0 16 16" fill="none" aria-hidden className="size-4">
        <path
          className="group-data-[state=indeterminate]/checkbox:hidden"
          d="M4 7.7002L6.64645 10.3466C6.84171 10.5419 7.15829 10.5419 7.35355 10.3466L12 5.7002"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="hidden group-data-[state=indeterminate]/checkbox:block"
          d="M4.5 8H8H11.5"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cx } from '@/utils/cx';

/**
 * shadcn-compatible Button API rendered with BoardUI's button recipe
 * (`components/base/buttons/button.tsx`):
 *   default     → primary   (gradient accent, white text, shadow-xs)
 *   destructive → danger
 *   outline     → secondary (white, hairline border, shadow-xs)
 *   secondary   → secondary
 *   ghost       → transparent icon-button feel
 *   link        → accent text link
 * Child icons default to 18px; explicit `h-4 w-4`/`size-*` on the icon win.
 */
const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1 overflow-hidden whitespace-nowrap',
    'font-sans select-none cursor-pointer',
    'button-press-motion',
    'outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-border-focus-ring',
    'disabled:pointer-events-none disabled:cursor-not-allowed aria-disabled:cursor-not-allowed',
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-']):not([class*='h-'])]:size-4.5",
  ].join(' '),
  {
    variants: {
      variant: {
        default: [
          'bg-button-primary text-text-white shadow-xs',
          'disabled:text-button-primary-disabled-foreground disabled:shadow-none',
          'aria-disabled:text-button-primary-disabled-foreground aria-disabled:shadow-none',
        ].join(' '),
        destructive: [
          'bg-button-danger text-text-white shadow-xs',
          'disabled:text-foreground-disabled-danger disabled:shadow-none',
          'aria-disabled:text-foreground-disabled-danger aria-disabled:shadow-none',
        ].join(' '),
        outline: [
          'bg-background-primary-default text-text-primary',
          'border border-border-button-default shadow-xs',
          'hover:bg-background-primary-hover hover:border-border-button-hover',
          'active:bg-background-primary-active active:border-border-button-active',
          'disabled:bg-background-primary-disabled disabled:text-text-tertiary disabled:shadow-none',
        ].join(' '),
        secondary: [
          'bg-background-primary-default text-text-primary',
          'border border-border-button-default shadow-xs',
          'hover:bg-background-primary-hover hover:border-border-button-hover',
          'active:bg-background-primary-active active:border-border-button-active',
          'disabled:bg-background-primary-disabled disabled:text-text-tertiary disabled:shadow-none',
        ].join(' '),
        ghost: [
          'bg-transparent text-text-secondary',
          'hover:bg-background-secondary-hover hover:text-text-primary',
          'active:bg-background-tertiary-default',
          'disabled:text-text-tertiary',
        ].join(' '),
        link: [
          'bg-transparent text-accent-600 underline-offset-3 hover:underline active:text-accent-800',
          'disabled:text-text-tertiary',
        ].join(' '),
      },
      size: {
        default: 'h-9 rounded-2lg px-3 text-body-medium',
        sm: 'h-8 rounded-lg px-2.5 text-body-medium',
        lg: 'h-10 rounded-xl px-4 text-body-medium',
        icon: 'size-9 rounded-2lg p-0 text-body-medium',
      },
    },
    compoundVariants: [
      { variant: 'link', className: 'h-auto rounded-sm px-0 py-0 shadow-none' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cx(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export { Button, buttonVariants };

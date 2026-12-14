import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cx } from '@/utils/cx';

/** BoardUI chip look (components/base/badges/chip.tsx), shadcn variant names. */
const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-caption-1-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring [&_svg]:size-3.5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-status-blue-background text-status-blue-text',
        secondary: 'bg-background-tertiary-default text-text-secondary',
        destructive: 'bg-status-rose-background text-status-rose-text',
        outline: 'border border-border-button-default bg-background-primary-default text-text-primary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cx(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

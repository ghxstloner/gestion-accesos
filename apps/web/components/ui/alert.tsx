import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cx } from '@/utils/cx';

const alertVariants = cva(
  'relative w-full rounded-2xl border p-4 text-body-regular [&>svg~*]:ps-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:start-4 [&>svg]:top-4 [&>svg]:size-4.5',
  {
    variants: {
      variant: {
        default: 'border-border-button-default bg-background-primary-default text-text-primary shadow-xs [&>svg]:text-foreground-icon-secondary',
        destructive:
          'border-border-error-default bg-background-tertiary-error text-text-error-primary [&>svg]:text-text-error-primary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cx(alertVariants({ variant }), className)}
    {...props}
  />
));
Alert.displayName = 'Alert';

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    className={cx('mb-1 text-body-medium', className)}
    {...props}
  />
));
AlertTitle.displayName = 'AlertTitle';

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cx('text-body-regular [&_p]:leading-relaxed', className)}
    {...props}
  />
));
AlertDescription.displayName = 'AlertDescription';

export { Alert, AlertTitle, AlertDescription };

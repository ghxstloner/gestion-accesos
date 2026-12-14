import * as React from 'react';

import { cx } from '@/utils/cx';

/** Multi-line twin of `fieldClassName` (components/ui/input.tsx). */
export const textareaClassName = cx(
  'flex min-h-20 w-full min-w-0 resize-y rounded-2lg border border-border-button-default bg-background-primary-default px-3 py-2',
  'text-body-regular text-text-primary placeholder:text-text-tertiary',
  'ring-2 ring-inset ring-transparent outline-none transition-[background-color,box-shadow] duration-150 ease',
  'hover:ring-border-button-hover focus:ring-border-button-active focus:placeholder:text-text-secondary',
  'disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-text',
  'aria-invalid:bg-background-tertiary-error aria-invalid:ring-border-error-default',
  'read-only:cursor-default',
);

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        data-slot="textarea"
        className={cx(textareaClassName, className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export { Textarea };

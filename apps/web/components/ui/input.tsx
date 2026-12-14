'use client';
import { DateInput } from '@/components/workspace/date-input';
import * as React from 'react';
import { cx } from '@/utils/cx';

/** BoardUI field shell for react-hook-form inputs (uncontrolled `register` keeps working). */
export const fieldClassName = cx(
  'h-9 w-full min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-3 py-2',
  'text-body-regular text-text-primary placeholder:text-text-tertiary',
  'ring-2 ring-inset ring-transparent outline-none transition-[background-color,box-shadow] duration-150 ease',
  'hover:ring-border-button-hover focus:ring-border-button-active focus:placeholder:text-text-secondary',
  'disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-text',
  'aria-invalid:bg-background-tertiary-error aria-invalid:ring-border-error-default',
  'read-only:cursor-default',
);

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  if (type === 'date' || type === 'month')
    return <DateInput type={type} className={className} {...props} />;
  return (
    <input type={type} data-slot="input" className={cx(fieldClassName, className)} {...props} />
  );
}

export { Input };

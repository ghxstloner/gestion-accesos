'use client';

import * as React from 'react';
import * as SwitchPrimitives from '@radix-ui/react-switch';

import { cx } from '@/utils/cx';

/** BoardUI switch (base/switch/switch.tsx, md pill) on a Radix root. */
const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cx(
      'peer group/switch relative inline-flex h-6 w-[42px] shrink-0 cursor-pointer rounded-full',
      'transition-colors duration-200 ease',
      'data-[state=unchecked]:bg-background-tertiary-default',
      'data-[state=checked]:bg-linear-to-b data-[state=checked]:from-accent-500 data-[state=checked]:to-accent-600',
      'data-[state=checked]:shadow-[inset_0_1.5px_0_0_rgb(255_255_255/0.25),inset_0_0_0_0.75px_var(--color-accent-500)]',
      'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2',
      'disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cx(
        'pointer-events-none absolute start-[3px] top-[3px] flex size-[18px] items-center justify-center rounded-full',
        'bg-linear-to-b from-control-indicator-background from-[43.837%] to-control-indicator-background-subtle',
        'shadow-[0_3px_3px_0_rgb(0_0_0/0.03),0_0.75px_0_0_rgb(0_0_0/0.05)]',
        'transition-transform duration-200 ease',
        'data-[state=checked]:translate-x-[18px] rtl:data-[state=checked]:-translate-x-[18px]'
      )}
    >
      <span
        className={cx(
          'size-[7.5px] rounded-full border-[0.375px] border-solid bg-linear-to-t from-[43.837%] shadow-[0_3px_3px_0_rgb(0_0_0/0.03)]',
          'border-border-button-default/50 from-switch-off-chip-start to-switch-off-chip-end',
          'group-data-[state=checked]/switch:border-accent-600 group-data-[state=checked]/switch:from-switch-on-chip-start group-data-[state=checked]/switch:to-switch-on-chip-end'
        )}
      />
    </SwitchPrimitives.Thumb>
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };

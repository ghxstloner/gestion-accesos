'use client';

import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';

import { cx } from '@/utils/cx';

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cx(
      'relative flex w-full touch-none select-none items-center data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-border-button-default">
      <SliderPrimitive.Range className="absolute h-full rounded-full bg-linear-to-b from-accent-500 to-accent-600" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block size-[18px] cursor-pointer rounded-full border border-border-button-default bg-linear-to-b from-control-indicator-background from-[43.837%] to-control-indicator-background-subtle shadow-xs transition-[box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 disabled:pointer-events-none" />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };

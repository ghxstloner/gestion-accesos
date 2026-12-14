"use client"

import * as React from "react"
import {
  RiArrowDownSLine as ChevronDownIcon,
  RiArrowLeftSLine as ChevronLeftIcon,
  RiArrowRightSLine as ChevronRightIcon,
} from "@remixicon/react";
import { DayButton, DayPicker, getDefaultClassNames } from "react-day-picker"

import { cx as cn } from "@/utils/cx"
import { Button, buttonVariants } from "@/components/ui/button"

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "label",
  buttonVariant = "ghost",
  formatters,
  components,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  buttonVariant?: React.ComponentProps<typeof Button>["variant"]
}) {
  const defaultClassNames = getDefaultClassNames()

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar bg-background-primary-default p-3 text-text-primary [--cell-size:2.25rem] [[data-slot=card-content]_&]:bg-transparent",
        String.raw`rtl:**:[.rdp-button\_next>svg]:rotate-180`,
        String.raw`rtl:**:[.rdp-button\_previous>svg]:rotate-180`,
        className
      )}
      captionLayout={captionLayout}
      formatters={{
        formatMonthDropdown: (date) =>
          date.toLocaleString("default", { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: cn(
          "relative flex flex-col gap-4 md:flex-row",
          defaultClassNames.months
        ),
        month: cn("flex w-full flex-col gap-4", defaultClassNames.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
          defaultClassNames.nav
        ),
        button_previous: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) select-none rounded-lg p-0 text-text-secondary shadow-none aria-disabled:opacity-50",
          defaultClassNames.button_previous
        ),
        button_next: cn(
          buttonVariants({ variant: buttonVariant }),
          "size-(--cell-size) select-none rounded-lg p-0 text-text-secondary shadow-none aria-disabled:opacity-50",
          defaultClassNames.button_next
        ),
        month_caption: cn(
          "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
          defaultClassNames.month_caption
        ),
        dropdowns: cn(
          "flex h-(--cell-size) w-full items-center justify-center gap-1.5 text-body-medium",
          defaultClassNames.dropdowns
        ),
        dropdown_root: cn(
          "relative rounded-2lg border border-border-button-default bg-background-primary-default shadow-xs has-focus:ring-2 has-focus:ring-border-focus-ring",
          defaultClassNames.dropdown_root
        ),
        dropdown: cn(
          "absolute inset-0 bg-background-primary-default opacity-0",
          defaultClassNames.dropdown
        ),
        caption_label: cn(
          "select-none text-body-medium text-text-primary",
          captionLayout === "label"
            ? "text-body-medium"
            : "flex h-8 items-center gap-1 rounded-2lg ps-2 pe-1 text-body-medium [&>svg]:size-3.5 [&>svg]:text-text-secondary",
          defaultClassNames.caption_label
        ),
        month_grid: cn("w-full border-collapse", defaultClassNames.month_grid),
        weekdays: cn("flex", defaultClassNames.weekdays),
        weekday: cn(
          "flex-1 select-none text-body-medium text-text-secondary",
          defaultClassNames.weekday
        ),
        week: cn("mt-1 flex w-full", defaultClassNames.week),
        week_number_header: cn(
          "w-(--cell-size) select-none",
          defaultClassNames.week_number_header
        ),
        week_number: cn(
          "select-none text-caption-1-medium text-text-tertiary",
          defaultClassNames.week_number
        ),
        day: cn(
          "group/day relative aspect-square h-full w-full select-none p-0 text-center [&:first-child[data-selected=true]_button]:rounded-s-lg [&:last-child[data-selected=true]_button]:rounded-e-lg",
          defaultClassNames.day
        ),
        range_start: cn(
          "rounded-s-lg bg-date-range-background",
          defaultClassNames.range_start
        ),
        range_middle: cn("rounded-none bg-date-range-background", defaultClassNames.range_middle),
        range_end: cn("rounded-e-lg bg-date-range-background", defaultClassNames.range_end),
        today: cn(
          "rounded-lg data-[selected=true]:rounded-none [&_button]:after:absolute [&_button]:after:bottom-1 [&_button]:after:left-1/2 [&_button]:after:size-1 [&_button]:after:-translate-x-1/2 [&_button]:after:rounded-full [&_button]:after:bg-accent-500",
          defaultClassNames.today
        ),
        outside: cn(
          "text-text-tertiary aria-selected:text-text-tertiary",
          defaultClassNames.outside
        ),
        disabled: cn(
          "text-text-tertiary opacity-50",
          defaultClassNames.disabled
        ),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => {
          return (
            <div
              data-slot="calendar"
              ref={rootRef}
              className={cn(className)}
              {...props}
            />
          )
        },
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return (
              <ChevronLeftIcon className={cn("size-4", className)} {...props} />
            )
          }

          if (orientation === "right") {
            return (
              <ChevronRightIcon
                className={cn("size-4", className)}
                {...props}
              />
            )
          }

          return (
            <ChevronDownIcon className={cn("size-4", className)} {...props} />
          )
        },
        DayButton: CalendarDayButton,
        WeekNumber: ({ children, ...props }) => {
          return (
            <td {...props}>
              <div className="flex size-(--cell-size) items-center justify-center text-center">
                {children}
              </div>
            </td>
          )
        },
        ...components,
      }}
      {...props}
    />
  )
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const defaultClassNames = getDefaultClassNames()

  const ref = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus()
  }, [modifiers.focused])

  return (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      data-day={day.date.toLocaleDateString()}
      data-selected-single={
        modifiers.selected &&
        !modifiers.range_start &&
        !modifiers.range_end &&
        !modifiers.range_middle
      }
      data-range-start={modifiers.range_start}
      data-range-end={modifiers.range_end}
      data-range-middle={modifiers.range_middle}
      className={cn(
        "relative flex aspect-square h-auto w-full min-w-(--cell-size) flex-col gap-1 rounded-lg p-0 text-body-medium text-text-primary shadow-none hover:bg-background-secondary-hover data-[selected-single=true]:bg-date-range-edge-background data-[range-start=true]:bg-date-range-edge-background data-[range-end=true]:bg-date-range-edge-background data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-transparent data-[range-middle=true]:hover:bg-date-range-edge-background/50 group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:ring-2 group-data-[focused=true]/day:ring-inset group-data-[focused=true]/day:ring-border-focus-ring [&>span]:text-caption-1-medium [&>span]:opacity-70",
        defaultClassNames.day,
        className
      )}
      {...props}
    />
  )
}

export { Calendar, CalendarDayButton }

"use client";

import { createContext, useEffect, useState, useContext } from "react";
import {
  Button as RACButton,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarStateContext,
  RangeCalendarStateContext,
  useLocale,
} from "react-aria-components";
import type { CalendarCellRenderProps } from "react-aria-components";
import { CalendarDate, endOfMonth, endOfWeek, getLocalTimeZone, isSameDay, startOfMonth, startOfWeek, today, toCalendarDate } from "@internationalized/date";
import { Select, SelectItem } from "@/components/base/select/select";
import { cx } from "@/utils/cx";

/**
 * Shared building blocks for the base/date-picker family — `DateRangePicker`
 * (dual-month, node 3871:5738) and `DatePicker` (single-month, node
 * 3879:6708) are the same visual system (month panel, day cell, editable
 * date chip) around two different react-aria-components roots
 * (`RangeCalendar` vs `Calendar`). Keeping the pieces here means a Figma
 * fidelity fix only has to happen once.
 */

/** Exact paths from Figma's month-nav chevrons (node 3869:5461 / 3869:5528) — a
 *  16×16 glyph, 2px round-capped stroke, mirrored around x=8. */
export function ChevronLeft16({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={cx("rtl:rotate-180", className)} aria-hidden>
      <path
        d="M9 4L5.70711 7.29289C5.31658 7.68342 5.31658 8.31658 5.70711 8.70711L9 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChevronRight16({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={cx("rtl:rotate-180", className)} aria-hidden>
      <path
        d="M7 4L10.2929 7.29289C10.6834 7.68342 10.6834 8.31658 10.2929 8.70711L7 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function formatTriggerDate(date: CalendarDate, locale?: string) {
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" }).format(
    date.toDate(getLocalTimeZone()),
  );
}

export function formatChipDate(date: CalendarDate) {
  return `${String(date.day).padStart(2, "0")}/${String(date.month).padStart(2, "0")}/${date.year}`;
}

/** Parses the chip's own "DD/MM/YYYY" format back into a CalendarDate, or
 *  null if the text isn't a valid date (out-of-range day/month is rejected
 *  up front; CalendarDate itself constrains impossible day-in-month combos
 *  like Feb 30). */
export function parseChipDate(text: string): CalendarDate | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new CalendarDate(year, month, day);
}

export function DayCell(props: CalendarCellRenderProps & { isRange: boolean; showToday?: boolean }) {
  const { locale } = useLocale();
  const { date, formattedDate, isSelected, isSelectionStart, isSelectionEnd, isHovered, isFocusVisible, isDisabled, isUnavailable, isToday, isOutsideMonth, isRange, showToday = false } = props;

  if (isOutsideMonth) {
    return <div className="size-8" />;
  }

  const isWeekStart = isSameDay(date, startOfWeek(date, locale));
  const isWeekEnd = isSameDay(date, endOfWeek(date, locale));

  // A plain (non-range) Calendar never sets isSelectionStart/isSelectionEnd —
  // those are range-only concepts, so they stay false even for the one
  // selected day. Without isRange, that day would fall through to the
  // "middle of a range" backdrop path instead of rendering as its own pill.
  const isSingleDay = isRange ? isSelectionStart && isSelectionEnd : isSelected;
  const isEdge = isRange ? isSelectionStart || isSelectionEnd : isSelected;

  // Cells sit 12px apart (Figma's row/column gap). A selected range should
  // still read as one continuous band, so the background bridges that gap by
  // extending half of it (6px) toward each selected neighbor — never past
  // the first/last column of a row, where there's no neighbor to bridge to.
  // Only meaningful for a RangeCalendar; a plain Calendar never bridges.
  const extendStart = isRange && isSelected && !isSelectionStart && !isWeekStart;
  const extendEnd = isRange && isSelected && !isSelectionEnd && !isWeekEnd;

  // The blue backgrounds fade in/out on opacity instead of popping instantly.
  // Both layers always render (geometry computed regardless of selection) so
  // toggling opacity is a plain CSS transition, not a mount/unmount — that
  // keeps ~70 cells worth of range changes cheap and reliably animated.
  // border-radius rides the same transition as opacity: the rounding classes
  // still flip instantly on deselect (the shape a cell "should" have has no
  // in-between state), but transitioning the property means it eases toward
  // square in sync with the fade instead of snapping to square immediately
  // while the color is still visible.
  return (
    <div className="relative size-8">
      <span
        aria-hidden
        className={cx(
          "absolute inset-y-0 bg-date-range-background transition-[opacity,border-radius] duration-100 ease-out",
          isSelectionStart ? "start-1/2" : extendStart ? "-start-1.5" : "start-0",
          isSelectionEnd ? "end-1/2" : extendEnd ? "-end-1.5" : "end-0",
          !isSelectionStart && isWeekStart && "rounded-s-lg",
          !isSelectionEnd && isWeekEnd && "rounded-e-lg",
          isSelected && !isSingleDay ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        className={cx(
          "relative flex size-8 items-center justify-center rounded-lg outline-none",
          !isSelected && isHovered && "bg-background-secondary-hover",
          "transition-colors duration-100 ease-out",
          isFocusVisible && "ring-2 ring-inset ring-border-focus-ring",
        )}
      >
        <span
          aria-hidden
          className={cx(
            "absolute inset-0 bg-date-range-edge-background transition-[opacity,border-radius] duration-100 ease-out",
            isSingleDay && "rounded-lg",
            isSelectionStart && !isSingleDay && "rounded-s-lg",
            isSelectionEnd && !isSingleDay && "rounded-e-lg",
            isEdge ? "opacity-100" : "opacity-0",
          )}
        />
        <span
          className={cx(
            "relative text-body-medium text-text-primary",
            (isDisabled || isUnavailable) && "text-text-tertiary",
            // Unavailable days (isDateUnavailable) can be focused but not
            // picked, so they read as struck out rather than just faded.
            isUnavailable && "line-through",
          )}
        >
          {formattedDate}
        </span>
        {/* Opt-in (the standalone Calendar): a dot under today's date. */}
        {showToday && isToday ? (
          <span
            aria-hidden
            className={cx("absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full", isEdge ? "bg-text-primary" : "bg-accent-500")}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Lets a picker swap the year dropdown for its own year grid. */
export const CalendarYearViewContext = createContext<{ showYears?: () => void }>({});

function MonthYearSelect() {
  const { showYears } = useContext(CalendarYearViewContext);
  const state = useContext(CalendarStateContext)!;
  const { locale } = useLocale();
  const date = state.visibleRange.start;
  const min = state.minValue;
  const max = state.maxValue;
  const currentYear = today(getLocalTimeZone()).year;
  const firstYear = min?.year ?? Math.min(1900, date.year);
  const lastYear = max?.year ?? Math.max(currentYear + 100, date.year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const months = Array.from({ length: date.calendar.getMonthsInYear(date) }, (_, i) => i + 1);
  const navigate = (next: typeof date) => {
    if (min && next.compare(min) < 0) next = toCalendarDate(min);
    if (max && next.compare(max) > 0) next = toCalendarDate(max);
    state.setFocusedDate(next);
  };

  return (
    <div className="flex min-w-0 items-center justify-center gap-2 px-2">
      <Select aria-label="Mes" size="sm" selectedKey={date.month} isDisabled={state.isDisabled} isNonModal={false}
        popoverClassName="calendar-navigation-menu w-40 min-w-0"
        onSelectionChange={(key) => key != null && navigate(date.set({ month: Number(key) }))}>
        {months.map((month) => {
          const candidate = date.set({ month });
          const label = new Intl.DateTimeFormat(locale, { month: "long" }).format(candidate.toDate(getLocalTimeZone()));
          return <SelectItem key={month} id={month} textValue={label}
            isDisabled={Boolean((min && endOfMonth(candidate).compare(min) < 0) || (max && startOfMonth(candidate).compare(max) > 0))}>
            {label}
          </SelectItem>;
        })}
      </Select>
      {showYears ? (
        <button
          type="button"
          aria-label={`Año ${date.year}, elegir otro año`}
          onClick={showYears}
          disabled={state.isDisabled}
          className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-body-medium text-text-primary outline-none ring-1 ring-border-button-default transition-colors hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          {date.year}
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <Select aria-label="Año" size="sm" selectedKey={date.year} isDisabled={state.isDisabled} isNonModal={false}
          popoverClassName="calendar-navigation-menu w-28 min-w-0"
          onSelectionChange={(key) => key != null && navigate(date.set({ year: Number(key) }))}>
          {years.map((year) => <SelectItem key={year} id={year}>{String(year)}</SelectItem>)}
        </Select>
      )}
    </div>
  );
}

export function MonthPanel({
  offset,
  showPrev,
  showNext,
  bare = false,
  hideHeader = false,
  showToday = false,
}: {
  offset: number;
  showPrev?: boolean;
  showNext?: boolean;
  /** Skip the panel's own card chrome (width, bg, padding, shadow) so it can
   *  be embedded directly inside a caller-styled container instead — used by
   *  the calendar template's inline month switcher, which supplies its own
   *  card (matching a different surface's border/shadow). */
  bare?: boolean;
  /** Skip the title + prev/next row entirely — used when a caller already
   *  renders its own single month title/nav (the calendar template's month
   *  switcher pill) and only needs the day grid underneath it. */
  hideHeader?: boolean;
  /** Mark today with a dot under its date (the standalone Calendar does). */
  showToday?: boolean;
}) {
  const { locale } = useLocale();
  // Works inside either a RangeCalendar (DateRangePicker) or a plain Calendar
  // (DatePicker) — exactly one of these contexts is non-null depending on
  // which root rendered it, and both expose the same `visibleRange` shape.
  const rangeState = useContext(RangeCalendarStateContext);
  const singleState = useContext(CalendarStateContext);
  const state = rangeState ?? singleState;
  const isRange = rangeState != null;
  const panelDate = state ? state.visibleRange.start.add({ months: offset }) : null;
  const title = panelDate
    ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(panelDate.toDate(getLocalTimeZone()))
    : "";
  // Two-letter weekdays ("Su", "Mo") only work in Latin scripts: cut down,
  // every Arabic name keeps just its article. Other scripts take the
  // locale's narrow names instead.
  const latinWeekdays = /^\p{Script=Latin}/u.test(
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 7)),
  );

  return (
    <div className={bare ? "w-[296px] shrink-0" : "w-[326px] shrink-0 rounded-2xl bg-background-primary-default p-[15px] shadow-xs"}>
      <div className="flex flex-col gap-5">
        {!hideHeader && (
          <div className="flex items-center justify-between">
            {showPrev ? (
              <RACButton
                slot="previous"
                className="flex size-4 cursor-pointer items-center justify-center rounded-[3px] text-text-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover"
              >
                <ChevronLeft16 />
              </RACButton>
            ) : (
              <span className="size-4" aria-hidden />
            )}
            {singleState && !isRange ? <MonthYearSelect /> : (
              <span className="flex-1 text-center text-body-medium text-text-primary">{title}</span>
            )}
            {showNext ? (
              <RACButton
                slot="next"
                className="flex size-4 cursor-pointer items-center justify-center rounded-[3px] text-text-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover"
              >
                <ChevronRight16 />
              </RACButton>
            ) : (
              <span className="size-4" aria-hidden />
            )}
          </div>
        )}
        <CalendarGrid
          offset={{ months: offset }}
          weekdayStyle={latinWeekdays ? "short" : "narrow"}
          className="-m-3 self-start border-separate outline-none"
          style={{ borderSpacing: "12px 12px" }}
        >
          <CalendarGridHeader>
            {(day) => (
              <CalendarHeaderCell className="size-6 pb-0 text-center text-body-medium text-text-secondary">
                {latinWeekdays ? day.slice(0, 2) : day}
              </CalendarHeaderCell>
            )}
          </CalendarGridHeader>
          <CalendarGridBody>
            {(date) => (
              <CalendarCell date={date} className="p-0 outline-none">
                {(cellProps) => <DayCell {...cellProps} isRange={isRange} showToday={showToday} />}
              </CalendarCell>
            )}
          </CalendarGridBody>
        </CalendarGrid>
      </div>
    </div>
  );
}

/** One editable "DD/MM/YYYY" chip. Keeps its own draft text while typing so
 *  the field doesn't reformat on every keystroke; commits on blur/Enter,
 *  reverting to the last valid value if the text doesn't parse. */
export function DateChipInput({
  date,
  label,
  onCommit,
}: {
  date: CalendarDate;
  label: string;
  onCommit: (date: CalendarDate) => void;
}) {
  const formatted = formatChipDate(date);
  const [text, setText] = useState(formatted);

  useEffect(() => {
    setText(formatted);
  }, [formatted]);

  const commit = () => {
    const parsed = parseChipDate(text);
    if (parsed) {
      onCommit(parsed);
    } else {
      setText(formatted);
    }
  };

  return (
    <input
      type="text"
      dir="ltr"
      inputMode="numeric"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") setText(formatted);
      }}
      aria-label={label}
      className="w-[104px] rounded-2lg border border-border-button-default bg-background-primary-default px-2 py-2 text-body-medium text-text-primary shadow-xs outline-none transition-colors duration-100 ease-out focus-visible:border-border-button-active"
    />
  );
}

/** Shared trigger-button chrome for both pickers (Figma's "Primary" button —
 *  calendar icon + formatted-value text, white surface, radius/2lg). */
export const triggerButtonClassName = cx(
  "inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-2lg border border-border-button-default bg-background-primary-default p-2 shadow-xs outline-none",
  "transition-[background-color,border-color,box-shadow] duration-150 ease",
  "hover:bg-background-primary-hover hover:border-border-button-hover",
  "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-border-focus-ring",
  "disabled:cursor-not-allowed disabled:bg-background-primary-disabled disabled:text-text-tertiary disabled:shadow-none",
);

/** Shared popover chrome (Figma's rounded/3xl, background/secondary/default
 *  "Calendar component" surface) for both pickers. */
export const popoverClassName = cx(
  // Above the modal layer (z-100), like the menu surfaces.
  "z-110 origin-top rounded-3xl bg-background-secondary-default shadow-dropdown",
  "transition duration-150 ease-out",
  "data-[entering]:opacity-0 data-[entering]:scale-95 data-[entering]:blur-[2px]",
  "data-[exiting]:opacity-0 data-[exiting]:scale-95 data-[exiting]:blur-[2px]",
);

/** Grid of years (4 per row) for a plain Calendar; scrolls the shown year into
 *  view and jumps the calendar to the picked year, keeping month and day. */
export function YearGrid({ onPicked }: { onPicked: () => void }) {
  const state = useContext(CalendarStateContext)!;
  const date = state.visibleRange.start;
  const focused = state.focusedDate;
  const currentYear = today(getLocalTimeZone()).year;
  const firstYear = state.minValue?.year ?? currentYear - 100;
  const lastYear = state.maxValue?.year ?? currentYear + 20;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);
  const selectedValue = state.value;
  const selectedYear = selectedValue && !Array.isArray(selectedValue) ? (selectedValue as CalendarDate).year : undefined;

  return (
    <div className="w-[326px] shrink-0 rounded-2xl bg-background-primary-default p-[15px] shadow-xs">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-body-semibold text-text-primary">Seleccione el año</span>
        <button
          type="button"
          onClick={onPicked}
          className="cursor-pointer rounded-lg px-2 py-1 text-body-2-medium text-text-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          Volver
        </button>
      </div>
      <div
        className="grid max-h-[244px] grid-cols-4 gap-1.5 overflow-y-auto pe-1"
        ref={(node) => {
          node
            ?.querySelector<HTMLElement>(`[data-year="${date.year}"]`)
            ?.scrollIntoView({ block: "center" });
        }}
      >
        {years.map((year) => {
          const isShown = year === date.year;
          const isSelected = year === selectedYear;
          return (
            <button
              type="button"
              key={year}
              data-year={year}
              onClick={() => {
                let next = focused.set({ year });
                if (state.minValue && next.compare(state.minValue) < 0) next = toCalendarDate(state.minValue);
                if (state.maxValue && next.compare(state.maxValue) > 0) next = toCalendarDate(state.maxValue);
                state.setFocusedDate(next);
                onPicked();
              }}
              className={cx(
                "h-9 cursor-pointer rounded-lg text-body-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                isSelected
                  ? "bg-accent-500 font-semibold text-white"
                  : isShown
                    ? "bg-background-secondary-hover text-text-primary ring-1 ring-accent-400"
                    : "text-text-primary hover:bg-background-secondary-hover",
                year === currentYear && !isSelected && "font-semibold text-accent-600 dark:text-accent-400",
              )}
            >
              {year}
            </button>
          );
        })}
      </div>
    </div>
  );
}

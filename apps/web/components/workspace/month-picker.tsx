'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { Dialog, Popover } from 'react-aria-components';
import { Button } from '@/components/base/buttons/button';
import {
  ChevronLeft16,
  ChevronRight16,
  popoverClassName,
} from '@/components/base/date-picker/shared';
import { cx } from '@/utils/cx';
import { useDismissOnOutsidePress } from '@/utils/use-dismiss-on-outside-press';

/** A calendar month as `YYYY-MM`, matching `<input type="month">` values. */
export type MonthValue = string;

const SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function parts(value?: string | null): { year: number; month: number } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? '');
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}
const key = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

export function formatMonth(value: MonthValue) {
  const p = parts(value);
  return p ? `${LONG[p.month - 1]} ${p.year}` : '';
}

export interface MonthPickerProps {
  /** Element the popover anchors to (the field's calendar button). */
  triggerRef: RefObject<HTMLElement | null>;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  value: MonthValue | null;
  onChange: (value: MonthValue) => void;
  /** Inclusive bounds as `YYYY-MM`. */
  minValue?: MonthValue;
  maxValue?: MonthValue;
  'aria-label'?: string;
}

/**
 * Month/year companion to BoardUI's DatePicker: same popover surface, inner
 * month-panel card, chevrons and Cancelar/Aplicar footer, with a 3×4 grid of
 * months under a year header. Arrow keys move between months (crossing years
 * at the edges), PageUp/PageDown change year, Enter picks.
 */
export function MonthPicker({
  triggerRef,
  isOpen,
  onOpenChange,
  value,
  onChange,
  minValue,
  maxValue,
  'aria-label': ariaLabel = 'Seleccionar período',
}: MonthPickerProps) {
  const popoverRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const now = new Date();
  const current = key(now.getFullYear(), now.getMonth() + 1);
  const [pending, setPending] = useState<MonthValue | null>(value);
  const [year, setYear] = useState(now.getFullYear());
  const [focused, setFocused] = useState(now.getMonth() + 1);

  useEffect(() => {
    if (!isOpen) return;
    const start = parts(value) ?? parts(current)!;
    setPending(value);
    setYear(start.year);
    setFocused(start.month);
    // Land keyboard users on the selected (or current) month once the
    // popover has mounted and React Aria has focused the dialog.
    const id = window.setTimeout(
      () =>
        gridRef.current?.querySelector<HTMLButtonElement>(`[data-month="${start.month}"]`)?.focus(),
      50,
    );
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resync on the open transition only, like DatePicker
  }, [isOpen]);

  useDismissOnOutsidePress(isOpen, () => onOpenChange(false), [triggerRef, popoverRef]);

  const disabled = (y: number, m: number) => {
    const k = key(y, m);
    return (
      (!!minValue && parts(minValue) !== null && k < minValue) ||
      (!!maxValue && parts(maxValue) !== null && k > maxValue)
    );
  };
  const minYear = parts(minValue)?.year;
  const maxYear = parts(maxValue)?.year;

  const move = (y: number, m: number) => {
    const total = y * 12 + (m - 1);
    const next = { year: Math.floor(total / 12), month: (total % 12) + 1 };
    if (
      (minYear !== undefined && next.year < minYear) ||
      (maxYear !== undefined && next.year > maxYear)
    )
      return;
    setYear(next.year);
    setFocused(next.month);
    requestAnimationFrame(() =>
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-month="${next.month}"]`)?.focus(),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const steps: Record<string, number> = {
      ArrowLeft: rtl ? 1 : -1,
      ArrowRight: rtl ? -1 : 1,
      ArrowUp: -3,
      ArrowDown: 3,
      PageUp: -12,
      PageDown: 12,
    };
    if (event.key === 'Home')
      return (event.preventDefault(), move(year, focused - ((focused - 1) % 3)));
    if (event.key === 'End')
      return (event.preventDefault(), move(year, focused + (2 - ((focused - 1) % 3))));
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    move(year, focused + step);
  };

  const navButton =
    'flex size-4 cursor-pointer items-center justify-center rounded-[3px] text-text-secondary outline-none transition-colors duration-150 ease hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <Popover
      ref={popoverRef}
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      offset={4}
      placement="bottom end"
      isNonModal
      className={popoverClassName}
    >
      <Dialog aria-label={ariaLabel} className="outline-none">
        <div className="flex flex-col pt-2 pe-2 pb-3 ps-2">
          <div className="w-[326px] shrink-0 rounded-2xl bg-background-primary-default p-[15px] shadow-xs">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Año anterior"
                  className={navButton}
                  disabled={minYear !== undefined && year <= minYear}
                  onClick={() => setYear(year - 1)}
                >
                  <ChevronLeft16 />
                </button>
                <span
                  className="flex-1 text-center text-body-medium text-text-primary tabular-nums"
                  aria-live="polite"
                >
                  {year}
                </span>
                <button
                  type="button"
                  aria-label="Año siguiente"
                  className={navButton}
                  disabled={maxYear !== undefined && year >= maxYear}
                  onClick={() => setYear(year + 1)}
                >
                  <ChevronRight16 />
                </button>
              </div>
              <div
                ref={gridRef}
                role="group"
                aria-label={`Meses de ${year}`}
                className="grid grid-cols-3 gap-2"
                onKeyDown={onKeyDown}
              >
                {SHORT.map((label, index) => {
                  const month = index + 1;
                  const k = key(year, month);
                  const selected = pending === k;
                  const isCurrent = current === k;
                  const off = disabled(year, month);
                  return (
                    <button
                      key={k}
                      type="button"
                      data-month={month}
                      tabIndex={month === focused ? 0 : -1}
                      aria-pressed={selected}
                      aria-label={`${LONG[index]} ${year}${isCurrent ? ', mes actual' : ''}`}
                      disabled={off}
                      onFocus={() => setFocused(month)}
                      onClick={() => setPending(k)}
                      onDoubleClick={() => {
                        onChange(k);
                        onOpenChange(false);
                      }}
                      className={cx(
                        'relative flex h-10 cursor-pointer items-center justify-center rounded-lg text-body-medium text-text-primary outline-none',
                        'transition-colors duration-100 ease-out focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring',
                        selected
                          ? 'bg-date-range-edge-background'
                          : 'hover:bg-background-secondary-hover',
                        off && 'cursor-not-allowed text-text-tertiary hover:bg-transparent',
                      )}
                    >
                      {label}
                      {isCurrent && (
                        <span
                          aria-hidden
                          className={cx(
                            'absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full',
                            selected ? 'bg-text-primary' : 'bg-accent-500',
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 pt-3 pe-4 ps-4">
            <span className="min-w-0 truncate text-body-medium text-text-secondary first-letter:uppercase">
              {pending ? formatMonth(pending) : ''}
            </span>
            <div className="flex items-center gap-2.5">
              <Button variant="secondary" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                disabled={!pending}
                onClick={() => {
                  if (!pending) return;
                  onChange(pending);
                  onOpenChange(false);
                }}
              >
                Aplicar
              </Button>
            </div>
          </div>
        </div>
      </Dialog>
    </Popover>
  );
}

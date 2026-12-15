'use client';
import { useRef, useState, type ComponentProps } from 'react';
import { parseDate, type CalendarDate } from '@internationalized/date';
import { RiCalendarLine } from '@remixicon/react';
import { DatePicker } from '@/components/base/date-picker/date-picker';
import { TemplateCopyProvider } from '@/components/foundations/template-copy/template-copy';
import { translateCalendar } from '@/components/shared/DatePicker';
import { fieldClassName } from '@/components/ui/input';
import { MonthPicker } from '@/components/workspace/month-picker';
import { cx } from '@/utils/cx';

function parse(value: string): CalendarDate | null {
  try {
    return parseDate(value);
  } catch {
    return null;
  }
}

/**
 * Replaces the browser date picker with BoardUI's calendar popover. The text
 * input stays registered with react-hook-form; calendar picks dispatch real
 * input events so validation and dirty state keep working.
 */
export function DateInput({ ref, type, className, ...props }: ComponentProps<'input'>) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<CalendarDate | null>(null);
  const monthOnly = type === 'month';
  const [month, setMonth] = useState<string | null>(null);
  const read = () => parse(monthOnly ? `${input.current?.value}-01` : (input.current?.value ?? ''));
  const write = (value: string) => {
    const node = input.current;
    if (!node) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(node, value);
    node.setCustomValidity('');
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.focus();
  };
  return (
    <div className={cx('relative w-full', className)}>
      <input
        {...props}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={props.placeholder ?? (monthOnly ? 'AAAA-MM' : 'AAAA-MM-DD')}
        pattern={
          monthOnly
            ? '[0-9]{4}-(0[1-9]|1[0-2])'
            : '[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])'
        }
        className={cx(fieldClassName, 'pe-11 tabular-nums')}
        ref={(node) => {
          input.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        onChange={(event) => {
          const raw = event.target.value;
          const parsed = parse(monthOnly ? `${raw}-01` : raw);
          event.target.setCustomValidity(raw && !parsed ? 'Introduce una fecha válida.' : '');
          props.onChange?.(event);
        }}
      />
      <button
        ref={trigger}
        type="button"
        disabled={props.disabled || props.readOnly}
        aria-label={monthOnly ? 'Elegir período' : 'Abrir calendario'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (monthOnly) setMonth(read() ? (input.current?.value ?? null) : null);
          else setDate(read());
          setOpen(!open);
        }}
        className="absolute end-1 top-1 grid size-7 cursor-pointer place-items-center rounded-md text-foreground-icon-secondary outline-none transition-colors hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RiCalendarLine className="size-4.5" aria-hidden />
      </button>
      {monthOnly ? (
        <MonthPicker
          triggerRef={trigger}
          isOpen={open}
          onOpenChange={setOpen}
          value={month}
          minValue={props.min ? String(props.min).slice(0, 7) : undefined}
          maxValue={props.max ? String(props.max).slice(0, 7) : undefined}
          aria-label="Seleccionar período"
          onChange={(next) => {
            setMonth(next);
            write(next);
          }}
        />
      ) : (
        <TemplateCopyProvider translate={translateCalendar}>
        <DatePicker
          triggerRef={trigger}
          isOpen={open}
          onOpenChange={setOpen}
          value={date}
          minValue={props.min ? (parse(String(props.min)) ?? undefined) : undefined}
          maxValue={props.max ? (parse(String(props.max)) ?? undefined) : undefined}
          aria-label="Seleccionar fecha"
          onChange={(next) => {
            setDate(next);
            write(next ? next.toString() : '');
          }}
        />
        </TemplateCopyProvider>
      )}
    </div>
  );
}

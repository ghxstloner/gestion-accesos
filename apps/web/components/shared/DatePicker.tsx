"use client"

import { useRef, useState } from "react"
import { I18nProvider } from "react-aria-components"
import { CalendarDate, parseDate } from "@internationalized/date"
import { RiArrowDownSLine, RiCalendarLine, RiTimeLine } from "@remixicon/react"
import { format, isValid, parseISO } from "date-fns"
import { es } from "date-fns/locale"

import { DatePicker as BoardDatePicker } from "@/components/base/date-picker/date-picker"
import { Select, SelectItem } from "@/components/base/select/select"
import { TemplateCopyProvider } from "@/components/foundations/template-copy/template-copy"
import { cx } from "@/utils/cx"

const CURRENT_YEAR = new Date().getFullYear()

/** Spanish copy for BoardUI's calendar popover (its source strings are English). */
const CALENDAR_COPY: Record<string, string> = {
  Cancel: "Cancelar",
  Apply: "Aplicar",
  Date: "Fecha",
  "Select date": "Seleccionar fecha",
  Today: "Hoy",
  Clear: "Borrar",
}
export const translateCalendar = (text: string) => CALENDAR_COPY[text] ?? text

/** Field-shaped trigger matching BoardUI inputs. */
const triggerClassName = cx(
  "flex h-9 w-full cursor-pointer items-center gap-2 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-start text-body-regular outline-none",
  "ring-2 ring-transparent ring-inset transition-[background-color,box-shadow] duration-150 ease",
  "hover:ring-border-button-hover focus-visible:ring-border-button-active aria-expanded:ring-border-button-active",
  "disabled:cursor-not-allowed disabled:bg-input-disabled-background disabled:text-input-disabled-foreground disabled:ring-transparent",
)

function toCalendarDate(value?: string): CalendarDate | null {
  if (!value) return null
  try {
    return parseDate(value.slice(0, 10))
  } catch {
    return null
  }
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Seleccionar fecha",
  disabled,
  className,
  minYear = 1920,
  maxYear = CURRENT_YEAR + 10,
  // Kept for API compatibility: BoardUI's calendar opens on the selected day or today.
  defaultMonth: _defaultMonth, // eslint-disable-line @typescript-eslint/no-unused-vars
  initialView = "day",
}: {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  minYear?: number
  maxYear?: number
  defaultMonth?: Date
  /** "year" abre directamente la cuadrícula de años (fechas antiguas). */
  initialView?: "day" | "year"
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  const parsed = value ? parseISO(value.slice(0, 10)) : undefined
  const date = parsed && isValid(parsed) ? parsed : undefined

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cx(triggerClassName, className)}
      >
        <RiCalendarLine className="size-4.5 shrink-0 text-foreground-icon-secondary" aria-hidden />
        <span className={cx("min-w-0 flex-1 truncate", date ? "text-text-primary" : "text-text-placeholder")}>
          {date ? format(date, "d 'de' MMMM, yyyy", { locale: es }) : placeholder}
        </span>
        <RiArrowDownSLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-hidden />
      </button>
      <I18nProvider locale="es-PA">
        <TemplateCopyProvider translate={translateCalendar}>
          <BoardDatePicker
            triggerRef={trigger}
            isOpen={open}
            onOpenChange={setOpen}
            value={toCalendarDate(value)}
            minValue={new CalendarDate(minYear, 1, 1)}
            maxValue={new CalendarDate(maxYear, 12, 31)}
            aria-label={placeholder}
            initialView={initialView}
            onChange={(next) => onChange(next ? next.toString() : "")}
          />
        </TemplateCopyProvider>
      </I18nProvider>
    </>
  )
}

const TIMES = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2)
  const minute = index % 2 ? "30" : "00"
  const value = `${String(hour).padStart(2, "0")}:${minute}`
  const label = new Intl.DateTimeFormat("es-PA", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(2020, 0, 1, hour, Number(minute)))
  return { value, label }
})

export function TimePicker({
  value,
  onChange,
  placeholder = "Seleccionar hora",
  className,
}: {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <Select
      aria-label={placeholder}
      placeholder={placeholder}
      selectedKey={value || null}
      onSelectionChange={(key) => key != null && onChange(String(key))}
      className={cx("w-full", className)}
      triggerClassName="w-full"
      popoverClassName="max-h-72"
      renderValue={({ selectedText, isPlaceholder }) => (
        <span className="flex min-w-0 items-center gap-2">
          <RiTimeLine className="size-4.5 shrink-0 text-foreground-icon-secondary" aria-hidden />
          <span className={cx("truncate", isPlaceholder ? "text-text-placeholder" : "text-text-primary")}>
            {isPlaceholder ? placeholder : selectedText}
          </span>
        </span>
      )}
    >
      {TIMES.map((time) => (
        <SelectItem key={time.value} id={time.value} textValue={time.label}>
          {time.label}
        </SelectItem>
      ))}
    </Select>
  )
}

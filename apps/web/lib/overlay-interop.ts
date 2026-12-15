/**
 * Radix dialogs (components/ui/dialog, sheet) are modal: they disable pointer
 * events on <body> and treat any interaction outside their content as a
 * request to close. React Aria popovers (date picker, its month/year menus,
 * selects, combo boxes) are portaled to <body>, so without this they inherit
 * `pointer-events: none` — clicks land on <html>, the popover sees an outside
 * press and closes without picking a value — and, once clickable, a click in
 * them would close the dialog behind. globals.css re-enables pointer events
 * on those popovers; these handlers keep the dialog open while they are used.
 */
const ARIA_OVERLAY_SELECTOR = '[data-rac][data-placement], [data-react-aria-top-layer], .calendar-navigation-menu';

export function isInsideAriaOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(ARIA_OVERLAY_SELECTOR) !== null;
}

type OutsideEvent = { target: EventTarget | null; preventDefault(): void };

/** Wraps a Radix `on*Outside` handler so it ignores React Aria popovers. */
export function ignoreAriaOverlays<E extends OutsideEvent>(handler?: (event: E) => void) {
  return (event: E) => {
    if (isInsideAriaOverlay(event.target)) {
      event.preventDefault();
      return;
    }
    handler?.(event);
  };
}

'use client';
import {
  Children,
  isValidElement,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Select as BoardSelect, SelectItem } from '@/components/base/select/select';
import { cx } from '@/utils/cx';

/**
 * Form fields share Input's grey tertiary shell (see `fieldClassName`) so a
 * select sits flush with the text inputs around it; toolbar filters keep
 * BoardUI's white secondary-button trigger.
 */
const fieldTriggerClassName = cx(
  'h-9 border border-border-button-default bg-background-primary-default px-3 py-2 shadow-none text-body-regular',
  'ring-2 ring-inset ring-transparent ring-offset-0 transition-[background-color,box-shadow] duration-150 ease',
  'hover:border-border-button-hover hover:bg-background-primary-default hover:ring-border-button-hover',
  'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-offset-0 focus-visible:ring-border-button-active',
  'group-data-[open]:ring-border-button-active',
  'disabled:bg-input-disabled-background disabled:text-input-disabled-text',
  'group-data-[invalid]:bg-background-tertiary-error group-data-[invalid]:ring-border-error-default',
);

type Option = { value: string; label: string; disabled?: boolean };
function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child) ? text(child.props.children) : String(child),
    )
    .join('');
}
function optionsFrom(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>(child)
    )
      return [];
    if (child.type !== 'option') return optionsFrom(child.props.children);
    return [
      {
        value: String(child.props.value ?? text(child.props.children)),
        label: text(child.props.children),
        disabled: child.props.disabled,
      },
    ];
  });
}

/** Preserves existing filter values while rendering BoardUI's keyboard-accessible listbox. */
export function Select({
  children,
  value,
  onChange,
  id,
  name,
  required,
  disabled,
  className,
  appearance = 'field',
  'aria-label': ariaLabel,
  'aria-invalid': invalid,
}: {
  children: ReactNode;
  /** `field` (default) matches form inputs; `button` is the white toolbar-filter trigger. */
  appearance?: 'field' | 'button';
  value?: string | number;
  onChange?: (event: { target: { value: string; name: string } }) => void;
  id?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean | 'true' | 'false';
}) {
  const generatedId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState(ariaLabel);
  const options = optionsFrom(children);
  useLayoutEffect(() => {
    if (ariaLabel) return;
    const explicit = Array.from(document.querySelectorAll('label')).find(
      (label) => label.htmlFor === id,
    );
    const enclosing = root.current?.closest('label');
    const source = explicit ?? enclosing;
    if (source) {
      const copy = source.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[data-workspace-select]').forEach((node) => node.remove());
      setLabel(copy.textContent?.trim() || 'Seleccionar opción');
    }
  }, [id, ariaLabel]);
  return (
    <div ref={root} data-workspace-select className={className}>
      <BoardSelect
        id={id ?? generatedId}
        aria-label={ariaLabel ?? label ?? 'Seleccionar opción'}
        name={name}
        selectedKey={String(value ?? options[0]?.value ?? '')}
        onSelectionChange={(key) =>
          onChange?.({ target: { value: String(key ?? ''), name: name ?? '' } })
        }
        isRequired={required}
        isDisabled={disabled}
        isInvalid={invalid === true || invalid === 'true'}
        validate={(key) => (required && !key ? 'Selecciona una opción.' : null)}
        className="w-full"
        triggerClassName={cx(
          'workspace-select-trigger',
          appearance === 'field' && fieldTriggerClassName,
        )}
        popoverClassName="workspace-select-menu"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            id={option.value}
            textValue={option.label}
            isDisabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </BoardSelect>
    </div>
  );
}

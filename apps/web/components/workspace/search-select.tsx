'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RiSearchLine } from '@remixicon/react';
import { ComboBox, ComboBoxItem } from '@/components/base/combobox/combobox';

type Option = { value: string; label: string };

/** Searchable single choice built on BoardUI's ComboBox (React Aria listbox, typeahead, keyboard). */
export function SearchSelect({
  id,
  label,
  options,
  value,
  onChange,
  onSearch,
  invalid,
}: {
  id: string;
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  onSearch?: (term: string) => void;
  invalid?: boolean;
}) {
  // Remember labels of options seen before, so a selection survives a server-side search
  // that no longer returns it.
  const optionLabels = useRef(new Map<string, string>());
  useEffect(() => {
    options.forEach((o) => optionLabels.current.set(o.value, o.label));
  }, [options]);
  const selected = options.find((o) => o.value === value)?.label || optionLabels.current.get(value);

  const [term, setTerm] = useState(selected ?? '');
  const [typed, setTyped] = useState(false);
  useEffect(() => {
    setTerm(selected ?? '');
    setTyped(false);
  }, [value, selected]);

  const searchTerm = typed ? term : '';
  useEffect(() => {
    if (!onSearch) return;
    const timer = setTimeout(() => onSearch(searchTerm), 250);
    return () => clearTimeout(timer);
  }, [searchTerm, onSearch]);

  const items = useMemo(() => {
    const needle = searchTerm.toLocaleLowerCase('es');
    const visible =
      onSearch || !needle
        ? options
        : options.filter((o) => o.label.toLocaleLowerCase('es').includes(needle));
    // Keep the current selection in the collection so React Aria can show its text.
    if (value && selected && !visible.some((o) => o.value === value))
      return [{ value, label: selected }, ...visible];
    return visible;
  }, [options, onSearch, searchTerm, value, selected]);

  return (
    <ComboBox
      id={id}
      aria-label={label}
      placeholder={onSearch ? 'Buscar en la academia…' : 'Seleccionar…'}
      leadingIcon={RiSearchLine}
      menuTrigger="focus"
      items={items}
      selectedKey={value || null}
      inputValue={term}
      isInvalid={invalid}
      emptyMessage="Sin coincidencias. Prueba con otro nombre."
      onInputChange={(next) => {
        setTerm(next);
        setTyped(next !== (selected ?? ''));
      }}
      onSelectionChange={(key) => {
        if (key === null) return;
        const next = String(key);
        onChange(next);
        setTerm(items.find((o) => o.value === next)?.label ?? '');
        setTyped(false);
      }}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setTerm(selected ?? '');
          setTyped(false);
        }
      }}
      className="w-full"
    >
      {(o: Option) => (
        <ComboBoxItem id={o.value} textValue={o.label}>
          {o.label}
        </ComboBoxItem>
      )}
    </ComboBox>
  );
}

'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, ModalBody, ModalHeader } from '@/components/base/modal/modal';
import { SearchField } from '@/components/base/search-field/search-field';
import { Pagination as BoardPagination } from '@/components/base/pagination/pagination';
import { Select, SelectItem } from '@/components/base/select/select';
import { toast, Toaster } from '@/components/base/toast/toast';

/** Modal panel used for every create/edit flow in the workspace. */
export function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  trigger,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  trigger?: ReactNode;
  wide?: boolean;
}) {
  return (
    <>
      {trigger}
      <Modal isOpen={open} onOpenChange={onOpenChange} size={wide ? 'xl' : 'lg'}>
        <ModalHeader
          title={title}
          description={description || 'Completa la información y guarda para continuar.'}
          closeLabel="Cerrar panel"
        />
        <ModalBody className="pb-6">{children}</ModalBody>
      </Modal>
    </>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar…',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <SearchField
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      aria-label={placeholder}
      clearLabel="Limpiar búsqueda"
      shape="rounded"
      className="workspace-search-field"
    />
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-separator-border px-4 py-3">
      <span aria-live="polite" className="text-body-2-medium text-text-tertiary tabular-nums">
        {total
          ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} de ${total}`
          : '0 resultados'}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        {onPageSize && (
          <div className="flex items-center gap-2">
            <span className="text-body-2-medium text-text-tertiary">Por página</span>
            <Select
              aria-label="Resultados por página"
              selectedKey={String(pageSize)}
              onSelectionChange={(key) => onPageSize(Number(key))}
              size="sm"
              className="w-20"
            >
              {[10, 20, 50].map((n) => (
                <SelectItem key={n} id={String(n)} textValue={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </Select>
          </div>
        )}
        <BoardPagination
          page={page}
          totalPages={pages}
          onChange={onPage}
          previousLabel="Anterior"
          nextLabel="Siguiente"
        />
      </div>
    </footer>
  );
}

export function useDebounced<T>(value: T, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Success feedback from anywhere in the workspace, stacked by BoardUI's Toaster. */
export function notify(message: string, status: 'success' | 'error' | 'information' = 'success') {
  toast(message, { status });
}

export function Notices() {
  return <Toaster position="bottom-end" aria-label="Avisos" closeLabel="Cerrar aviso" />;
}

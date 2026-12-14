"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { RiInbox2Line } from "@remixicon/react";
import { ChevronSortDown } from "@/components/foundations/icons/chevrons";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Pagination, SearchInput, useDebounced } from "@/components/workspace/primitives";
import { cx } from "@/utils/cx";
import { EmptyState } from "./EmptyState";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  className?: string;
  headerClassName?: string;
  width?: string;
}

/**
 * Client-side table with the reference RecordTable look: BoardUI card
 * surface, optional search/toolbar row, secondary header band, hover rows and
 * BoardUI pagination footer.
 */
export function DataTable<T extends { id: string }>({
  columns,
  data,
  rowActions,
  onRowClick,
  selectable,
  onSelectionChange,
  pageSize = 10,
  emptyTitle = "Sin resultados",
  emptyDescription,
  className,
  search,
  searchPlaceholder = "Buscar…",
  toolbar,
  toolbarFill = false,
  hidePagination = false,
  label = "Registros",
}: {
  columns: Column<T>[];
  data: T[];
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  onSelectionChange?: (ids: string[]) => void;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
  /** Text to match for the built-in search box; the box only renders when given. */
  search?: (row: T) => string;
  searchPlaceholder?: string;
  /** Extra toolbar content (filters, export…) rendered at the end of the toolbar row. */
  toolbar?: ReactNode;
  /** Let the toolbar content span the full row (page-managed search on the left). */
  toolbarFill?: boolean;
  /** Hide the built-in footer when the page paginates on the server. */
  hidePagination?: boolean;
  /** Accessible name of the table. */
  label?: string;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize);
  const [selected, setSelected] = useState<string[]>([]);
  const [term, setTerm] = useState("");
  const debounced = useDebounced(term, 150);

  const searched = useMemo(() => {
    if (!search || !debounced.trim()) return data;
    const needle = debounced.toLocaleLowerCase("es");
    return data.filter((row) => search(row).toLocaleLowerCase("es").includes(needle));
  }, [data, search, debounced]);

  const sorted = useMemo(() => {
    if (!sortKey) return searched;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return searched;
    return [...searched].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [searched, sortKey, sortDir, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / size));
  const currentPage = Math.min(page, pageCount);
  const paged = sorted.slice((currentPage - 1) * size, currentPage * size);

  const toggleSort = useCallback(
    (key: string) => {
      if (sortKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortKey(key);
        setSortDir("asc");
      }
    },
    [sortKey],
  );

  const toggleSelect = (id: string) => {
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    setSelected(next);
    onSelectionChange?.(next);
  };

  const allOnPage = paged.map((r) => r.id);
  const pageAllSelected = allOnPage.length > 0 && allOnPage.every((id) => selected.includes(id));
  const pageSomeSelected = allOnPage.some((id) => selected.includes(id));

  const toggleSelectAll = () => {
    const next = pageAllSelected
      ? selected.filter((id) => !allOnPage.includes(id))
      : Array.from(new Set([...selected, ...allOnPage]));
    setSelected(next);
    onSelectionChange?.(next);
  };

  const filtering = Boolean(search && debounced.trim());
  const hasToolbar = Boolean(search || toolbar);

  return (
    <section
      className={cx(
        "collection-surface min-w-0 overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs",
        className,
      )}
    >
      {hasToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          {toolbarFill && !search ? null : search ? (
            <SearchInput
              value={term}
              onChange={(value) => {
                setTerm(value);
                setPage(1);
              }}
              placeholder={searchPlaceholder}
            />
          ) : (
            <span />
          )}
          {toolbar && (
            <div
              className={cx(
                "flex flex-wrap items-center gap-2",
                toolbarFill && !search && "w-full",
              )}
            >
              {toolbar}
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto">
        <table aria-label={label} className="record-table w-full border-collapse">
          <thead>
            <tr
              className={cx(
                "border-b border-separator-border bg-background-secondary-default",
                hasToolbar && "border-t",
              )}
            >
              {selectable && (
                <th scope="col" className="w-10 px-4 py-2.5">
                  <Checkbox
                    aria-label="Seleccionar todos en esta página"
                    isSelected={pageAllSelected}
                    isIndeterminate={pageSomeSelected && !pageAllSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
              )}
              {columns.map((col) => {
                const active = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={
                      col.sortable
                        ? active
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                        : undefined
                    }
                    className={cx(
                      "px-4 py-2.5 text-start text-caption-1-semibold whitespace-nowrap text-text-secondary",
                      col.headerClassName,
                    )}
                    style={{ width: col.width }}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="group inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                      >
                        {col.header}
                        <ChevronSortDown
                          className={cx(
                            "size-3.5 transition-[transform,opacity] duration-150",
                            active ? "opacity-100" : "opacity-0 group-hover:opacity-60",
                            active && sortDir === "asc" && "rotate-180",
                          )}
                          aria-hidden
                        />
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
              {rowActions && (
                <th scope="col" className="w-12 px-4 py-2.5">
                  <span className="sr-only">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-separator-border">
            {paged.map((row) => {
              const isSelected = selected.includes(row.id);
              return (
                <tr
                  key={row.id}
                  aria-selected={selectable ? isSelected : undefined}
                  className={cx(
                    "transition-colors duration-200 hover:bg-accent-50/70 dark:hover:bg-accent-950/35",
                    onRowClick && "cursor-pointer",
                    isSelected && "bg-accent-50 dark:bg-accent-950/50",
                  )}
                  onClick={() => onRowClick?.(row)}
                >
                  {selectable && (
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        aria-label="Seleccionar fila"
                        isSelected={isSelected}
                        onChange={() => toggleSelect(row.id)}
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cx("px-4 py-3 align-middle text-body-regular text-text-primary", col.className)}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="px-4 py-3 text-end" onClick={(e) => e.stopPropagation()}>
                      {rowActions(row)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paged.length === 0 && (
        <div className={cx("p-4", !hasToolbar && "pt-4")}>
          <EmptyState
            icon={RiInbox2Line}
            title={filtering ? "No hay coincidencias" : emptyTitle}
            description={filtering ? "Prueba otra búsqueda." : emptyDescription}
          />
        </div>
      )}

      {!hidePagination && sorted.length > 0 && (
        <Pagination
          page={currentPage}
          pageSize={size}
          total={sorted.length}
          onPage={setPage}
          onPageSize={(n) => {
            setSize(n);
            setPage(1);
          }}
        />
      )}
    </section>
  );
}

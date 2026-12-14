import { Skeleton } from '@/components/base/skeleton/skeleton';
import { cx } from '@/utils/cx';

const card =
  'rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs';

export function PageSkeleton({
  variant = 'table',
  className,
}: {
  variant?: 'table' | 'detail' | 'settings' | 'dashboard';
  className?: string;
}) {
  return (
    <div
      className={cx('flex flex-col gap-6', className)}
      role="status"
      aria-label="Cargando información"
      aria-busy="true"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton shape="text" className="h-3 w-24" />
          <Skeleton className="h-8 w-64 max-w-full" />
          <Skeleton shape="text" className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36" />
      </div>
      {variant === 'table' && <TableBodySkeleton />}
      {variant === 'detail' && <DetailBodySkeleton />}
      {variant === 'settings' && <SettingsBodySkeleton />}
      {variant === 'dashboard' && <DashboardBodySkeleton />}
    </div>
  );
}

function TableBodySkeleton() {
  return (
    <div className={cx('overflow-hidden', card)}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <Skeleton className="h-9 w-72 max-w-full rounded-full" />
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-[1.4fr_1fr_.8fr_48px] gap-4 border-y border-separator-border bg-background-secondary-default px-4 py-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} shape="text" className="h-3 w-20" />
        ))}
      </div>
      <div className="flex flex-col divide-y divide-separator-border">
        {Array.from({ length: 6 }).map((_, row) => (
          <div key={row} className="grid grid-cols-[1.4fr_1fr_.8fr_48px] items-center gap-4 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Skeleton shape="circle" className="size-8 shrink-0" />
              <Skeleton shape="text" className="h-4 w-32" />
            </div>
            <Skeleton shape="text" className="h-4 w-28" />
            <Skeleton className="h-6 w-20 rounded-md" />
            <Skeleton className="ms-auto size-8 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-separator-border px-4 py-3">
        <Skeleton shape="text" className="h-4 w-24" />
        <Skeleton className="h-8 w-48" />
      </div>
    </div>
  );
}

function DetailBodySkeleton() {
  return (
    <>
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-2xl" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-28 rounded-md" />
          <Skeleton shape="text" className="h-3 w-44" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className={cx('p-5', card)}>
            <Skeleton className="mb-6 h-6 w-44 rounded-lg" />
            <div className="grid gap-5 sm:grid-cols-2">
              {Array.from({ length: 6 }).map((_, field) => (
                <div key={field} className="flex flex-col gap-2">
                  <Skeleton shape="text" className="h-3 w-20" />
                  <Skeleton shape="text" className="h-5 w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function SettingsBodySkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className={cx('p-5', card)}>
          <Skeleton className="mb-6 h-6 w-48 rounded-lg" />
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }).map((_, field) => (
              <Skeleton key={field} className="h-10 w-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DashboardBodySkeleton() {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-40 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-3xl" />
    </>
  );
}

/** Full-page placeholder while the session and shell boot. */
export function AppBootSkeleton() {
  return (
    <div
      className="flex h-[100dvh] overflow-hidden bg-background-full"
      role="status"
      aria-label="Preparando aplicación"
      aria-busy="true"
    >
      <aside className="hidden w-64 shrink-0 flex-col gap-6 border-e border-separator-border bg-background-primary-default p-4 lg:flex">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton shape="text" className="h-4 w-28" />
            <Skeleton shape="text" className="h-3 w-20" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-separator-border bg-background-primary-default px-4">
          <Skeleton className="size-9 rounded-lg" />
          <Skeleton shape="text" className="hidden h-4 w-36 md:block" />
          <Skeleton className="ms-auto h-9 w-64 rounded-full" />
          <Skeleton shape="circle" className="size-9" />
        </div>
        <main className="flex-1 overflow-hidden p-5 sm:p-7">
          <PageSkeleton />
        </main>
      </div>
    </div>
  );
}

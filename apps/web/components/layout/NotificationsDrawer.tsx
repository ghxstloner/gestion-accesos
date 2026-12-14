'use client';

import { RiCheckDoubleLine, RiNotification3Line } from '@remixicon/react';
import { Drawer, DrawerBody, DrawerHeader } from '@/components/base/drawer/drawer';
import { Button } from '@/components/base/buttons/button';
import { formatDateTime } from '@/lib/constants';
import {
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotificationsQuery,
} from '@/hooks/api-hooks';
import { cx } from '@/utils/cx';

export function NotificationsDrawer({
  isOpen,
  onOpenChange,
  unreadCount,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  unreadCount: number;
}) {
  const { data: notifications = [] } = useNotificationsQuery();
  const markRead = useMarkNotificationReadMutation();
  const markAll = useMarkAllNotificationsReadMutation();

  return (
    <Drawer isOpen={isOpen} onOpenChange={onOpenChange} placement="end" size="md">
      <DrawerHeader
        title="Notificaciones"
        description={
          unreadCount > 0
            ? `${unreadCount} sin leer`
            : 'Estás al día con los avisos del sistema.'
        }
        closeLabel="Cerrar notificaciones"
      >
        {unreadCount > 0 && (
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiCheckDoubleLine}
            onClick={() => markAll.mutate()}
            disabled={markAll.isPending}
            className="mt-3 self-start"
          >
            Marcar todas como leídas
          </Button>
        )}
      </DrawerHeader>
      <DrawerBody className="pb-6">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border-button-default px-6 py-12 text-center">
            <span className="pop-in grid size-12 place-items-center rounded-2xl bg-linear-to-b from-accent-400 to-accent-600 text-white shadow-[0_8px_20px_-8px_var(--color-accent-500)]">
              <RiNotification3Line className="size-5" aria-hidden />
            </span>
            <p className="text-headline-semibold text-text-primary">Sin notificaciones</p>
            <p className="text-body-regular text-text-tertiary">
              Los avisos de solicitudes y revisiones aparecerán aquí.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {notifications.map((n, i) => (
              <li
                key={n.id}
                className="stagger-in"
                style={{ '--i': Math.min(i, 10) } as React.CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => !n.readAt && markRead.mutate(n.id)}
                  className={cx(
                    'row-hover flex w-full cursor-pointer flex-col gap-1 rounded-2xl p-3 text-start outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                    !n.readAt &&
                      'bg-accent-50/70 ring-1 ring-accent-100 ring-inset dark:bg-accent-950/40 dark:ring-accent-900/60',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-body-medium text-text-primary">{n.title}</span>
                    {!n.readAt && (
                      <span
                        className="pop-in size-2 shrink-0 rounded-full bg-accent-500 shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent-500)_20%,transparent)]"
                        aria-label="Sin leer"
                      />
                    )}
                  </span>
                  <span className="text-body-2-regular text-text-secondary">{n.message}</span>
                  <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                    {formatDateTime(n.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DrawerBody>
    </Drawer>
  );
}

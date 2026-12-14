'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  RiAddLine,
  RiArrowDownSLine,
  RiBuilding2Line,
  RiFileAddLine,
  RiLockPasswordLine,
  RiLogoutBoxRLine,
  RiMenuLine,
  RiNotification3Line,
  RiSearchLine,
  RiUserAddLine,
} from '@remixicon/react';
import { IconButton } from '@/components/base/buttons/icon-button';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Breadcrumb, BreadcrumbItem } from '@/components/base/breadcrumb/breadcrumb';
import {
  Dropdown,
  DropdownDivider,
  DropdownGroup,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from '@/components/base/dropdown/dropdown';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { useSgaStore, useCurrentUserData } from '@/lib/store';
import { ROLES } from '@/lib/constants';
import { useLogoutMutation } from '@/hooks/auth-hooks';
import { useSettingsQuery } from '@/hooks/api-hooks';
import { resolveApiAsset } from '@/lib/api-config';
import type { NavItem } from '@/lib/navigation';
import { cx } from '@/utils/cx';

/** Etiquetas de rutas que no están en el menú (subpáginas). */
const routeLabels: Record<string, string> = {
  new: 'Nuevo',
  editor: 'Editor',
  'change-password': 'Cambiar contraseña',
};

function initials(first?: string, last?: string) {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || '?';
}

export function AppHeader({
  current,
  onOpenMenu,
  onSearch,
  onNotifications,
  unreadCount,
  extraActions,
}: {
  current?: NavItem;
  onOpenMenu: () => void;
  onSearch: () => void;
  onNotifications: () => void;
  unreadCount: number;
  /**
   * Hueco reservado para acciones extra (p. ej. el botón del asistente de IA).
   * Se pinta justo antes del botón de notificaciones.
   */
  extraActions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const currentUser = useSgaStore((s) => s.currentUser);
  const setCurrentUser = useSgaStore((s) => s.setCurrentUser);
  const userData = useCurrentUserData();
  const { data: settings } = useSettingsQuery();
  const logoutMutation = useLogoutMutation();
  const [createOpen, setCreateOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const role = currentUser?.role;
  const homeLabel = settings?.companyName || 'SGA';
  const isDetail = Boolean(current && pathname !== current.href);
  const tail = pathname.split('/').filter(Boolean).at(-1) ?? '';
  const detailLabel = routeLabels[tail] ?? 'Detalle';
  const pageLabel = current?.label ?? routeLabels[tail] ?? 'Inicio';

  const createItems = [
    role && role !== 'REVISOR' && role !== 'JEFE_DOCUMENTOS' && role !== 'EMISOR_CARNE'
      ? {
          href: '/requests/new',
          icon: RiFileAddLine,
          label: 'Solicitud',
          description: 'Iniciar un trámite de carné o permiso',
        }
      : null,
    role === 'ADMIN_GENERAL'
      ? {
          href: '/companies/new',
          icon: RiBuilding2Line,
          label: 'Empresa',
          description: 'Registrar una empresa solicitante',
        }
      : null,
    role === 'ADMIN_GENERAL' || role === 'ADMIN_EMPRESA'
      ? {
          href: '/users/new',
          icon: RiUserAddLine,
          label: 'Usuario',
          description: 'Dar acceso a una persona',
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  const handleLogout = () => {
    const done = () => {
      setCurrentUser(null);
      router.push('/login');
    };
    // Aún si falla el logout remoto, cerramos la sesión local.
    logoutMutation.mutate(undefined, { onSuccess: done, onError: done });
  };

  const avatarSrc = userData?.photoUrl ? resolveApiAsset(userData.photoUrl) : undefined;
  const userInitials = initials(userData?.firstName, userData?.lastName);

  return (
    <header className="glass-bar sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/60 px-4 py-2.5 lg:top-3 lg:rounded-[20px] lg:border lg:px-4 dark:border-white/6">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          icon={RiMenuLine}
          aria-label="Abrir navegación"
          className="lg:hidden"
          onClick={onOpenMenu}
        />
        <div className="flex min-w-0 flex-col">
          <Breadcrumb
            key={pathname}
            aria-label="Ubicación"
            className="stagger-in [&_li]:text-body-medium"
          >
            <BreadcrumbItem href="/dashboard">{homeLabel}</BreadcrumbItem>
            {isDetail && current ? (
              <BreadcrumbItem href={current.href}>{current.label}</BreadcrumbItem>
            ) : null}
            <BreadcrumbItem current>{isDetail ? detailLabel : pageLabel}</BreadcrumbItem>
          </Breadcrumb>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <IconButton
          icon={RiSearchLine}
          aria-label="Buscar en el sistema"
          onClick={onSearch}
          className="lg:hidden"
        />
        {/* Acciones inyectables (asistente de IA, etc.). */}
        {extraActions}
        <span className="group relative inline-flex">
          <IconButton
            icon={RiNotification3Line}
            aria-label="Notificaciones"
            onClick={onNotifications}
            className="[&_svg]:origin-top [&_svg]:transition-transform [&_svg]:duration-500 [&_svg]:ease-[var(--ease-spring)] hover:[&_svg]:rotate-12"
          />
          {unreadCount > 0 && (
            <span className="pop-in pointer-events-none absolute top-1.5 end-1.5 size-2.5 rounded-full bg-accent-500 ring-2 ring-background-primary-default">
              <span className="absolute inset-0 animate-ping rounded-full bg-accent-500/60 motion-reduce:hidden" />
            </span>
          )}
        </span>

        {createItems.length > 0 && (
          <Dropdown isOpen={createOpen} onOpenChange={setCreateOpen}>
            <DropdownTrigger aria-label="Crear registro" className="rounded-[10px]">
              <span className="btn-sheen inline-flex h-9 items-center gap-1 overflow-hidden rounded-xl bg-linear-to-b from-accent-500 to-accent-600 px-3 text-body-medium text-text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_12px_-4px_color-mix(in_srgb,var(--color-accent-500)_60%,transparent)] transition-transform duration-200 active:scale-[0.97]">
                <RiAddLine
                  className={cx(
                    'size-5 transition-transform duration-300 ease-[var(--ease-spring)]',
                    createOpen && 'rotate-45',
                  )}
                  aria-hidden
                />
                <span className="hidden sm:inline">Crear</span>
                <RiArrowDownSLine className="size-4 opacity-80" aria-hidden />
              </span>
            </DropdownTrigger>
            <DropdownPopover
              aria-label="Nuevo registro"
              placement="bottom end"
              offset={8}
              className="w-[300px]"
            >
              <DropdownGroup label="Nuevo registro">
                {createItems.map((item) => (
                  <DropdownItem
                    key={item.href}
                    onSelect={() => {
                      setCreateOpen(false);
                      router.push(item.href);
                    }}
                  >
                    <item.icon
                      className="size-5 shrink-0 text-foreground-icon-secondary"
                      aria-hidden
                    />
                    <span className="flex flex-col items-start text-start">
                      <span className="text-body-medium text-text-primary">{item.label}</span>
                      <span className="text-caption-1-medium text-text-tertiary">
                        {item.description}
                      </span>
                    </span>
                  </DropdownItem>
                ))}
              </DropdownGroup>
            </DropdownPopover>
          </Dropdown>
        )}

        <Dropdown isOpen={userOpen} onOpenChange={setUserOpen}>
          <DropdownTrigger
            aria-label="Abrir menú de cuenta"
            className="rounded-full ring-2 ring-transparent transition-[box-shadow,transform] duration-200 hover:ring-accent-200 active:scale-95 dark:hover:ring-accent-800"
          >
            <UserAvatar size="md" src={avatarSrc} name={`${userData?.firstName ?? ''} ${userData?.lastName ?? ''}`.trim() || 'Usuario'} seed={userData?.id} initials={userInitials} />
          </DropdownTrigger>
          <DropdownPopover aria-label="Cuenta" placement="bottom end" offset={8} className="w-[280px]">
            <div className="flex items-center gap-2 p-2">
              <UserAvatar size="md" src={avatarSrc} name={`${userData?.firstName ?? ''} ${userData?.lastName ?? ''}`.trim() || 'Usuario'} seed={userData?.id} initials={userInitials} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body-medium text-text-primary">
                  {userData?.firstName} {userData?.lastName}
                </span>
                <span className="truncate text-caption-1-medium text-text-tertiary">
                  {role ? ROLES[role].label : userData?.email}
                </span>
              </span>
            </div>
            <DropdownDivider />
            <div className="flex items-center justify-between gap-2 py-1 ps-2 pe-1">
              <span className="text-body-medium text-text-primary">Tema</span>
              <ThemeToggle appearance="segmented" size="small" />
            </div>
            <DropdownDivider />
            <DropdownItem
              onSelect={() => {
                setUserOpen(false);
                onNotifications();
              }}
            >
              <RiNotification3Line className="size-5 text-foreground-icon-secondary" aria-hidden />
              <span className="text-body-medium text-text-primary">Notificaciones</span>
            </DropdownItem>
            <DropdownItem
              onSelect={() => {
                setUserOpen(false);
                router.push('/change-password');
              }}
            >
              <RiLockPasswordLine className="size-5 text-foreground-icon-secondary" aria-hidden />
              <span className="text-body-medium text-text-primary">Cambiar contraseña</span>
            </DropdownItem>
            <DropdownItem
              onSelect={() => {
                setUserOpen(false);
                handleLogout();
              }}
            >
              <RiLogoutBoxRLine className="size-5 text-foreground-icon-secondary" aria-hidden />
              <span className={cx('text-body-medium text-text-primary')}>
                {logoutMutation.isPending ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </span>
            </DropdownItem>
          </DropdownPopover>
        </Dropdown>
      </div>
    </header>
  );
}

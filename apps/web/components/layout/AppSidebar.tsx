'use client';

import Link from 'next/link';
import { createElement } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { LayoutGroup, motion } from 'motion/react';
import {
  RiAlertFill,
  RiAlertLine,
  RiArchiveFill,
  RiArchiveLine,
  RiArrowRightSLine,
  RiBuilding2Fill,
  RiBuilding2Line,
  RiFileAddFill,
  RiFileAddLine,
  RiFileList3Fill,
  RiFileList3Line,
  RiFileShield2Fill,
  RiFileShield2Line,
  RiFileTextFill,
  RiFileTextLine,
  RiFlowChart,
  RiGroupFill,
  RiGroupLine,
  RiHistoryFill,
  RiHistoryLine,
  RiHome5Fill,
  RiHome5Line,
  RiIdCardFill,
  RiIdCardLine,
  RiNotification3Fill,
  RiNotification3Line,
  RiSearchLine,
  RiSettings4Fill,
  RiSettings4Line,
  RiShieldCheckFill,
  RiShieldCheckLine,
  RiSideBarFill,
  RiStackFill,
  RiStackLine,
} from '@remixicon/react';
import { Kbd } from '@/components/base/kbd/kbd';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { SgaMark } from '@/components/brand/SgaLogo';
import { useSettingsQuery } from '@/hooks/api-hooks';
import { getNavGroups, type NavGroup, type NavItem } from '@/lib/navigation';
import type { CurrentUser } from '@/lib/types';
import { cx } from '@/utils/cx';

type Icon = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;

/** Grupos de navegación visibles para el usuario, incluida la sección de flujos (permiso workflows.read). */
export function navGroupsFor(currentUser: CurrentUser | null): NavGroup[] {
  if (!currentUser) return [];
  const groups = getNavGroups(currentUser.role);
  const canSeeWorkflows = currentUser.profile?.permissions?.includes('workflows.read') ?? false;
  if (!canSeeWorkflows) return groups;
  return [
    ...groups,
    {
      label: 'Configuración',
      items: [{ label: 'Flujos de trabajo', href: '/workflows', icon: RiFlowChart }],
    },
  ];
}

/** Ítem activo: coincidencia exacta o la ruta más específica que la contiene. */
export function findCurrent(groups: NavGroup[], pathname: string): NavItem | undefined {
  return groups
    .flatMap((g) => g.items)
    .filter((n) => pathname === n.href || pathname.startsWith(n.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/**
 * Remix Icon viene en pares Line/Fill: el ítem activo muestra la variante
 * rellena (como las pestañas de iOS) y el resto la de contorno.
 */
const FILLED = new Map<unknown, Icon>([
  [RiHome5Line, RiHome5Fill],
  [RiBuilding2Line, RiBuilding2Fill],
  [RiGroupLine, RiGroupFill],
  [RiFileShield2Line, RiFileShield2Fill],
  [RiFileList3Line, RiFileList3Fill],
  [RiIdCardLine, RiIdCardFill],
  [RiSettings4Line, RiSettings4Fill],
  [RiShieldCheckLine, RiShieldCheckFill],
  [RiArchiveLine, RiArchiveFill],
  [RiStackLine, RiStackFill],
  [RiFileAddLine, RiFileAddFill],
  [RiAlertLine, RiAlertFill],
  [RiFileTextLine, RiFileTextFill],
  [RiHistoryLine, RiHistoryFill],
]);

const pillSpring = { type: 'spring', stiffness: 520, damping: 40, mass: 0.9 } as const;

/** Hueco de etiqueta que se difumina y colapsa con el riel (movimiento del sidebar BoardUI). */
function Collapsible({
  collapsed,
  children,
  className,
}: {
  collapsed: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'flex min-w-0 items-center overflow-hidden transition-[max-width,opacity,filter] duration-300 ease-in-out',
        collapsed ? 'max-w-0 opacity-0 blur-[3px]' : 'max-w-full opacity-100 blur-0',
        className,
      )}
    >
      {children}
    </span>
  );
}

function NavLink({
  href,
  label,
  icon: LineIcon,
  selected,
  collapsed,
}: {
  href: string;
  label: string;
  icon: Icon;
  selected?: boolean;
  collapsed: boolean;
}) {
  // createElement: el icono se elige de un mapa estático, no se crea en render.
  const icon = selected ? (FILLED.get(LineIcon) ?? LineIcon) : LineIcon;
  return (
    <Link
      href={href}
      aria-current={selected ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={cx(
        'group relative flex h-9 items-center justify-between rounded-xl p-2 outline-none focus-visible:ring-2 focus-visible:ring-white/80',
        'transition-[width,background-color] duration-300 ease-in-out',
        collapsed ? 'w-9' : 'w-full',
        !selected && 'hover:bg-white/10 active:bg-white/15 dark:hover:bg-white/[0.06]',
      )}
    >
      {selected && (
        <motion.span
          layoutId="sga-nav-active"
          transition={pillSpring}
          aria-hidden
          className="absolute inset-0 rounded-xl bg-white shadow-[0_1px_0_0_rgb(255_255_255/0.9)_inset,0_6px_16px_-6px_rgb(4_20_90/0.55),0_1px_2px_rgb(4_20_90/0.25)] dark:bg-accent-600 dark:shadow-[0_1px_0_0_rgb(255_255_255/0.18)_inset,0_8px_20px_-8px_rgb(47_107_255/0.7)]"
        />
      )}
      <span className="relative z-10 flex min-w-0 items-center gap-2.5">
        <span className="sga-icon-pop grid size-5 shrink-0 place-items-center">
          <motion.span
            key={selected ? 'on' : 'off'}
            initial={selected ? { scale: 0.55, rotate: -12 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 18 }}
            className="grid place-items-center"
          >
            {createElement(icon, {
              className: cx(
                'size-5 transition-colors duration-200',
                selected ? 'text-accent-600 dark:text-white' : 'text-white/80 group-hover:text-white',
              ),
              'aria-hidden': true,
            })}
          </motion.span>
        </span>
        <Collapsible collapsed={collapsed}>
          <span
            className={cx(
              'text-body-medium whitespace-nowrap transition-colors duration-200',
              selected ? 'font-semibold text-accent-800 dark:text-white' : 'text-white/85 group-hover:text-white',
            )}
          >
            {label}
          </span>
        </Collapsible>
      </span>
    </Link>
  );
}

export function AppSidebar({
  groups,
  current,
  collapsed,
  onToggle,
  onSearch,
  onNotifications,
  unreadCount = 0,
  mobile,
}: {
  groups: NavGroup[];
  current?: NavItem;
  collapsed: boolean;
  onToggle?: () => void;
  onSearch: () => void;
  onNotifications: () => void;
  unreadCount?: number;
  mobile?: boolean;
}) {
  const { data: settings } = useSettingsQuery();
  const companyName = settings?.companyName || 'Gestión de accesos';
  const BellIcon = unreadCount > 0 ? RiNotification3Fill : RiNotification3Line;

  return (
    <aside
      aria-label="Navegación principal"
      className={cx(
        'sga-sidebar flex h-full shrink-0 flex-col justify-between overflow-hidden rounded-[28px]',
        'transition-[width] duration-300 ease-in-out',
        mobile && 'w-full',
        collapsed ? 'w-[64px] px-[14px] py-4' : mobile ? 'p-3' : 'w-[268px] p-3.5',
      )}
    >
      <LayoutGroup id={mobile ? 'sga-nav-mobile' : 'sga-nav'}>
        <div className="-m-2 flex min-h-0 w-[calc(100%+16px)] flex-col gap-4 overflow-y-auto p-2 [scrollbar-width:none]">
          {/* Identidad + contraer */}
          <div
            className={cx(
              'flex w-full transition-[gap] duration-300 ease-in-out',
              collapsed
                ? 'flex-col-reverse items-start gap-3'
                : 'flex-row items-center justify-between gap-2',
            )}
          >
            <Link
              href="/dashboard"
              aria-label="Ir al inicio"
              className={cx(
                'group flex min-w-0 items-center gap-2.5 rounded-2xl p-1 outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/80',
                collapsed ? 'w-9 justify-center p-0' : 'flex-1',
              )}
            >
              <span className="sga-icon-pop">
                <SgaMark size={collapsed ? 36 : 38} variant="glass" />
              </span>
              <Collapsible collapsed={collapsed} className="flex-1">
                <span className="flex min-w-0 flex-1 flex-col items-start text-start leading-tight">
                  <span className="text-headline-semibold tracking-[-0.02em] text-white">SGA</span>
                  <span className="w-full truncate text-caption-1-medium text-white/65">
                    {companyName}
                  </span>
                </span>
              </Collapsible>
            </Link>
            {onToggle && (
              <button
                type="button"
                aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
                aria-expanded={!collapsed}
                onClick={onToggle}
                className={cx(
                  'grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-white/75 outline-none transition-[background-color,color,transform] duration-200 hover:bg-white/12 hover:text-white active:scale-90 focus-visible:ring-2 focus-visible:ring-white/80',
                )}
              >
                <RiSideBarFill
                  className={cx(
                    'size-5 transition-transform duration-300',
                    collapsed ? '' : '-scale-x-100',
                  )}
                  aria-hidden
                />
              </button>
            )}
          </div>

          {/* Búsqueda rápida → paleta de comandos */}
          <button
            type="button"
            onClick={onSearch}
            aria-label="Buscar en el sistema"
            title={collapsed ? 'Buscar' : undefined}
            className={cx(
              'group flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white/12 p-2 outline-none ring-1 ring-white/15 ring-inset backdrop-blur-sm hover:bg-white/18 focus-visible:ring-2 focus-visible:ring-white/80',
              'transition-[width,background-color] duration-300 ease-in-out',
              collapsed ? 'w-9' : 'w-full',
            )}
          >
            <span className={cx('flex min-w-0 items-center gap-2', !collapsed && 'flex-1')}>
              <RiSearchLine className="sga-icon-pop size-5 shrink-0 text-white/85" aria-hidden />
              <Collapsible collapsed={collapsed}>
                <span className="text-body-medium whitespace-nowrap text-white/75">Buscar</span>
              </Collapsible>
            </span>
            <Collapsible collapsed={collapsed}>
              <Kbd className="px-1.5">Ctrl K</Kbd>
            </Collapsible>
          </button>

          <nav className={cx('flex w-full flex-col gap-4', !collapsed && 'px-0.5')}>
            {groups.map((group) => (
              <div key={group.label} className="flex flex-col gap-0.5">
                <Collapsible collapsed={collapsed}>
                  <span className="px-2 pb-1 text-caption-2-semibold tracking-[0.08em] whitespace-nowrap text-white/50 uppercase">
                    {group.label}
                  </span>
                </Collapsible>
                {group.items.map((n) => (
                  <NavLink
                    key={n.href}
                    href={n.href}
                    label={n.label}
                    icon={n.icon as Icon}
                    collapsed={collapsed}
                    selected={current?.href === n.href}
                  />
                ))}
              </div>
            ))}
          </nav>
        </div>
      </LayoutGroup>

      <div className="mt-3 flex w-full shrink-0 flex-col gap-2 border-t border-white/12 pt-3">
        <button
          type="button"
          onClick={onNotifications}
          aria-label={collapsed ? 'Notificaciones' : undefined}
          title={collapsed ? 'Notificaciones' : undefined}
          className={cx(
            'group flex h-9 cursor-pointer items-center justify-between overflow-hidden rounded-xl p-2 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/80',
            'transition-[width,background-color] duration-300 ease-in-out',
            collapsed ? 'w-9' : 'w-full',
          )}
        >
          <span className="relative flex min-w-0 items-center gap-2.5">
            <BellIcon
              className="sga-icon-pop size-5 shrink-0 origin-top text-white/85"
              aria-hidden
            />
            {collapsed && unreadCount > 0 && (
              <span className="pop-in absolute -top-0.5 start-3 size-2.5 rounded-full bg-white ring-2 ring-accent-600" />
            )}
            <Collapsible collapsed={collapsed}>
              <span className="text-body-medium whitespace-nowrap text-white/85">
                Notificaciones
              </span>
            </Collapsible>
          </span>
          <Collapsible collapsed={collapsed}>
            {unreadCount > 0 ? (
              <span
                key={unreadCount}
                className="pop-in rounded-full bg-white px-1.5 text-caption-1-semibold text-accent-700 tabular-nums shadow-xs"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : (
              <RiArrowRightSLine
                className="size-4 text-white/55 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              />
            )}
          </Collapsible>
        </button>
        {collapsed ? (
          <ThemeToggle collapsed className="text-white/80 hover:bg-white/10 hover:text-white" />
        ) : (
          <div className="flex items-center justify-between gap-2 ps-2">
            <span className="text-body-medium text-white/85">Tema</span>
            <ThemeToggle appearance="sidebar-segmented" />
          </div>
        )}
      </div>
    </aside>
  );
}

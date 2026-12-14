'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { RiSearchLine, RiShieldCheckLine } from '@remixicon/react';
import { Drawer } from '@/components/base/drawer/drawer';
import { Kbd } from '@/components/base/kbd/kbd';
import {
  CommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from '@/components/base/command-palette/command-palette';
import { THEME_STORAGE_KEY, applyTheme } from '@/components/application/theme/theme-toggle';
import { useSgaStore, useStoreHydrated } from '@/lib/store';
import { buildCurrentUser, useCurrentSessionQuery } from '@/hooks/auth-hooks';
import { useSettingsQuery, useUnreadNotificationsCountQuery } from '@/hooks/api-hooks';
import { AppBootSkeleton } from '@/components/shared/LoadingSkeletons';
import { AppSidebar, findCurrent, navGroupsFor } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { NotificationsDrawer } from './NotificationsDrawer';
import { AssistantButton, AssistantPanel } from '@/components/ai/AssistantPanel';

/** Listados que aceptan `?search=` desde la paleta de comandos. */
const searchTargets = [
  { href: '/requests', label: 'Solicitudes' },
  { href: '/companies', label: 'Empresas' },
  { href: '/users', label: 'Usuarios' },
];

/**
 * El modo oscuro es preferencia sólo del espacio de trabajo: al entrar se aplica
 * el tema guardado antes del pintado; al salir (logout, login) se restaura el
 * claro sin tocar la preferencia guardada.
 */
function useWorkspaceTheme() {
  useLayoutEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {}
    applyTheme(stored === 'dark' ? 'dark' : 'light', { persist: false });
    return () => applyTheme('light', { persist: false });
  }, []);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  useWorkspaceTheme();
  const currentUser = useSgaStore((s) => s.currentUser);
  const hydrated = useStoreHydrated();
  const router = useRouter();
  const pathname = usePathname();
  const setCurrentUser = useSgaStore((s) => s.setCurrentUser);
  const session = useCurrentSessionQuery(hydrated);
  const { data: settings } = useSettingsQuery();
  const { data: unreadData } = useUnreadNotificationsCountQuery();
  const unreadCount = unreadData?.count ?? 0;

  const [mobile, setMobile] = useState(false);
  // El shell sólo se pinta en cliente (antes muestra AppBootSkeleton), así que leer la preferencia aquí es seguro.
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem('sga-sidebar-collapsed') === '1',
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // El backend valida la cookie httpOnly y devuelve la proyección canónica de
  // la sesión. El store local sólo permite compartirla entre componentes.
  useEffect(() => {
    if (session.data) {
      setCurrentUser(buildCurrentUser(session.data));
    } else if (hydrated && session.isError && !session.isFetching) {
      setCurrentUser(null);
      router.replace('/login');
    }
  }, [hydrated, router, session.data, session.isError, session.isFetching, setCurrentUser]);

  useEffect(() => {
    if (currentUser?.profile?.mustChangePassword && pathname !== '/change-password')
      router.replace('/change-password');
  }, [currentUser, pathname, router]);

  // Al cambiar de ruta se cierran el menú móvil y el buscador.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobile(false);
    setSearchOpen(false);
  }

  if (!hydrated || session.isLoading || !currentUser) {
    return <AppBootSkeleton />;
  }

  if (pathname === '/change-password') return <>{children}</>;

  const groups = navGroupsFor(currentUser);
  const current = findCurrent(groups, pathname);
  const companyName = settings?.companyName || 'Gestión de accesos';
  const toggle = () =>
    setCollapsed((old) => {
      localStorage.setItem('sga-sidebar-collapsed', old ? '0' : '1');
      return !old;
    });

  const query = search.trim();
  const sections = groups
    .flatMap((g) => g.items.map((item) => ({ ...item, group: g.label })))
    .filter((n) => n.label.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')));
  const allowedHrefs = new Set(groups.flatMap((g) => g.items.map((i) => i.href)));
  const searchIn = searchTargets.filter((t) => allowedHrefs.has(t.href));

  const sidebarProps = {
    groups,
    current,
    unreadCount,
    onSearch: () => setSearchOpen(true),
    onNotifications: () => setNotificationsOpen(true),
  };

  return (
    <MotionConfig reducedMotion="user">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <div className="workspace-shell relative isolate flex min-h-screen gap-3 bg-background-full p-0 lg:p-3">
        {/* Halo azul muy tenue en la parte alta del lienzo (profundidad estilo macOS). */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[460px] bg-[radial-gradient(55%_100%_at_75%_0%,color-mix(in_srgb,var(--color-accent-500)_9%,transparent),transparent_70%)]"
        />
        <div className="sticky top-3 hidden h-[calc(100vh-24px)] lg:block">
          <AppSidebar {...sidebarProps} collapsed={collapsed} onToggle={toggle} />
        </div>
        <Drawer
          isOpen={mobile}
          onOpenChange={setMobile}
          placement="start"
          size="sm"
          aria-label="Navegación"
          className="rounded-[28px] border-0 bg-transparent py-0 shadow-none"
        >
          <div className="flex h-full flex-col">
            <AppSidebar
              {...sidebarProps}
              onNotifications={() => {
                setMobile(false);
                setNotificationsOpen(true);
              }}
              collapsed={false}
              mobile
            />
          </div>
        </Drawer>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            current={current}
            unreadCount={unreadCount}
            onOpenMenu={() => setMobile(true)}
            onSearch={() => setSearchOpen(true)}
            onNotifications={() => setNotificationsOpen(true)}
            extraActions={<AssistantButton />}
          />

          <main
            id="contenido"
            className="mx-auto flex w-full max-w-[1560px] flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={pathname}
                className="flex flex-col gap-6"
                initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.8 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
          <footer className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 text-caption-1-medium text-text-tertiary">
            <span className="flex items-center gap-1.5">
              <RiShieldCheckLine className="size-3.5" aria-hidden />
              Espacio privado · {companyName}
            </span>
            <span>Hecho por Amaxonia</span>
          </footer>
        </div>

        <CommandPalette
          isOpen={searchOpen}
          onOpenChange={setSearchOpen}
          aria-label="Buscar en el sistema"
          placeholder="Secciones, solicitudes, empresas, usuarios…"
          inputValue={search}
          onInputChange={setSearch}
          filter={null}
          emptyState="Sin coincidencias."
          footer={
            <>
              <span>Navega con ↑ ↓</span>
              <span className="flex items-center gap-1.5">
                Abrir <Kbd>Enter</Kbd>
              </span>
            </>
          }
        >
          {sections.length > 0 && (
            <CommandPaletteSection title="Secciones">
              {sections.map((n) => (
                <CommandPaletteItem
                  key={n.href}
                  id={n.href}
                  href={n.href}
                  icon={n.icon}
                  textValue={n.label}
                  description={n.group}
                >
                  {n.label}
                </CommandPaletteItem>
              ))}
            </CommandPaletteSection>
          )}
          {query.length >= 2 && searchIn.length > 0 && (
            <CommandPaletteSection title="Buscar registros">
              {searchIn.map((t) => (
                <CommandPaletteItem
                  key={t.href}
                  id={`search-${t.href}`}
                  href={`${t.href}?search=${encodeURIComponent(query)}`}
                  icon={RiSearchLine}
                  textValue={`${query} en ${t.label}`}
                  description={t.label}
                >
                  “{query}” en {t.label.toLocaleLowerCase('es')}
                </CommandPaletteItem>
              ))}
            </CommandPaletteSection>
          )}
        </CommandPalette>

        <NotificationsDrawer
          isOpen={notificationsOpen}
          onOpenChange={setNotificationsOpen}
          unreadCount={unreadCount}
        />

        <AssistantPanel />
      </div>
    </MotionConfig>
  );
}

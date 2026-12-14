"use client";

import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RouterProvider } from "react-aria-components";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { TemplateCopyProvider } from "@/components/foundations/template-copy/template-copy";

/** Textos internos de BoardUI, en español (mismo diccionario que el administrativo ARA). */
const copy: Record<string, string> = {
  "Select date": "Seleccionar fecha",
  "Select date range": "Seleccionar rango de fechas",
  Cancel: "Cancelar",
  Apply: "Aplicar",
  Confirm: "Confirmar",
  Date: "Fecha",
  "Date range": "Rango de fechas",
  "Start date": "Fecha inicial",
  "End date": "Fecha final",
  Today: "Hoy",
  "Clear search": "Limpiar búsqueda",
  "Previous month": "Mes anterior",
  "Next month": "Mes siguiente",
  Previous: "Anterior",
  Next: "Siguiente",
  Close: "Cerrar",
  Dismiss: "Descartar",
  "Dismiss notification": "Descartar aviso",
  Loading: "Cargando",
  Notifications: "Avisos",
  Pagination: "Paginación",
  Breadcrumb: "Ubicación",
  "No results": "Sin resultados",
  "Command palette": "Buscador",
  "Type a command or search…": "Escribe para buscar…",
  "Navigate with ↑ ↓": "Navega con ↑ ↓",
  Select: "Seleccionar",
  Search: "Buscar",
  "Choose a file to upload": "Elige un archivo para subir",
  "Upload a file": "Subir un archivo",
  Upload: "Subir",
  Theme: "Tema",
  "Use light mode": "Usar modo claro",
  "Use dark mode": "Usar modo oscuro",
  "Light mode": "Modo claro",
  "Dark mode": "Modo oscuro",
};
const translate = (text: string) => copy[text] ?? text;

interface QueryProviderProps {
  children: ReactNode;
  dehydratedState?: DehydratedState;
}

export function QueryProvider({
  children,
  dehydratedState,
}: QueryProviderProps) {
  const router = useRouter();
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <HydrationBoundary state={dehydratedState}>
        <RouterProvider navigate={(href) => router.push(href)}>
          <DirectionProvider locale="es-PA">
            <TemplateCopyProvider translate={translate}>
              {children}
            </TemplateCopyProvider>
          </DirectionProvider>
        </RouterProvider>
      </HydrationBoundary>
    </QueryClientProvider>
  );
}

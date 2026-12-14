import './globals.css';
import type { Metadata, Viewport } from 'next';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { Notices } from '@/components/workspace/primitives';

export const metadata: Metadata = {
  title: 'SGA — Sistema de Gestión de Accesos',
  description:
    'Gestión de solicitudes de carnés y permisos de acceso en entornos aeroportuarios.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6fb' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

/**
 * El modo oscuro pertenece sólo al espacio de trabajo privado; el login queda
 * claro. Se aplica antes del primer pintado en cargas completas; en navegación
 * cliente lo gestiona el AppShell (useWorkspaceTheme).
 */
const themeScript = `(function(){try{var s=location.pathname.split('/')[1];if(s&&s!=='login'&&localStorage.getItem('boardui:theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <QueryProvider>
          {children}
          <Notices />
        </QueryProvider>
      </body>
    </html>
  );
}

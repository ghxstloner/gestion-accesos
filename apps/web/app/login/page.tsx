import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import {
  RiFileShield2Line,
  RiHistoryLine,
  RiIdCardLine,
  RiShieldCheckLine,
} from '@remixicon/react';

import { LoginForm } from '@/components/auth/LoginForm';
import { SgaLogo } from '@/components/brand/SgaLogo';

export const metadata: Metadata = {
  title: 'Iniciar sesión — SGA',
  description:
    'Acceso institucional al Sistema de Gestión de Accesos del Aeropuerto Internacional de Tocumen.',
};

const enter = (i: number) => ({ '--i': i }) as CSSProperties;

const CAPABILITIES = [
  {
    icon: RiFileShield2Line,
    title: 'Revisión documental trazable',
    text: 'Solicitudes, certificados y exámenes validados por etapas.',
  },
  {
    icon: RiIdCardLine,
    title: 'Emisión y custodia de carnés',
    text: 'Permanentes y temporales, con formulario oficial en PDF.',
  },
  {
    icon: RiHistoryLine,
    title: 'Auditoría de cada acción',
    text: 'Quién hizo qué y cuándo, exportable a Excel.',
  },
] as const;

/**
 * Acceso SGA: panel institucional (fotografía de Ciudad de Panamá bajo un velo
 * grafito-azul) y formulario sobrio a la derecha.
 */
export default function LoginPage() {
  return (
    <main className="auth-page relative isolate grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] dark:bg-background-full">
      {/* Panel institucional (escritorio). */}
      <section
        aria-hidden
        className="relative hidden overflow-hidden bg-[#0b0d12] text-white lg:flex lg:flex-col"
      >
        <Image
          src="/panama.jpg"
          alt=""
          fill
          priority
          sizes="55vw"
          className="lp-hero-photo object-cover object-[30%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(9_11_17/0.72)_0%,rgb(9_11_17/0.55)_38%,rgb(9_11_17/0.94)_78%,#090b11_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_0%_100%,rgb(30_91_255/0.35),transparent_70%)]" />
        <div className="auth-grid absolute inset-0 opacity-[0.05]" />

        <div className="relative flex flex-1 flex-col justify-between p-12 xl:p-14">
          <div className="lp-enter flex items-center justify-between" style={enter(0)}>
            <SgaLogo size={44} variant="glass" tone="inverse" />
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-caption-1-semibold tracking-[0.08em] text-white/80 uppercase backdrop-blur">
              Uso institucional
            </span>
          </div>

          <div className="flex max-w-xl flex-col gap-8">
            <div className="flex flex-col gap-4">
              <span
                className="lp-enter text-caption-1-semibold tracking-[0.16em] text-accent-300 uppercase"
                style={enter(1)}
              >
                Aeropuerto Internacional de Tocumen
              </span>
              <h2
                className="lp-enter m-0 text-[2.6rem] leading-[1.08] font-bold tracking-[-0.03em] text-white"
                style={enter(2)}
              >
                Gestión de accesos aeroportuarios, de la solicitud al carné.
              </h2>
              <p className="lp-enter m-0 max-w-lg text-body-regular text-white/70" style={enter(3)}>
                Una sola plataforma para solicitantes, receptores, jefatura y emisión, con cada
                decisión registrada.
              </p>
            </div>

            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {CAPABILITIES.map(({ icon: Icon, title, text }, i) => (
                <li
                  key={title}
                  className="lp-enter flex items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md"
                  style={enter(4 + i)}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-500/20 ring-1 ring-accent-400/30">
                    <Icon className="size-5 text-accent-300" />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-body-semibold text-white">{title}</span>
                    <span className="text-body-2-regular text-white/60">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="lp-fade-in flex items-center justify-between border-t border-white/10 pt-6 text-caption-1-medium text-white/50"
            style={enter(8)}
          >
            <span>Gerencia de Protección y Seguridad Aeroportuaria</span>
            <span>Ciudad de Panamá</span>
          </div>
        </div>
      </section>

      {/* Formulario. */}
      <section className="relative flex min-h-dvh flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <SgaLogo size={36} className="lg:hidden" />
          <span className="flex items-center gap-1.5 text-caption-1-medium text-text-tertiary">
            <span className="size-1.5 rounded-full bg-green-500" aria-hidden />
            Conexión segura
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-center py-10">
          <div className="mx-auto w-full max-w-[420px]">
            <LoginForm />

            <div
              className="lp-enter mt-8 flex items-start gap-3 rounded-xl border border-border-button-default bg-background-secondary-default p-4"
              style={enter(7)}
            >
              <RiShieldCheckLine className="mt-0.5 size-5 shrink-0 text-accent-500" aria-hidden />
              <p className="m-0 text-body-2-regular text-text-secondary">
                Sistema de uso exclusivo para personal y empresas autorizadas. Toda la actividad
                queda registrada y auditada.
              </p>
            </div>
          </div>
        </div>

        <footer
          className="lp-fade-in flex flex-col items-center justify-between gap-3 border-t border-separator-border pt-6 sm:flex-row"
          style={enter(9)}
        >
          <Image
            src="/tocumen.png"
            alt="Aeropuerto Internacional de Tocumen, S.A."
            width={1538}
            height={778}
            className="h-7 w-auto dark:opacity-80 dark:brightness-0 dark:invert"
          />
          <span className="text-center text-caption-1-medium text-text-tertiary sm:text-end">
            &copy; {new Date().getFullYear()} Aeropuerto Internacional de Tocumen, S.A.
            <br className="sm:hidden" />
            <span className="hidden sm:inline"> · </span>
            Desarrollado por Amaxonia
          </span>
        </footer>
      </section>
    </main>
  );
}

import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { RiCheckboxCircleFill, RiShieldCheckLine, RiUser3Fill } from '@remixicon/react';

import { LoginForm } from '@/components/auth/LoginForm';
import { SgaLogo, SgaMark } from '@/components/brand/SgaLogo';

export const metadata: Metadata = {
  title: 'Iniciar sesión — SGA',
  description:
    'Acceso institucional al Sistema de Gestión de Accesos del Aeropuerto Internacional de Tocumen.',
};

const enter = (i: number) => ({ '--i': i }) as CSSProperties;

/** Patrón fijo tipo código QR (decorativo) para la credencial de muestra. */
const QR = [
  '1110111',
  '1010101',
  '1110111',
  '0001000',
  '1101011',
  '0110110',
  '1011101',
];

/**
 * Credencial de acceso ilustrativa: tarjeta de vidrio que flota mientras un
 * haz de escaneo la recorre y aparece la confirmación "Acceso verificado".
 * Puramente decorativa (aria-hidden); movimiento sólo en CSS (globals.css).
 */
function CredentialVisual() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[360px]">
      {/* Tarjeta trasera: da profundidad a la pila. */}
      <div className="absolute inset-0 translate-x-5 translate-y-4 rotate-[5deg] rounded-[26px] bg-white/8 ring-1 ring-white/15" />
      <div className="sga-credential relative aspect-[1.586] overflow-hidden rounded-[26px] bg-white/14 p-5 shadow-[0_30px_60px_-20px_rgb(2_10_50/0.6),inset_0_1px_0_rgb(255_255_255/0.35)] ring-1 ring-white/25 backdrop-blur-xl">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_0%_0%,rgb(255_255_255/0.28),transparent_60%)]" />
        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <SgaMark size={26} variant="glass" />
              <span className="text-caption-1-semibold tracking-[0.12em] text-white/90 uppercase">
                Carné de acceso
              </span>
            </span>
            <span className="rounded-full bg-white/18 px-2 py-0.5 text-caption-2-semibold text-white/90 ring-1 ring-white/20">
              Zonas A · B
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="grid size-16 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/25">
              <RiUser3Fill className="size-9 text-white/75" />
            </span>
            <span className="flex flex-1 flex-col gap-2">
              <span className="h-2.5 w-36 rounded-full bg-white/70" />
              <span className="h-2 w-24 rounded-full bg-white/35" />
              <span className="h-2 w-28 rounded-full bg-white/25" />
            </span>
          </div>

          <div className="flex items-end justify-between">
            <span className="flex flex-col gap-1">
              <span className="text-caption-2-semibold tracking-[0.1em] text-white/60 uppercase">
                Vigencia
              </span>
              <span className="h-2 w-20 rounded-full bg-white/45" />
            </span>
            <span className="grid grid-cols-7 gap-[2px] rounded-md bg-white p-1.5">
              {QR.flatMap((row, r) =>
                row
                  .split('')
                  .map((c, k) => (
                    <span
                      key={`${r}-${k}`}
                      className={c === '1' ? 'size-[5px] rounded-[1px] bg-accent-800' : 'size-[5px]'}
                    />
                  )),
              )}
            </span>
          </div>
        </div>

        {/* Haz de escaneo. */}
        <div className="sga-scan pointer-events-none absolute inset-x-0 top-0 h-[10%]">
          <div className="h-full bg-linear-to-b from-transparent via-sky-200/25 to-sky-100/60" />
          <div className="h-px bg-white shadow-[0_0_12px_2px_rgb(186_230_253/0.9)]" />
        </div>
      </div>

      <span className="sga-verified absolute -end-3 -bottom-4 flex items-center gap-1.5 rounded-full bg-white py-1.5 ps-1.5 pe-3 text-caption-1-semibold text-neutral-900 shadow-[0_12px_30px_-10px_rgb(2_10_50/0.55)]">
        <RiCheckboxCircleFill className="size-5 text-green-500" />
        Acceso verificado
      </span>
    </div>
  );
}

/**
 * Acceso SGA: panel azul con la credencial animada (escritorio) y formulario
 * blanco y limpio con la marca SGA. El cliente (Tocumen) queda como crédito.
 */
export default function LoginPage() {
  return (
    <main className="sga-login relative isolate grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Panel de marca (escritorio). */}
      <section
        aria-hidden
        className="sga-sidebar relative m-3 hidden flex-col justify-between overflow-hidden rounded-[32px] p-10 lg:flex"
      >
        <div className="sga-dots pointer-events-none absolute inset-0 opacity-60" />
        <div className="sga-aurora pointer-events-none absolute inset-0 overflow-hidden">
          <span className="sga-aurora-a -start-24 -top-24 size-[26rem] bg-sky-300/30" />
          <span className="sga-aurora-b -end-32 top-1/3 size-[24rem] bg-indigo-400/30" />
        </div>

        <div className="stagger-in relative" style={enter(0)}>
          <SgaLogo size={40} variant="glass" tone="inverse" />
        </div>

        <div className="relative px-6 py-12">
          <CredentialVisual />
        </div>

        <div className="relative flex flex-col gap-3">
          <h2
            className="stagger-in m-0 max-w-md text-title-1-semibold tracking-[-0.025em] text-white"
            style={enter(3)}
          >
            Cada acceso, verificado.
          </h2>
          <p className="stagger-in max-w-md text-body-regular text-white/75" style={enter(4)}>
            Solicitudes, revisión documental y emisión de carnés del aeropuerto en un solo
            flujo trazable.
          </p>
        </div>
      </section>

      {/* Formulario. */}
      <section className="relative flex min-h-dvh flex-col overflow-hidden px-5 py-8 sm:px-10">
        <div aria-hidden className="sga-aurora pointer-events-none absolute inset-0 -z-10">
          <span className="sga-aurora-a -end-40 -top-40 size-[30rem] bg-accent-200/45" />
          <span className="sga-aurora-c -start-40 bottom-0 size-[26rem] bg-sky-200/35 lg:opacity-0" />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="w-full max-w-[400px]">
            <div className="mb-8 flex flex-col items-center gap-5 text-center">
              <span className="relative grid place-items-center">
                <span
                  aria-hidden
                  className="sga-ring absolute inset-0 rounded-[18px] ring-2 ring-accent-400/60"
                />
                <span className="sga-mark-enter drop-shadow-[0_12px_24px_rgb(30_91_255/0.35)]">
                  <SgaMark size={64} title="SGA — Sistema de Gestión de Accesos" />
                </span>
              </span>
            </div>
            <LoginForm />
          </div>
        </div>

        <footer
          className="stagger-in mt-10 flex flex-col items-center gap-3 text-center"
          style={enter(8)}
        >
          <span className="flex items-center gap-1.5 text-caption-1-medium text-text-tertiary">
            <RiShieldCheckLine className="size-4 text-accent-500" aria-hidden />
            Acceso restringido a personal autorizado. Toda actividad queda auditada.
          </span>
          <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-caption-2-medium text-text-tertiary">
            <Image
              src="/tocumen.png"
              alt="Aeropuerto Internacional de Tocumen, S.A."
              width={1538}
              height={778}
              className="h-6 w-auto opacity-80 grayscale-[35%]"
            />
            <span>
              &copy; {new Date().getFullYear()} Aeropuerto Internacional de Tocumen, S.A. · Hecho
              por Amaxonia
            </span>
          </span>
        </footer>
      </section>
    </main>
  );
}

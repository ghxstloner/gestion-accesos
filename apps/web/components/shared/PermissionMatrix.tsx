'use client';

import { RiAddLine, RiCheckLine, RiLockPasswordLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { cx } from '@/utils/cx';
import type { Role } from '@/lib/types';

export const PERMISSION_CATALOG = [
  ['companies.read', 'Ver empresas'], ['companies.manage', 'Administrar empresas'],
  ['users.read', 'Ver usuarios'], ['users.manage', 'Administrar usuarios'],
  ['signers.read', 'Ver firmantes'], ['signers.manage', 'Administrar firmantes'],
  ['catalogs.read', 'Ver catálogos'], ['catalogs.manage', 'Administrar catálogos'],
  ['requests.create', 'Crear solicitudes'], ['requests.read.own', 'Ver solicitudes propias'],
  ['requests.read.company', 'Ver solicitudes de empresa'], ['requests.read.all', 'Ver todas las solicitudes'],
  ['requests.submit', 'Enviar solicitudes'], ['requests.review', 'Revisar solicitudes'],
  ['requests.approve', 'Aprobar solicitudes'], ['requests.reject', 'Rechazar solicitudes'],
  ['requests.return', 'Devolver solicitudes'], ['issuance.read', 'Ver emisión'],
  ['issuance.manage', 'Gestionar emisión'], ['audit.read', 'Ver auditoría'], ['settings.manage', 'Administrar configuración'],
] as const;

const ALL = PERMISSION_CATALOG.map(([code]) => code);
export const ROLE_PERMISSION_CODES: Record<Role, readonly string[]> = {
  ADMIN_GENERAL: ALL,
  ADMIN_EMPRESA: ['companies.read','users.read','users.manage','signers.read','signers.manage','catalogs.read','requests.create','requests.read.company','requests.submit','requests.review','requests.return','issuance.read'],
  SOLICITANTE: ['companies.read','signers.read','catalogs.read','requests.create','requests.read.own','requests.submit'],
  REVISOR: ['companies.read','users.read','signers.read','catalogs.read','requests.read.all','requests.review','requests.return'],
  JEFE_DOCUMENTOS: ['companies.read','users.read','signers.read','catalogs.read','requests.read.all','requests.review','requests.approve','requests.reject','requests.return','issuance.read'],
  EMISOR_CARNE: ['companies.read','catalogs.read','issuance.read','issuance.manage','requests.read.all'],
};

export function PermissionMatrix({ role, additional, onChange }: { role: Role; additional: string[]; onChange: (permissions: string[]) => void }) {
  const inherited = new Set(ROLE_PERMISSION_CODES[role]);
  const toggle = (code: string) => onChange(additional.includes(code) ? additional.filter((item) => item !== code) : [...additional, code]);
  const activeCount = inherited.size + additional.filter((p) => !inherited.has(p)).length;
  return (
    <section className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
      <header className="flex items-center justify-between gap-3 border-b border-separator-border px-5 py-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-headline-semibold text-text-primary">Permisos efectivos</p>
          <p className="text-body-2-regular text-text-tertiary">Los incluidos por el rol están protegidos.</p>
        </div>
        <Chip variant="caption" color="blue" className="shrink-0 tabular-nums">
          {activeCount} activos
        </Chip>
      </header>
      <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {PERMISSION_CATALOG.map(([code, label]) => {
          const locked = inherited.has(code);
          const checked = locked || additional.includes(code);
          return (
            <Checkbox
              key={code}
              isSelected={checked}
              isDisabled={locked}
              onChange={() => !locked && toggle(code)}
              className={cx(
                'min-h-14 w-full gap-3 rounded-2xl border px-3 py-2 transition-colors duration-150 [&>span:last-child]:min-w-0 [&>span:last-child]:flex-1',
                locked
                  ? 'border-transparent bg-background-secondary-default'
                  : 'border-border-button-default bg-background-primary-default hover:border-border-button-hover hover:bg-background-secondary-hover',
              )}
            >
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body-2-medium text-text-primary">{label}</span>
                  <span className="truncate text-caption-1-regular text-text-tertiary">{code}</span>
                </span>
                {locked ? (
                  <RiLockPasswordLine className="size-4 shrink-0 text-foreground-icon-tertiary" aria-label="Incluido por el rol" />
                ) : checked ? (
                  <RiCheckLine className="size-4 shrink-0 text-status-lime-text" aria-hidden />
                ) : (
                  <RiAddLine className="size-4 shrink-0 text-foreground-icon-quaternary" aria-hidden />
                )}
              </span>
            </Checkbox>
          );
        })}
      </div>
    </section>
  );
}

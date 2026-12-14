'use client';

import {
  RiIdCardLine as IdCard,
  RiBuilding2Line as Building2,
  RiMapPinLine as MapPin,
  RiCalendarLine as Calendar,
  RiShieldCrossLine as ShieldAlert,
  RiUserLine as User,
} from '@remixicon/react';
import { Modal, ModalBody, ModalHeader } from '@/components/base/modal/modal';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ZONE_COLOR_META, formatDate } from '@/lib/constants';
import type { AccessRequest, RequestParticipantView } from '@/lib/types';

export interface CredentialViewProps {
  request: AccessRequest;
  /** Primary participant whose snapshot data appears on the card. */
  person?: RequestParticipantView;
  /** Trade name of the requesting company. */
  companyName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Visual rendering of an issued credential (carné). Opens in a BoardUI Modal so it
 * can be reused from the request detail page and the issuance list. When the
 * credential hasn't been generated yet (status < LISTA_PARA_ENTREGA) the
 * number is hidden and a helpful notice is shown.
 */
export function CredentialView({
  request,
  person,
  companyName,
  open,
  onOpenChange,
}: CredentialViewProps) {
  const cardNumber = request.issuance?.cardNumber;
  const isReady =
    request.status === 'LISTA_PARA_ENTREGA' ||
    request.status === 'ENTREGADA' ||
    !!cardNumber;

  const fullName = person?.fullName || '—';
  const idNumber = person?.identification || '—';
  const position = person?.position || '—';
  const isEmergency = person?.personalEmergency ?? false;
  const typeLabel = REQUEST_TYPE_LABELS[request.type] ?? request.type;

  return (
    <Modal isOpen={open} onOpenChange={onOpenChange} size="md">
      <ModalHeader
        icon={IdCard}
        title={`Credencial ${cardNumber ?? ''}`.trim()}
        description="Vista de la credencial generada para esta solicitud."
        closeLabel="Cerrar"
      />
      <ModalBody className="pb-1">
        {!isReady ? (
          <div className="rounded-3xl border border-dashed border-border-button-default px-6 py-10 text-center">
            <p className="text-body-regular text-text-tertiary">
              La credencial aún no ha sido generada. Estará disponible cuando la
              solicitud pase a estado <strong className="text-text-primary">Lista para entrega</strong>.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* The credential paper */}
            <div className="overflow-hidden rounded-xl border border-brand-200 bg-gradient-to-br from-brand-50 to-white shadow-sm">
              <div className="flex items-center justify-between bg-brand-700 px-4 py-3 text-white">
                <div>
                  <p className="text-[10px] uppercase tracking-wider opacity-80">
                    Amaxonia · Sistema de Gestión de Accesos
                  </p>
                  <p className="text-sm font-semibold">{typeLabel}</p>
                </div>
                {isEmergency && (
                  <span className="flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-[10px] font-semibold text-warning-foreground">
                    <ShieldAlert className="h-3 w-3" />Emergencia
                  </span>
                )}
              </div>
              <div className="flex gap-4 p-4">
                {/* Photo placeholder avatar */}
                <div className="flex h-20 w-16 flex-shrink-0 items-center justify-center rounded-md bg-brand-100 text-lg font-bold text-brand-700">
                  {person?.fullName
                    ? person.fullName
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((s) => s[0] ?? '')
                        .join('')
                        .toUpperCase() || '?'
                    : '?'}
                </div>
                <div className="flex-1 space-y-1 text-sm">
                  <CredentialRow icon={User} label="Nombre" value={fullName} />
                  <CredentialRow icon={IdCard} label="Identificación" value={idNumber} />
                  <CredentialRow icon={Building2} label="Cargo" value={position} />
                  <CredentialRow
                    icon={Building2}
                    label="Empresa"
                    value={companyName ?? '—'}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-px bg-border">
                <CredentialMeta
                  label="N° Credencial"
                  value={cardNumber ?? '—'}
                />
                <CredentialMeta
                  label="Emisión"
                  value={request.issuance?.readyAt ? formatDate(request.issuance.readyAt) : '—'}
                />
                <CredentialMeta
                  label="Vigencia desde"
                  value={request.startDate ? formatDate(request.startDate) : '—'}
                />
                <CredentialMeta
                  label="Vigencia hasta"
                  value={request.endDate ? formatDate(request.endDate) : '—'}
                />
              </div>
            </div>

            {/* Zones summary */}
            <div className="flex flex-col gap-2">
              <p className="text-caption-1-semibold tracking-wide text-text-tertiary uppercase">
                Zonas autorizadas
              </p>
              {request.zones.length === 0 ? (
                <p className="text-body-2-regular text-text-tertiary">Sin zonas definidas.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {request.zones.map((z) => {
                    const meta = ZONE_COLOR_META[z.zoneColor];
                    return (
                      <span
                        key={`${z.zoneColor}-${z.areaCode}`}
                        className="inline-flex items-center rounded-md border px-1.5 py-1 text-caption-1-medium"
                        style={{
                          backgroundColor: meta?.soft,
                          color: meta?.hex,
                          borderColor: `${meta?.hex}40`,
                        }}
                      >
                        {meta?.label} · {z.areaCode}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Status footer */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-background-secondary-default px-4 py-3">
              <span className="flex items-center gap-1.5 text-body-2-medium text-text-secondary">
                <Calendar className="size-4 text-foreground-icon-secondary" aria-hidden />
                {request.issuance?.deliveredAt
                  ? `Entregada el ${formatDate(request.issuance.deliveredAt)}`
                  : 'Pendiente de entrega'}
              </span>
              <StatusBadge status={request.status} />
            </div>

            <p className="flex items-center gap-1.5 text-caption-1-regular text-text-tertiary">
              <MapPin className="size-3.5" aria-hidden />
              Vista previa digital — la validez depende del estado registrado en el sistema.
            </p>
          </div>
        )}
      </ModalBody>
    </Modal>
  );
}

const REQUEST_TYPE_LABELS: Record<AccessRequest['type'], string> = {
  CARNE_PERMANENTE: 'Carné permanente',
  PERMISO_PERSONA: 'Permiso persona',
  PERMISO_VEHICULO: 'Permiso vehículo',
  PERMISO_HERRAMIENTA: 'Permiso herramienta',
};

function CredentialRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-baseline gap-1.5">
      <Icon className="h-3.5 w-3.5 flex-shrink-0 text-text-muted" />
      <span className="text-text-muted">{label}:</span>
      <span className="font-medium text-text-primary">{value}</span>
    </div>
  );
}

function CredentialMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface p-2">
      <p className="text-[10px] uppercase tracking-wide text-text-muted">{label}</p>
      <p className="text-sm font-semibold text-text-primary">{value}</p>
    </div>
  );
}

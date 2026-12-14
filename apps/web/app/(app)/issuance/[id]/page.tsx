'use client';

import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  RiArrowLeftLine,
  RiIdCardLine,
  RiPrinterLine,
  RiRefreshLine,
  RiRecycleLine,
  RiShieldCrossLine,
  RiForbidLine,
  RiFileList3Line,
  RiCameraLine,
  RiHistoryLine,
  RiSettings3Line,
  RiImageLine,
} from '@remixicon/react';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageSkeleton } from '@/components/shared/LoadingSkeletons';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/base/buttons/button';
import { Chip } from '@/components/base/badges/chip';
import { Tabs, TabList, Tab, TabPanel } from '@/components/base/tabs/tabs';
import { Input } from '@/components/ui/input';
import { Field as FormField, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { cx } from '@/utils/cx';
import {
  useAttachCredentialPhotoMutation,
  useCredentialEventsQuery,
  useCredentialQuery,
  useCredentialTransitionMutation,
  useReusablePhotoQuery,
  useReplaceCredentialMutation,
  useReuseCredentialPhotoMutation,
} from '@/hooks/api-workflow-hooks';
import { API_BASE_URL } from '@/lib/api-config';
import { useUsersQuery } from '@/hooks/api-hooks';
import { useAuthenticatedObjectUrl } from '@/lib/use-authenticated-object-url';
import { CREDENTIAL_EVENT_LABELS, CREDENTIAL_STATUS_LABELS, CREDENTIAL_TYPE_LABELS, formatDate, formatDateTime } from '@/lib/constants';
import { useActiveAccessAreas } from '@/lib/catalog-hooks';
import { MarkReadyButton } from '@/components/shared/MarkReadyButton';
import { CameraCapture } from '@/components/dashboard/CameraCapture';
import { PrintPreview } from '@/components/dashboard/PrintPreview';

const TERMINAL_STATUSES = new Set(['DELIVERED', 'REVOKED', 'EXPIRED', 'CANCELLED']);

const STATUS_CHIP: Record<string, 'yellow' | 'blue' | 'purple' | 'lime' | 'rose' | 'neutral'> = {
  PENDING_PRODUCTION: 'yellow',
  IN_PRODUCTION: 'blue',
  READY_FOR_DELIVERY: 'purple',
  DELIVERED: 'lime',
  SUSPENDED: 'yellow',
  REVOKED: 'rose',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
};

/** BoardUI card surface with a title row (reference `Panel`). */
function Panel({
  title,
  description,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        'flex min-w-0 flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs',
        className,
      )}
    >
      {title && (
        <header className="flex flex-col gap-0.5 px-5 pt-5 pb-4">
          <h2 className="m-0 text-headline-semibold text-text-primary">{title}</h2>
          {description && (
            <p className="text-body-2-regular text-text-tertiary">{description}</p>
          )}
        </header>
      )}
      <div className={cx('flex min-w-0 flex-col gap-4 px-5 pb-5', !title && 'pt-5')}>
        {children}
      </div>
    </section>
  );
}

export default function CredentialWorkspacePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const credentialId = params.id;
  const { data: credential, isLoading } = useCredentialQuery(credentialId);
  const { data: events = [] } = useCredentialEventsQuery(credentialId);
  const { data: reuseCandidate } = useReusablePhotoQuery(credentialId);

  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceForm, setReplaceForm] = useState({ reason: '', cardCode: '' });

  if (isLoading || !credential) {
    return <PageSkeleton variant="detail" />;
  }

  const isTerminal = TERMINAL_STATUSES.has(credential.status);
  const statusLabel = CREDENTIAL_STATUS_LABELS[credential.status] ?? credential.status;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Button
          variant="ghost"
          size="small"
          leadingIcon={RiArrowLeftLine}
          onClick={() => router.push('/issuance')}
        >
          Volver a la cola de emisión
        </Button>
      </div>
      <PageHeader
        title={`Credencial ${credential.credentialNumber}`}
        description={`Estado: ${statusLabel}`}
        actions={
          <Chip
            variant="caption"
            color={STATUS_CHIP[credential.status] ?? 'neutral'}
            data-status={credential.status}
          >
            {statusLabel}
          </Chip>
        }
      />

      <Tabs defaultSelectedKey="overview" className="gap-5">
        <div className="overflow-x-auto">
          <TabList aria-label="Espacio de emisión">
            <Tab id="overview" icon={RiFileList3Line}>
              Resumen
            </Tab>
            <Tab id="photo" icon={RiCameraLine}>
              Fotografía
            </Tab>
            <Tab id="print" icon={RiPrinterLine}>
              Imprimir
            </Tab>
            <Tab id="events" icon={RiHistoryLine}>
              Eventos
            </Tab>
            <Tab id="operations" icon={RiSettings3Line}>
              Operaciones
            </Tab>
          </TabList>
        </div>

        <TabPanel id="overview">
          <OverviewPanel credential={credential} />
        </TabPanel>

        <TabPanel id="photo">
          <PhotoPanel credential={credential} reuseCandidate={reuseCandidate} />
        </TabPanel>

        <TabPanel id="print">
          <PrintPreview credentialId={credential.id} />
        </TabPanel>

        <TabPanel id="events">
          <EventsPanel events={events} />
        </TabPanel>

        <TabPanel id="operations">
          <OperationsPanel
            credential={credential}
            isTerminal={isTerminal}
            onOpenReplace={() => setReplaceOpen(true)}
          />
        </TabPanel>
      </Tabs>

      <ReplaceDialog
        open={replaceOpen}
        onOpenChange={setReplaceOpen}
        form={replaceForm}
        setForm={setReplaceForm}
        credentialId={credential.id}
      />
    </div>
  );
}

function DetailItem({
  label,
  value,
  wide,
}: {
  label: string;
  value: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cx(
        'flex min-w-0 flex-col gap-0.5 rounded-2xl bg-background-secondary-default px-4 py-3',
        wide && 'md:col-span-2',
      )}
    >
      <dt className="text-body-2-medium text-text-tertiary">{label}</dt>
      <dd className="m-0 text-body-regular break-words text-text-primary">{value || '—'}</dd>
    </div>
  );
}

function OverviewPanel({
  credential,
}: {
  credential: {
    credentialNumber: string;
    cardCode?: string | null;
    holderName?: string | null;
    credentialType: string;
    status: string;
    issuedAt: string | null;
    expiresAt: string | null;
    producedAt: string | null;
    readyAt: string | null;
    deliveredAt: string | null;
    pickupScheduledAt?: string | null;
    pickupLocation?: string | null;
    observations?: string | null;
    authorizedZones?: string[] | null;
  };
}) {
  // authorizedZones holds ACCESS_AREA catalog ids; show the area code + name.
  const accessAreas = useActiveAccessAreas();
  const zoneLabel = (id: string) => {
    const area = accessAreas.find((item) => item.id === id);
    return area ? `${area.code} — ${area.label}` : id;
  };
  return (
    <Panel title="Resumen de la credencial">
      <dl className="m-0 grid grid-cols-1 gap-2 md:grid-cols-2">
        <DetailItem label="N° de credencial" value={credential.credentialNumber} />
        <DetailItem label="Código de tarjeta" value={credential.cardCode} />
        <DetailItem label="Titular" value={credential.holderName} />
        <DetailItem
          label="Tipo"
          value={CREDENTIAL_TYPE_LABELS[credential.credentialType] ?? credential.credentialType}
        />
        <DetailItem label="Emisión" value={formatDateTime(credential.issuedAt)} />
        <DetailItem label="Vencimiento" value={formatDate(credential.expiresAt)} />
        <DetailItem label="Producción" value={formatDateTime(credential.producedAt)} />
        <DetailItem label="Lista para entrega" value={formatDateTime(credential.readyAt)} />
        <DetailItem
          label="Retiro asignado"
          value={
            credential.pickupScheduledAt
              ? `${formatDate(credential.pickupScheduledAt)} — ${credential.pickupLocation ?? 'Ventanilla 3'}`
              : null
          }
        />
        <DetailItem label="Entrega" value={formatDateTime(credential.deliveredAt)} />
        <DetailItem
          label="Estado"
          value={CREDENTIAL_STATUS_LABELS[credential.status] ?? credential.status}
        />
        <DetailItem
          wide
          label="Zonas autorizadas"
          value={
            credential.authorizedZones && credential.authorizedZones.length ? (
              <ul className="m-0 flex list-disc flex-col gap-1 ps-5">
                {credential.authorizedZones.map((zone) => (
                  <li key={zone}>{zoneLabel(zone)}</li>
                ))}
              </ul>
            ) : null
          }
        />
        <DetailItem wide label="Observaciones" value={credential.observations} />
      </dl>
    </Panel>
  );
}

function PhotoPanel({
  credential,
  reuseCandidate,
}: {
  credential: { id: string; photoFileId?: string | null };
  reuseCandidate: { credentialId: string; fileId: string; capturedAt: string } | null | undefined;
}) {
  const attachPhoto = useAttachCredentialPhotoMutation(credential.id);
  const reusePhoto = useReuseCredentialPhotoMutation(credential.id);

  const handleCapture = async (file: Blob, source: 'CAPTURED' | 'UPLOADED') => {
    await attachPhoto.mutateAsync({ file, source });
    toast({
      title: 'Fotografía adjuntada',
      description:
        source === 'CAPTURED'
          ? 'Captura de cámara guardada.'
          : 'Archivo subido correctamente.',
    });
  };

  const handleReuse = async () => {
    await reusePhoto.mutateAsync();
    toast({ title: 'Fotografía reutilizada' });
  };

  // The photo endpoint requires the Bearer token; load it as an object URL.
  // The file id in the query busts the cache when a new photo is attached.
  const currentPhoto = useAuthenticatedObjectUrl(
    credential.photoFileId
      ? `${API_BASE_URL}/credentials/${credential.id}/photo-file?v=${credential.photoFileId}`
      : null,
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <Panel title="Capturar / Subir fotografía">
        <CameraCapture
          onCapture={handleCapture}
          disabled={attachPhoto.isPending}
          existingPreviewUrl={currentPhoto ?? undefined}
        />
      </Panel>
      <div className="flex min-w-0 flex-col gap-6">
        <Panel title="Reutilizar foto anterior">
          {reuseCandidate ? (
            <div className="flex flex-col items-start gap-3 rounded-2xl bg-background-secondary-default px-4 py-3">
              <p className="text-body-regular text-text-secondary">
                Existe una fotografía capturada el{' '}
                <strong className="text-body-medium text-text-primary">
                  {formatDateTime(reuseCandidate.capturedAt)}
                </strong>{' '}
                en la credencial{' '}
                <code className="rounded-md bg-background-tertiary-default px-1 text-body-2-medium text-text-primary">
                  {reuseCandidate.credentialId}
                </code>
                .
              </p>
              <Button
                size="small"
                variant="secondary"
                leadingIcon={RiRecycleLine}
                onClick={handleReuse}
                disabled={reusePhoto.isPending}
              >
                Reutilizar
              </Button>
            </div>
          ) : (
            <p className="text-body-regular text-text-tertiary">
              No hay fotografía previa reutilizable para este titular.
            </p>
          )}
        </Panel>
        <Panel title="Foto actual">
          {currentPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentPhoto}
              alt="Foto actual"
              className="h-48 w-fit rounded-2xl border border-border-button-default object-cover"
            />
          ) : (
            <EmptyState
              icon={RiImageLine}
              title="Sin fotografía"
              description="Aún no se ha adjuntado ninguna fotografía."
            />
          )}
        </Panel>
      </div>
    </div>
  );
}

function EventsPanel({
  events,
}: {
  events: {
    id: string;
    eventType: string;
    fromStatus: string | null;
    toStatus: string | null;
    actorUserId: string | null;
    comment: string | null;
    occurredAt: string;
  }[];
}) {
  const { data: users = [] } = useUsersQuery();
  const status = (code: string | null) =>
    code ? (CREDENTIAL_STATUS_LABELS[code] ?? code) : '—';
  const actor = (id: string | null) => {
    if (!id) return 'Sistema';
    const user = users.find((item) => item.id === id);
    return user ? `${user.firstName} ${user.lastName}` : 'Personal de accesos';
  };
  if (!events.length) {
    return (
      <EmptyState
        icon={RiHistoryLine}
        title="Sin eventos"
        description="Esta credencial todavía no registra eventos."
      />
    );
  }
  return (
    <Panel title="Eventos de la credencial">
      <ol className="m-0 flex list-none flex-col p-0">
        {events.map((event, i) => (
          <li key={event.id} className="relative flex gap-3 pb-4 last:pb-0">
            {i < events.length - 1 && (
              <span
                aria-hidden
                className="absolute start-[5px] top-4 bottom-0 w-px bg-separator-border"
              />
            )}
            <span
              aria-hidden
              className="mt-1.5 size-2.5 shrink-0 rounded-full bg-accent-500 ring-2 ring-background-primary-default"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-body-medium text-text-primary">
                  {CREDENTIAL_EVENT_LABELS[event.eventType] ?? event.eventType}
                </span>
                <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                  {formatDateTime(event.occurredAt)}
                </span>
              </div>
              <p className="text-body-2-regular text-text-tertiary">
                {status(event.fromStatus)} → {status(event.toStatus)} · por{' '}
                {actor(event.actorUserId)}
              </p>
              {event.comment && (
                <p className="text-body-2-regular text-text-secondary">{event.comment}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function OperationsPanel({
  credential,
  isTerminal,
  onOpenReplace,
}: {
  credential: { id: string; status: string };
  isTerminal: boolean;
  onOpenReplace: () => void;
}) {
  const transition = useCredentialTransitionMutation(credential.id);
  const run = (
    action: 'start_production' | 'suspend' | 'revoke' | 'cancel' | 'reactivate',
    label: string,
  ) =>
    transition.mutate(
      { transition: action },
      { onSuccess: () => toast({ title: label }) },
    );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <Panel title="Transiciones de producción">
        <div className="flex flex-wrap gap-2">
          <Button
            size="small"
            leadingIcon={RiIdCardLine}
            onClick={() => run('start_production', 'Producción iniciada')}
            disabled={transition.isPending || credential.status !== 'PENDING_PRODUCTION'}
          >
            Iniciar producción
          </Button>
          <MarkReadyButton
            credentialId={credential.id}
            disabled={transition.isPending || credential.status !== 'IN_PRODUCTION'}
          />
          {credential.status === 'SUSPENDED' && (
            <Button
              size="small"
              variant="secondary"
              leadingIcon={RiRefreshLine}
              onClick={() => run('reactivate', 'Reactivada')}
              disabled={transition.isPending}
            >
              Reactivar
            </Button>
          )}
        </div>
      </Panel>
      <Panel title="Acciones disciplinarias / reposición">
        <div className="flex flex-wrap gap-2">
          <Button
            size="small"
            variant="secondary"
            leadingIcon={RiShieldCrossLine}
            onClick={() => run('suspend', 'Credencial suspendida')}
            disabled={transition.isPending || credential.status === 'SUSPENDED' || isTerminal}
          >
            Suspender
          </Button>
          <Button
            size="small"
            variant="danger"
            leadingIcon={RiForbidLine}
            onClick={() => run('revoke', 'Credencial revocada')}
            disabled={
              transition.isPending ||
              credential.status === 'REVOKED' ||
              credential.status === 'CANCELLED'
            }
          >
            Revocar
          </Button>
          <Button
            size="small"
            variant="ghost"
            onClick={() => run('cancel', 'Credencial cancelada')}
            disabled={
              transition.isPending ||
              credential.status === 'CANCELLED' ||
              isTerminal
            }
          >
            Cancelar
          </Button>
          <Button
            size="small"
            variant="secondary"
            leadingIcon={RiPrinterLine}
            onClick={onOpenReplace}
            disabled={transition.isPending || isTerminal}
          >
            Reponer
          </Button>
        </div>
      </Panel>
    </div>
  );
}

function ReplaceDialog({
  open,
  onOpenChange,
  form,
  setForm,
  credentialId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: { reason: string; cardCode: string };
  setForm: Dispatch<SetStateAction<{ reason: string; cardCode: string }>>;
  credentialId: string;
}) {
  const replace = useReplaceCredentialMutation(credentialId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reponer credencial</DialogTitle>
          <DialogDescription>
            La credencial actual será revocada y se creará una nueva con un número
            correlativo. La fotografía se mantendrá automáticamente.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <FormField>
            <FieldLabel htmlFor="replace-reason">Motivo *</FieldLabel>
            <Textarea
              id="replace-reason"
              value={form.reason}
              onChange={(e) =>
                setForm((value) => ({ ...value, reason: e.target.value }))
              }
              placeholder="Pérdida, robo, daño físico..."
            />
          </FormField>
          <FormField>
            <FieldLabel htmlFor="replace-card-code">
              Código de nueva tarjeta (opcional)
            </FieldLabel>
            <Input
              id="replace-card-code"
              value={form.cardCode}
              onChange={(e) =>
                setForm((value) => ({ ...value, cardCode: e.target.value }))
              }
            />
          </FormField>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!form.reason.trim() || replace.isPending}
            onClick={async () => {
              try {
                await replace.mutateAsync({
                  reason: form.reason.trim(),
                  cardCode: form.cardCode.trim() || null,
                });
                toast({ title: 'Credencial repuesta' });
                onOpenChange(false);
                setForm({ reason: '', cardCode: '' });
              } catch (err) {
                toast({
                  title: 'Error al reponer',
                  description:
                    err instanceof Error ? err.message : undefined,
                  variant: 'destructive',
                });
              }
            }}
          >
            Confirmar reposición
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

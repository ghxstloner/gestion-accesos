'use client';

import { useState } from 'react';
import {
  RiArchiveLine,
  RiCheckboxCircleLine,
  RiTimeLine,
  RiAlertLine,
  RiInbox2Line,
} from '@remixicon/react';
import { PageHeader, StatCard } from '@/components/shared/PageHeader';
import { ExportExcelButton } from '@/components/shared/ExportExcelButton';
import { PageSkeleton } from '@/components/shared/LoadingSkeletons';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/base/buttons/button';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { Tabs, TabList, Tab, TabPanel } from '@/components/base/tabs/tabs';
import { SearchInput } from '@/components/workspace/primitives';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import {
  type CustodyResponse,
  useCustodyListQuery,
  useReturnCustodyMutation,
} from '@/hooks/api-workflow-hooks';
import { formatDateTime } from '@/lib/constants';

type CustodyTab = 'ACTIVE' | 'RETURNED' | 'OVERDUE';

export default function CustodyPage() {
  const [activeTab, setActiveTab] = useState<CustodyTab>('ACTIVE');
  const [search, setSearch] = useState('');
  const { data, isLoading } = useCustodyListQuery({
    status: activeTab,
    search: search || undefined,
  });

  if (isLoading) return <PageSkeleton variant="table" />;

  const records = data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Custodia temporal"
        description="Documentos de identidad recibidos en custodia durante la emisión de carnés temporales"
        actions={
          <ExportExcelButton
            resource="custody"
            filename="custodia.xlsx"
            params={{ status: activeTab, search }}
          />
        }
      />

      <CustodyMetrics records={records} />

      <section className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
        <Tabs
          selectedKey={activeTab}
          onSelectionChange={(key) => setActiveTab(String(key) as CustodyTab)}
          className="gap-0"
        >
          <div className="overflow-x-auto px-4 pt-2">
            <TabList aria-label="Estado de la custodia">
              <Tab id="ACTIVE">Activos</Tab>
              <Tab id="OVERDUE">Vencidos</Tab>
              <Tab id="RETURNED">Devueltos</Tab>
            </TabList>
          </div>
          <div className="flex flex-wrap items-center gap-3 p-4">
            <div className="w-full sm:w-auto sm:min-w-96">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Buscar por titular, documento o permiso temporal..."
              />
            </div>
          </div>
          <TabPanel id={activeTab}>
            <CustodyList records={records} activeStatus={activeTab} />
          </TabPanel>
        </Tabs>
      </section>
    </div>
  );
}

function CustodyMetrics({ records }: { records: CustodyResponse[] }) {
  // Compute counts across all tabs by re-fetching under each status. For
  // simplicity we only show counts for the current tab plus the global total.
  const active = records.filter((r) => r.status === 'ACTIVE').length;
  const overdue = records.filter((r) => r.status === 'OVERDUE').length;
  const returned = records.filter((r) => r.status === 'RETURNED').length;
  const total = active + overdue + returned;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Total" value={total} icon={RiArchiveLine} tone="neutral" />
      <StatCard label="Activos" value={active} icon={RiTimeLine} tone="info" />
      <StatCard label="Vencidos" value={overdue} icon={RiAlertLine} tone="warning" />
      <StatCard
        label="Devueltos"
        value={returned}
        icon={RiCheckboxCircleLine}
        tone="success"
      />
    </div>
  );
}

function CustodyList({
  records,
  activeStatus,
}: {
  records: CustodyResponse[];
  activeStatus: CustodyTab;
}) {
  if (!records.length) {
    return (
      <div className="px-4 pb-4">
        <EmptyState
          icon={RiInbox2Line}
          title={
            activeStatus === 'ACTIVE'
              ? 'Sin custodia activa'
              : activeStatus === 'OVERDUE'
                ? 'Sin custodia vencida'
                : 'Sin devoluciones registradas'
          }
        />
      </div>
    );
  }
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-separator-border border-t border-separator-border p-0">
      {records.map((record) => (
        <CustodyRow key={record.id} record={record} />
      ))}
    </ul>
  );
}

function CustodyRow({ record }: { record: CustodyResponse }) {
  const [returnOpen, setReturnOpen] = useState(false);
  const depositOpen = !record.returnTime && record.status !== 'ACTIVE';
  return (
    <li className="flex flex-col gap-2 px-4 py-3.5 transition-colors duration-150 hover:bg-background-secondary-hover">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-body-medium text-text-primary">
              {record.holderName ?? 'Titular sin nombre'}
            </p>
            <CustodyStatusBadge status={record.status} />
          </div>
          <p className="text-body-2-regular text-text-tertiary">
            Documento: {record.documentType} ·{' '}
            <code className="text-body-2-medium text-text-secondary">
              {record.documentIdentifier}
            </code>
            {record.temporaryPermitRef && (
              <>
                {' '}
                · Permiso temporal:{' '}
                <code className="text-body-2-medium text-text-secondary">
                  {record.temporaryPermitRef}
                </code>
              </>
            )}
          </p>
          <p className="text-body-2-regular text-text-tertiary">
            Recibido {formatDateTime(record.depositTime)}
            {record.expectedReturnAt && (
              <>
                {' '}· Devolución esperada:{' '}
                {formatDateTime(record.expectedReturnAt)}
              </>
            )}
          </p>
          {record.depositNotes && (
            <p className="text-body-2-regular text-text-secondary">
              Notas: {record.depositNotes}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          {!record.returnTime && (
            <Button
              size="small"
              leadingIcon={RiCheckboxCircleLine}
              onClick={() => setReturnOpen(true)}
            >
              Registrar devolución
            </Button>
          )}
        </div>
      </div>
      <ReturnDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        custodyId={record.id}
      />
      {depositOpen && (
        <p className="flex items-center gap-1.5 text-body-2-medium text-status-yellow-text">
          <RiAlertLine className="size-4 shrink-0" aria-hidden />
          Esta custodia figura activa sin fecha de devolución esperada.
        </p>
      )}
    </li>
  );
}

const CUSTODY_STATUS: Record<CustodyResponse['status'], { color: ChipColor; label: string }> = {
  ACTIVE: { color: 'blue', label: 'Activo' },
  OVERDUE: { color: 'yellow', label: 'Vencido' },
  RETURNED: { color: 'lime', label: 'Devuelto' },
};

function CustodyStatusBadge({ status }: { status: CustodyResponse['status'] }) {
  const meta = CUSTODY_STATUS[status];
  return (
    <Chip variant="caption" color={meta?.color ?? 'neutral'} data-status={status}>
      {meta?.label ?? status}
    </Chip>
  );
}

function ReturnDialog({
  open,
  onOpenChange,
  custodyId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  custodyId: string;
}) {
  const returnMutation = useReturnCustodyMutation();
  const [form, setForm] = useState({
    returnReceivedBy: '',
    returnCondition: '',
    notes: '',
  });
  const fieldId = `custody-return-${custodyId}`;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Registrar devolución</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor={`${fieldId}-receiver`}>Entregado a (nombre) *</FieldLabel>
            <Input
              id={`${fieldId}-receiver`}
              value={form.returnReceivedBy}
              onChange={(e) =>
                setForm((v) => ({ ...v, returnReceivedBy: e.target.value }))
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${fieldId}-condition`}>Estado del documento</FieldLabel>
            <Textarea
              id={`${fieldId}-condition`}
              value={form.returnCondition}
              onChange={(e) =>
                setForm((v) => ({ ...v, returnCondition: e.target.value }))
              }
              placeholder="En buen estado, con manchas, deteriorado..."
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${fieldId}-notes`}>Notas</FieldLabel>
            <Textarea
              id={`${fieldId}-notes`}
              value={form.notes}
              onChange={(e) =>
                setForm((v) => ({ ...v, notes: e.target.value }))
              }
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!form.returnReceivedBy.trim() || returnMutation.isPending}
            onClick={async () => {
              try {
                await returnMutation.mutateAsync({
                  custodyId,
                  returnReceivedBy: form.returnReceivedBy.trim(),
                  returnCondition: form.returnCondition.trim() || null,
                  notes: form.notes.trim() || null,
                });
                toast({ title: 'Devolución registrada' });
                onOpenChange(false);
                setForm({ returnReceivedBy: '', returnCondition: '', notes: '' });
              } catch (err) {
                toast({
                  title: 'Error',
                  description:
                    err instanceof Error ? err.message : undefined,
                  variant: 'destructive',
                });
              }
            }}
          >
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

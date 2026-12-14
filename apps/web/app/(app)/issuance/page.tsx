"use client";

import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  RiCheckLine,
  RiTimeLine,
  RiEyeLine,
  RiIdCardLine,
  RiInboxArchiveLine,
  RiPlayLine,
  RiSendPlaneLine,
} from "@remixicon/react";
import { PageHeader, StatCard } from "@/components/shared/PageHeader";
import { ExportExcelButton } from "@/components/shared/ExportExcelButton";
import { MarkReadyButton } from "@/components/shared/MarkReadyButton";
import { PageSkeleton } from "@/components/shared/LoadingSkeletons";
import { EmptyState } from "@/components/shared/EmptyState";
import { RequestTypeBadge } from "@/components/shared/RequestTypeBadge";
import { Button } from "@/components/base/buttons/button";
import { Tabs, TabList, Tab, TabPanel } from "@/components/base/tabs/tabs";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/workspace/select";
import { DateInput } from "@/components/workspace/date-input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCompaniesQuery } from "@/hooks/api-hooks";
import {
  type CredentialResponse,
  type RequestListItem,
  useCredentialTransitionMutation,
  useCredentialsQuery,
  useDeliverCredentialMutation,
  useIssueCredentialMutation,
  useRequestsQuery,
} from "@/hooks/api-workflow-hooks";
import { toFrontendRequestType } from "@/lib/request-mapping";
import { formatDate, formatDateTime } from "@/lib/constants";
import { toast } from "@/hooks/use-toast";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

interface IssuanceRow {
  request: RequestListItem;
  credential?: CredentialResponse;
}

const CREDENTIAL_TYPE_BY_REQUEST: Record<string, string> = {
  PERMANENT_CARD: "PERMANENT_CARD",
  TEMPORARY_PERSON: "TEMPORARY_PERSON_PASS",
  TEMPORARY_VEHICLE: "TEMPORARY_VEHICLE_PASS",
  TEMPORARY_EQUIPMENT: "TEMPORARY_EQUIPMENT_PASS",
};

export default function IssuancePage() {
  const router = useRouter();
  const [filters, setFilters] = useState({
    requestNumber: "",
    applicant: "",
    companyId: "",
    credentialType: "",
    dateFrom: "",
  });
  const { data: requestPage, isLoading: requestsLoading } = useRequestsQuery({
    pageSize: 200,
  });
  const { data: credentialPage, isLoading: credentialsLoading } =
    useCredentialsQuery();
  const { data: companies = [] } = useCompaniesQuery();
  const issueCredential = useIssueCredentialMutation();
  const deliverCredential = useDeliverCredentialMutation();
  const [delivery, setDelivery] = useState<IssuanceRow | null>(null);
  const [deliveryForm, setDeliveryForm] = useState({
    name: "",
    identification: "",
    observations: "",
  });

  const rows = useMemo(() => {
    const requests = requestPage?.items ?? [];
    const credentials = credentialPage?.items ?? [];
    return requests
      .filter(
        (request) =>
          request.status === "APPROVED" ||
          credentials.some((credential) => credential.requestId === request.id),
      )
      .map((request) => ({
        request,
        credential: credentials.find(
          (credential) => credential.requestId === request.id,
        ),
      }))
      .filter((row) => {
        // Phase 2 — client-side filters across the issuance work queue.
        if (
          filters.requestNumber &&
          !(row.request.requestNumber ?? "")
            .toLowerCase()
            .includes(filters.requestNumber.toLowerCase())
        )
          return false;
        if (
          filters.applicant &&
          !(row.credential?.holderName ?? "")
            .toLowerCase()
            .includes(filters.applicant.toLowerCase())
        )
          return false;
        if (filters.companyId && row.request.companyId !== filters.companyId)
          return false;
        if (
          filters.credentialType &&
          (row.credential?.credentialType ??
            CREDENTIAL_TYPE_BY_REQUEST[
              row.request.requestTypeCode ?? ""
            ] ?? "") !== filters.credentialType
        )
          return false;
        if (
          filters.dateFrom &&
          row.request.createdAt.slice(0, 10) < filters.dateFrom
        )
          return false;
        return true;
      });
  }, [credentialPage, requestPage, filters]);

  const pending = rows.filter(
    (row) => !row.credential || row.credential.status === "PENDING_PRODUCTION",
  );
  const production = rows.filter(
    (row) => row.credential?.status === "IN_PRODUCTION",
  );
  const ready = rows.filter(
    (row) => row.credential?.status === "READY_FOR_DELIVERY",
  );
  const delivered = rows.filter(
    (row) => row.credential?.status === "DELIVERED",
  );

  if (requestsLoading || credentialsLoading) {
    return <PageSkeleton variant="table" />;
  }

  const handleIssue = (row: IssuanceRow) => {
    const requestType = row.request.requestTypeCode ?? "";
    issueCredential.mutate(
      {
        requestId: row.request.id,
        credentialType: CREDENTIAL_TYPE_BY_REQUEST[requestType],
        expiresAt: row.request.validUntil,
      },
      { onSuccess: () => toast({ title: "Credencial creada" }) },
    );
  };

  const handleDelivery = () => {
    if (
      !delivery?.credential ||
      !deliveryForm.name.trim() ||
      !deliveryForm.identification.trim()
    ) {
      toast({
        title: "Nombre e identificación son obligatorios",
        variant: "destructive",
      });
      return;
    }
    deliverCredential.mutate(
      {
        id: delivery.credential.id,
        receivedByName: deliveryForm.name.trim(),
        receivedByIdentification: deliveryForm.identification.trim(),
        observations: deliveryForm.observations.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast({ title: "Entrega registrada" });
          setDelivery(null);
        },
      },
    );
  };

  const openRequest = (id: string) => router.push(`/requests/${id}`);
  const openCredential = (cid: string) => router.push(`/issuance/${cid}`);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Emisión de credenciales"
        description="Confección y entrega de solicitudes aprobadas"
        actions={
          <ExportExcelButton
            resource="credentials"
            filename="credenciales.xlsx"
            params={{
              search: filters.applicant,
              companyId: filters.companyId,
              credentialType: filters.credentialType,
            }}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pendientes"
          value={pending.length}
          icon={RiTimeLine}
          tone="warning"
        />
        <StatCard
          label="En confección"
          value={production.length}
          icon={RiIdCardLine}
          tone="info"
        />
        <StatCard
          label="Listas para entrega"
          value={ready.length}
          icon={RiInboxArchiveLine}
          tone="brand"
        />
        <StatCard
          label="Entregadas"
          value={delivered.length}
          icon={RiCheckLine}
          tone="success"
        />
      </div>

      <section className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs">
        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field>
            <FieldLabel htmlFor="issuance-filter-number">N° solicitud</FieldLabel>
            <Input
              id="issuance-filter-number"
              value={filters.requestNumber}
              onChange={(e) =>
                setFilters((f) => ({ ...f, requestNumber: e.target.value }))
              }
              placeholder="Ej. SGA-2026-0001"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="issuance-filter-holder">Titular</FieldLabel>
            <Input
              id="issuance-filter-holder"
              value={filters.applicant}
              onChange={(e) =>
                setFilters((f) => ({ ...f, applicant: e.target.value }))
              }
              placeholder="Nombre del titular"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="issuance-filter-company">Empresa</FieldLabel>
            <Select
              id="issuance-filter-company"
              value={filters.companyId}
              onChange={(e) =>
                setFilters((f) => ({ ...f, companyId: e.target.value }))
              }
            >
              <option value="">Todas</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.tradeName}
                </option>
              ))}
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="issuance-filter-type">Tipo</FieldLabel>
            <Select
              id="issuance-filter-type"
              value={filters.credentialType}
              onChange={(e) =>
                setFilters((f) => ({ ...f, credentialType: e.target.value }))
              }
            >
              <option value="">Todos</option>
              <option value="PERMANENT_CARD">Carné permanente</option>
              <option value="TEMPORARY_PERSON_PASS">Pase temporal persona</option>
              <option value="TEMPORARY_VEHICLE_PASS">Pase temporal vehículo</option>
              <option value="TEMPORARY_EQUIPMENT_PASS">Pase temporal equipo</option>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="issuance-filter-from">Desde</FieldLabel>
            <DateInput
              id="issuance-filter-from"
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((f) => ({ ...f, dateFrom: e.target.value }))
              }
            />
          </Field>
        </div>

        <Tabs defaultSelectedKey="pending" className="gap-0">
          <div className="overflow-x-auto border-t border-separator-border px-4 pt-2">
            <TabList aria-label="Etapas de emisión">
              <Tab id="pending" count={pending.length}>
                Pendientes
              </Tab>
              <Tab id="production" count={production.length}>
                En confección
              </Tab>
              <Tab id="ready" count={ready.length}>
                Listas
              </Tab>
              <Tab id="delivered" count={delivered.length}>
                Entregadas
              </Tab>
            </TabList>
          </div>
          <TabPanel id="pending">
            <IssuanceRows
              rows={pending}
              companies={companies}
              empty="Sin solicitudes pendientes"
              onView={openRequest}
              onOpenCredential={openCredential}
              action={(row) =>
                row.credential ? (
                  <CredentialTransition
                    credential={row.credential}
                    transition="start_production"
                    label="Iniciar confección"
                    icon={RiPlayLine}
                  />
                ) : (
                  <Button
                    size="small"
                    leadingIcon={RiIdCardLine}
                    onClick={() => handleIssue(row)}
                  >
                    Crear credencial
                  </Button>
                )
              }
            />
          </TabPanel>
          <TabPanel id="production">
            <IssuanceRows
              rows={production}
              companies={companies}
              empty="Sin credenciales en confección"
              onView={openRequest}
              onOpenCredential={openCredential}
              action={(row) =>
                row.credential && (
                  <MarkReadyButton credentialId={row.credential.id} />
                )
              }
            />
          </TabPanel>
          <TabPanel id="ready">
            <IssuanceRows
              rows={ready}
              companies={companies}
              empty="Sin credenciales listas"
              onView={openRequest}
              onOpenCredential={openCredential}
              action={(row) => (
                <Button
                  size="small"
                  leadingIcon={RiSendPlaneLine}
                  onClick={() => {
                    setDeliveryForm({
                      name: "",
                      identification: "",
                      observations: "",
                    });
                    setDelivery(row);
                  }}
                >
                  Registrar entrega
                </Button>
              )}
            />
          </TabPanel>
          <TabPanel id="delivered">
            <IssuanceRows
              rows={delivered}
              companies={companies}
              empty="Sin credenciales entregadas"
              onView={openRequest}
              onOpenCredential={openCredential}
            />
          </TabPanel>
        </Tabs>
      </section>

      <Dialog
        open={Boolean(delivery)}
        onOpenChange={(open) => !open && setDelivery(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar entrega</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="delivery-name">
                Nombre de quien recibe
              </FieldLabel>
              <Input
                id="delivery-name"
                value={deliveryForm.name}
                onChange={(event) =>
                  setDeliveryForm((value) => ({
                    ...value,
                    name: event.target.value,
                  }))
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="delivery-identification">
                Identificación
              </FieldLabel>
              <Input
                id="delivery-identification"
                value={deliveryForm.identification}
                onChange={(event) =>
                  setDeliveryForm((value) => ({
                    ...value,
                    identification: event.target.value,
                  }))
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="delivery-observations">
                Observaciones
              </FieldLabel>
              <Textarea
                id="delivery-observations"
                value={deliveryForm.observations}
                onChange={(event) =>
                  setDeliveryForm((value) => ({
                    ...value,
                    observations: event.target.value,
                  }))
                }
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDelivery(null)}>
              Cancelar
            </Button>
            <Button onClick={handleDelivery}>Registrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CredentialTransition({
  credential,
  transition,
  label,
  icon,
}: {
  credential: CredentialResponse;
  transition: string;
  label: string;
  icon: IconComponent;
}) {
  const mutation = useCredentialTransitionMutation(credential.id);
  return (
    <Button
      size="small"
      leadingIcon={icon}
      disabled={mutation.isPending}
      onClick={() =>
        mutation.mutate(
          { transition },
          { onSuccess: () => toast({ title: label }) },
        )
      }
    >
      {label}
    </Button>
  );
}

function IssuanceRows({
  rows,
  companies,
  empty,
  onView,
  onOpenCredential,
  action,
}: {
  rows: IssuanceRow[];
  companies: { id: string; tradeName: string }[];
  empty: string;
  onView: (id: string) => void;
  onOpenCredential: (credentialId: string) => void;
  action?: (row: IssuanceRow) => ReactNode;
}) {
  if (!rows.length)
    return (
      <div className="p-4">
        <EmptyState icon={RiIdCardLine} title={empty} />
      </div>
    );
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-separator-border border-t border-separator-border p-0">
      {rows.map((row) => {
        const company = companies.find(
          (item) => item.id === row.request.companyId,
        );
        return (
          <li
            key={row.request.id}
            className="flex flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-background-secondary-hover sm:flex-row sm:items-center"
          >
            <RequestTypeBadge
              type={toFrontendRequestType(row.request.requestTypeCode)}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-body-medium text-text-primary">
                {row.request.requestNumber ?? "Borrador"}
              </p>
              <p className="truncate text-body-2-regular text-text-tertiary">
                {company?.tradeName ?? "—"}
              </p>
              {row.credential && (
                <p className="text-caption-1-medium text-text-tertiary tabular-nums">
                  {row.credential.credentialNumber} ·{" "}
                  {formatDateTime(row.credential.updatedAt)}
                </p>
              )}
              {row.credential?.pickupScheduledAt && (
                <p className="text-caption-1-semibold text-accent-600">
                  Retiro: {formatDate(row.credential.pickupScheduledAt)} ·{" "}
                  {row.credential.pickupLocation ?? "Ventanilla 3"}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="small"
                variant="secondary"
                leadingIcon={RiEyeLine}
                onClick={() => onView(row.request.id)}
              >
                Ver solicitud
              </Button>
              {row.credential && (
                <Button
                  size="small"
                  variant="secondary"
                  leadingIcon={RiIdCardLine}
                  onClick={() => onOpenCredential(row.credential!.id)}
                >
                  Espacio de emisión
                </Button>
              )}
              {action?.(row)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

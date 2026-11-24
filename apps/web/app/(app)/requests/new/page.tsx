'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, Save, Send, Check, Plus, Trash2,
  IdCard, User, Car, Wrench, MapPin, FileText, UploadCloud, ShieldCheck, ExternalLink,
} from 'lucide-react';
import { useSgaStore, useCurrentUserData } from '@/lib/store';
import { PageHeader, FormSection } from '@/components/shared/PageHeader';
import { DatePicker, TimePicker } from '@/components/shared/DatePicker';
import { Stepper, type Step } from '@/components/shared/Stepper';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { REQUEST_TYPE_META, ZONE_COLOR_META, formatBytes, formatDate, genId } from '@/lib/constants';
import { validateStep, type WizardApplicantCategory, type WizardSnapshot } from '@/lib/wizard-schemas';
import type { AccessRequest, AccessZoneSelection, DocumentItem, RequestType, Vehicle, Tool } from '@/lib/types';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import {
  useAuthorizedSignersQuery,
  useCatalogsQuery,
  useCompaniesQuery,
  useUsersQuery,
} from '@/hooks/api-hooks';
import {
  useCreateRequestMutation,
  useDocumentsByRequestQuery,
  useRequestQuery,
  useRequestTransitionMutation,
  useRequiredDocumentsQuery,
  useUpdateRequestMutation,
  useUploadDocumentMutation,
} from '@/hooks/api-workflow-hooks';
import {
  useActiveAccessAreas,
  useActiveAccessPoints,
  useActiveDocumentTypes,
  useActiveRequestTypes,
  useZonesWithAreas,
} from '@/lib/catalog-hooks';
import { toAccessRequest, toBackendRequestTypeCode, toFrontendRequestType } from '@/lib/request-mapping';

const STEPS: Step[] = [
  { id: 1, label: 'Tipo de solicitud' },
  { id: 2, label: 'Información general' },
  { id: 3, label: 'Beneficiarios' },
  { id: 4, label: 'Vehículos / Equipos' },
  { id: 5, label: 'Puntos de acceso' },
  { id: 6, label: 'Zonas de seguridad' },
  { id: 7, label: 'Documentos' },
  { id: 8, label: 'Revisión y envío' },
];

const REQUEST_TYPE_ICONS: Record<RequestType, React.ComponentType<{ className?: string }>> = {
  CARNE_PERMANENTE: IdCard,
  PERMISO_PERSONA: User,
  PERMISO_VEHICULO: Car,
  PERMISO_HERRAMIENTA: Wrench,
};

/**
 * A beneficiary being drafted in the wizard. Mirrors the snapshot payload
 * the backend expects on RequestParticipant. `participantUserId` is optional
 * for manual participants (visitors / contractors without a SGA account).
 */
interface DraftBeneficiary {
  clientId: string;
  participantUserId?: string;     // optional User reference
  fullName: string;
  identification: string;
  identificationTypeCode: string;
  position: string;
  department: string;
  companyName: string;
  personalEmergency: boolean;
  usePreviousPhoto: boolean;
  role: 'PRIMARY' | 'BENEFICIARY';
}

const IDENTIFICATION_TYPE_DEFAULT = 'NATIONAL_ID';

/** Carné prerequisites (Vicepresidencia de Seguridad). */
const APPLICANT_CATEGORY_OPTIONS: { value: WizardApplicantCategory; label: string; desc: string }[] = [
  { value: 'RENEWAL', label: 'Renovación', desc: 'Certificados SMS y AVSEC' },
  { value: 'FIRST_ENTRY', label: 'Personal de primer ingreso', desc: 'SMS, AVSEC, fotografía tipo carnet y antidoping' },
  { value: 'SUPPLIER', label: 'Proveedor', desc: 'SMS, AVSEC, fotografía, antidoping y comprobante de pago' },
];
const SMS_AVSEC_EXAMS_URL = 'https://carnet.tocumenaero.com/';

export default function NewRequestPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('edit');
  const userData = useCurrentUserData();
  const role = useSgaStore((s) => s.currentUser?.role);
  const [draftId, setDraftId] = useState<string | null>(null);
  const { data: companies = [] } = useCompaniesQuery();
  const { data: users = [] } = useUsersQuery();
  const { data: signers = [] } = useAuthorizedSignersQuery();
  const { data: existingDraftRow } = useRequestQuery(editId);
  const requestTypeCatalog = useActiveRequestTypes();
  const accessPointCatalog = useActiveAccessPoints();
  const accessAreaCatalog = useActiveAccessAreas();
  const documentTypeCatalog = useActiveDocumentTypes();
  const securityZones = useZonesWithAreas();
  const { data: identificationTypes = [] } = useCatalogsQuery('IDENTIFICATION_TYPE');
  // Documents already uploaded to a draft / returned request, so the wizard
  // shows them (and counts them as attached) when the request is edited.
  const { data: existingDocuments, isSuccess: existingDocumentsLoaded } = useDocumentsByRequestQuery(editId);
  const existingDraft = existingDraftRow
    ? toAccessRequest(existingDraftRow, {
        accessPoints: accessPointCatalog,
        accessAreas: accessAreaCatalog,
        documentTypes: documentTypeCatalog,
        documents: existingDocuments,
      })
    : null;
  const createRequest = useCreateRequestMutation();
  const updateRequest = useUpdateRequestMutation(draftId ?? editId ?? '');
  const transitionRequest = useRequestTransitionMutation(draftId ?? editId ?? '');
  const uploadDocument = useUploadDocumentMutation();
  const requestTypes = (requestTypeCatalog.length > 0
    ? requestTypeCatalog
    : Object.entries(REQUEST_TYPE_META).map(([code, meta]) => ({
        id: code,
        code: toBackendRequestTypeCode(code as RequestType),
        label: meta.label,
        description: '',
        active: true,
      }))).map((item) => {
    const value = toFrontendRequestType(item.code);
    return { value, label: item.label, icon: REQUEST_TYPE_ICONS[value], desc: item.description ?? '' };
  });

  const [step, setStep] = useState(1);
  const [confirmExit, setConfirmExit] = useState(false);
  const [beneficiaryDialogOpen, setBeneficiaryDialogOpen] = useState(false);
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<string | null>(null);

  // Form state
  const [type, setType] = useState<RequestType | ''>('');
  const [applicantCategory, setApplicantCategory] = useState<WizardApplicantCategory | ''>('');
  const [prerequisitesConfirmed, setPrerequisitesConfirmed] = useState(false);
  const [general, setGeneral] = useState({
    companyId:
      (role === 'ADMIN_EMPRESA' || role === 'SOLICITANTE') && userData
        ? userData.companyId
        : '',
    signerId: '',
    reason: '',
    serviceCompany: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    observations: '',
  });
  const [beneficiaries, setBeneficiaries] = useState<DraftBeneficiary[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [accessPoints, setAccessPoints] = useState<string[]>([]);
  const [zones, setZones] = useState<AccessZoneSelection[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [pendingFiles, setPendingFiles] = useState<Record<string, File>>({});
  const [declaration, setDeclaration] = useState(false);
  const hydrated = useRef(false);

  const selectedRequestType = requestTypeCatalog.find(
    (item) => toFrontendRequestType(item.code) === type,
  );
  const isCarne = type === 'CARNE_PERMANENTE';
  const { data: requiredDocs } = useRequiredDocumentsQuery(
    selectedRequestType?.id ?? null,
    isCarne ? applicantCategory : null,
  );
  const requiredDocumentTypeIds = useMemo(
    () => new Set((requiredDocs?.documents ?? []).map((d) => d.documentTypeId)),
    [requiredDocs],
  );
  /** Required documents first, then the rest of the catalog. */
  const orderedDocumentTypes = useMemo(
    () => [
      ...documentTypeCatalog.filter((d) => requiredDocumentTypeIds.has(d.id)),
      ...documentTypeCatalog.filter((d) => !requiredDocumentTypeIds.has(d.id)),
    ],
    [documentTypeCatalog, requiredDocumentTypeIds],
  );
  // Draft documents rehydrated from the API carry the RequestDocument id, so
  // fall back to the type label when matching them to a catalog entry.
  const findDocumentFor = (documentType: { id: string; label: string }) =>
    documents.find((d) => d.id === documentType.id || d.type === documentType.label);
  const missingRequiredDocuments = (requiredDocs?.documents ?? [])
    .filter((req) => !documents.some((d) => d.id === req.documentTypeId || d.type === req.name))
    .map((req) => req.name);

  const hasFixedCompany = role === 'ADMIN_EMPRESA' || role === 'SOLICITANTE';
  const availableSigners = signers.filter((s) => s.companyId === general.companyId && s.status === 'ACTIVE');
  /** Users available for autocompletion (same company, ACTIVE only). */
  const companyUsersForAutocomplete = useMemo(
    () =>
      users.filter(
        (u) => u.companyId === general.companyId && u.status === 'ACTIVE',
      ),
    [users, general.companyId],
  );
  const primaryBeneficiary = beneficiaries.find((b) => b.role === 'PRIMARY');

  const setPrimary = (clientId: string) => {
    setBeneficiaries((list) =>
      list.map((b) => ({
        ...b,
        role: b.clientId === clientId ? 'PRIMARY' : 'BENEFICIARY',
      })),
    );
  };

  const removeBeneficiary = (clientId: string) => {
    setBeneficiaries((list) => list.filter((b) => b.clientId !== clientId));
  };

  const upsertBeneficiary = (input: DraftBeneficiary) => {
    setBeneficiaries((list) => {
      const exists = list.some((b) => b.clientId === input.clientId);
      const next = exists
        ? list.map((b) => (b.clientId === input.clientId ? input : b))
        : [...list, input];
      // Ensure exactly one PRIMARY. If none yet, promote the first.
      if (!next.some((b) => b.role === 'PRIMARY') && next.length > 0) {
        next[0] = { ...next[0], role: 'PRIMARY' };
      }
      return next;
    });
  };

  /** Map a rehydrated AccessRequest back into the wizard's DraftBeneficiary[] shape. */
  const setSelectedBeneficiariesFromDraft = (draft: AccessRequest) => {
    const next: DraftBeneficiary[] = draft.participants.map((p) => ({
      clientId: genId('ben'),
      participantUserId: p.participantUserId || undefined,
      fullName: p.fullName,
      identification: p.identification,
      identificationTypeCode:
        p.identificationTypeCode ?? IDENTIFICATION_TYPE_DEFAULT,
      position: p.position,
      department: p.department,
      companyName: p.companyName,
      personalEmergency: p.personalEmergency,
      usePreviousPhoto: p.usePreviousPhoto,
      role: p.role,
    }));
    setBeneficiaries(next);
  };

  // Hydrate from an existing draft once (edit mode). This is the canonical
  // "subscribe to external store" pattern: the wizard's local state mirrors
  // the persisted draft the first time the page mounts. React's strict-mode
  // rule flags `setState` inside effects, but there is no way to derive this
  // initial snapshot purely from props/state — the draft is read once and
  // then the wizard takes ownership. Disable intentionally.
  useEffect(() => {
    if (hydrated.current) return;
    if (!editId || !existingDraft) return;
    // Wait for the uploaded documents and their type labels before hydrating
    // once; otherwise the wizard would start with an empty document list.
    if (!existingDocumentsLoaded || documentTypeCatalog.length === 0) return;
    if (
      existingDraft.status !== 'BORRADOR' &&
      existingDraft.status !== 'DEVUELTA_PARA_CORRECCION'
    ) {
      // No editable in wizard mode — redirect to detail view
      router.replace(`/requests/${existingDraft.id}`);
      return;
    }
    hydrated.current = true;
    /* eslint-disable react-hooks/set-state-in-effect */
    // requestTypeCode is not always populated on reloaded requests; the
    // catalog id is authoritative.
    const draftType = requestTypeCatalog.find((item) => item.id === existingDraftRow?.requestTypeId);
    setType(draftType ? toFrontendRequestType(draftType.code) : existingDraft.type);
    setApplicantCategory(existingDraftRow?.applicantCategory ?? '');
    // A saved category implies the applicant already confirmed SMS/AVSEC.
    setPrerequisitesConfirmed(Boolean(existingDraftRow?.applicantCategory));
    setGeneral({
      companyId: existingDraft.companyId,
      signerId: existingDraft.signerId ?? '',
      reason: existingDraft.reason,
      serviceCompany: existingDraft.serviceCompany ?? '',
      startDate: existingDraft.startDate,
      endDate: existingDraft.endDate,
      startTime: existingDraft.startTime,
      endTime: existingDraft.endTime,
      observations: existingDraft.observations ?? '',
    });
    setSelectedBeneficiariesFromDraft(existingDraft);
    setVehicles(existingDraft.vehicles);
    setTools(existingDraft.tools);
    setAccessPoints(existingDraft.accessPoints);
    setZones(existingDraft.zones);
    setDocuments(existingDraft.documents);
    setDraftId(existingDraft.id);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [editId, existingDraft, existingDraftRow, existingDocumentsLoaded, documentTypeCatalog.length, requestTypeCatalog, router]);

  /**
   * Validates the current snapshot against the matching per-step Zod schema,
   * stores the resulting errors so individual fields can render them inline,
   * and returns whether the user can advance. Re-runs whenever any state
   * field that feeds the snapshot changes (or when the step changes).
   */
  const snapshot: WizardSnapshot = useMemo(
    () => ({
      type,
      applicantCategory,
      prerequisitesConfirmed,
      companyId: general.companyId,
      signerId: general.signerId,
      reason: general.reason,
      startDate: general.startDate,
      endDate: general.endDate,
      startTime: general.startTime,
      endTime: general.endTime,
      // Beneficiaries now carry their own identification; expose a stable
      // id list to the wizard schema so the existing validation rules
      // (at least one, primary selected) keep working.
      selectedPersonIds: beneficiaries.map((b) => b.clientId),
      primaryPersonId: primaryBeneficiary?.clientId,
      vehicles,
      tools,
      accessPoints,
      zones,
      documents,
      missingRequiredDocuments,
      declaration,
    }),
    [
      type, applicantCategory, prerequisitesConfirmed, missingRequiredDocuments, general.companyId, general.signerId, general.reason, general.startDate,
      general.endDate, general.startTime, general.endTime, beneficiaries,
      primaryBeneficiary, vehicles, tools, accessPoints, zones, documents, declaration,
    ]
  );

  const validation = useMemo(() => validateStep(step, snapshot), [step, snapshot]);

  const canProceed = validation.ok;

  const handleNext = () => {
    if (!canProceed) {
      const firstMessage =
        Object.values(validation.errors)[0] ?? 'Complete los campos requeridos';
      toast({ title: firstMessage, variant: 'destructive' });
      return;
    }
    if (step < 8) setStep(step + 1);
  };

  const handlePrev = () => {
    if (step > 1) setStep(step - 1);
  };

  const buildPayload = () => {
    const requestType = selectedRequestType;
    if (!requestType) throw new Error('Seleccione un tipo de solicitud válido');
    return {
      requestTypeId: requestType.id,
      ...(isCarne && applicantCategory ? { applicantCategory } : {}),
      authorizedSignerId: general.signerId || null,
      reason: general.reason,
      serviceCompanyName: general.serviceCompany || null,
      validFrom: general.startDate || null,
      validUntil: general.endDate || null,
      scheduleFrom: general.startTime || null,
      scheduleUntil: general.endTime || null,
      observations: general.observations || null,
      participants: beneficiaries.map((b) => ({
        participantUserId: b.participantUserId || null,
        role: b.role,
        personalEmergency: b.personalEmergency,
        usePreviousPhoto: b.usePreviousPhoto,
        fullNameSnapshot: b.fullName,
        identificationSnapshot: b.identification,
        identificationTypeCode: b.identificationTypeCode || null,
        positionSnapshot: b.position || null,
        departmentSnapshot: b.department || null,
        companyNameSnapshot: b.companyName || null,
        // When the participant references a User, let the backend fill the
        // snapshots we don't send (already filled above takes precedence).
        autocompleteFromUser: !!b.participantUserId,
      })),
      vehicles: vehicles.map((vehicle) => ({
        brand: vehicle.make,
        model: vehicle.model,
        plateNumber: vehicle.plate,
        color: vehicle.color || null,
        year: vehicle.year,
        description: vehicle.description || null,
      })),
      equipment: tools.map((item) => ({
        brand: item.make || null,
        equipmentType: item.type,
        serialNumber: item.serialNumber || null,
        description: item.description || null,
        quantity: item.quantity,
      })),
      accessPoints: accessPoints.map((label) => ({
        accessPointId: accessPointCatalog.find((item) => item.label === label)?.id ?? label,
      })),
      accessAreas: zones.map((zone) => ({
        accessAreaId:
          accessAreaCatalog.find(
            (item) => item.code === `${zone.zoneColor}-${zone.areaCode}`,
          )?.id ?? zone.areaCode,
        justification: zone.justification || null,
      })),
    };
  };

  const saveDraft = async () => {
    const currentId = draftId ?? editId;
    const payload = buildPayload();
    // The request type is fixed at creation: PATCH /requests/:id rejects
    // `requestTypeId` (whitelist validation), so it is only sent on create.
    const { requestTypeId: _requestTypeId, ...updatePayload } = payload;
    void _requestTypeId;
    const saved = currentId
      ? await updateRequest.mutateAsync(updatePayload)
      : await createRequest.mutateAsync(payload);
    setDraftId(saved.id);
    for (const [documentTypeId, file] of Object.entries(pendingFiles)) {
      await uploadDocument.mutateAsync({
        requestId: saved.id,
        documentTypeId,
        file,
      });
    }
    setPendingFiles({});
    return saved.id;
  };

  const handleSaveDraft = async () => {
    try {
      await saveDraft();
      toast({ title: 'Borrador guardado', description: 'Puede continuar más tarde' });
      router.push('/requests');
    } catch (error) {
      toast({ title: 'No se pudo guardar', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  const handleSubmit = async () => {
    if (!declaration) {
      toast({ title: 'Debe aceptar la declaración de veracidad', variant: 'destructive' });
      return;
    }
    try {
      const id = await saveDraft();
      await transitionRequest.mutateAsync({
        requestId: id,
        transition: existingDraft?.status === 'DEVUELTA_PARA_CORRECCION' ? 'resubmit' : 'submit',
      });
      toast({ title: 'Solicitud enviada', description: 'La solicitud ha sido registrada' });
      router.push(`/requests/${id}`);
    } catch (error) {
      toast({ title: 'No se pudo enviar', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={editId ? `Editar solicitud ${existingDraft?.number ?? ''}`.trim() : 'Nueva solicitud'}
        description={existingDraft?.status === 'DEVUELTA_PARA_CORRECCION' ? 'Corrija las observaciones y reenvíe la solicitud' : 'Creación de solicitud de carné o permiso de acceso'}
        actions={
          <Button variant="outline" onClick={() => setConfirmExit(true)}>
            <ArrowLeft className="mr-2 h-4 w-4" />Salir
          </Button>
        }
      />

      <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-4">
        <Stepper steps={STEPS} current={step} onStepClick={(id) => id <= step && setStep(id)} />
      </div>

      <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:p-6">
        {/* Step 1: Type */}
        {step === 1 && (
          <FormSection title="Tipo de solicitud" description="Seleccione el tipo de solicitud que desea crear">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {requestTypes.map((rt) => {
                const selected = type === rt.value;
                const Icon = rt.icon;
                return (
                  <button type="button" key={rt.value}
                     onClick={() => setType(rt.value)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border p-4 text-left transition-colors',
                      selected ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200' : 'border-border hover:border-brand-300 hover:bg-surface-muted'
                    )}
                  >
                    <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg', selected ? 'bg-brand-600 text-white' : 'bg-surface-muted text-text-muted')}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className={cn('text-sm font-medium', selected ? 'text-brand-700' : 'text-text-primary')}>{rt.label}</p>
                      <p className="text-xs text-text-muted">{rt.desc}</p>
                    </div>
                    {selected && <Check className="h-5 w-5 text-brand-600" />}
                  </button>
                );
              })}
            </div>

            {isCarne && (
              <div className="mt-6 space-y-4">
                <div className="rounded-lg border border-warning/40 bg-warning-soft/40 p-4 text-sm text-text-secondary">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    <div className="space-y-1">
                      <p className="font-medium text-text-primary">
                        Requisito previo: pruebas SMS y AVSEC
                      </p>
                      <p>
                        Solo quienes hayan aprobado las pruebas de SMS (Sistema de Gestión de la Seguridad Operacional) y
                        AVSEC (Seguridad de la Aviación Civil) pueden iniciar la solicitud o renovación. Deberá adjuntar
                        ambos certificados en el paso de documentos.
                      </p>
                      <a
                        href={SMS_AVSEC_EXAMS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-brand-600 hover:underline"
                      >
                        Realizar exámenes AVSEC y SMS <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="mb-2 block">
                    Categoría del solicitante <span className="text-danger">*</span>
                  </Label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {APPLICANT_CATEGORY_OPTIONS.map((option) => {
                      const selected = applicantCategory === option.value;
                      return (
                        <button
                          type="button"
                          key={option.value}
                          onClick={() => setApplicantCategory(option.value)}
                          className={cn(
                            'rounded-lg border p-3 text-left transition-colors',
                            selected ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200' : 'border-border hover:border-brand-300 hover:bg-surface-muted'
                          )}
                        >
                          <p className={cn('text-sm font-medium', selected ? 'text-brand-700' : 'text-text-primary')}>{option.label}</p>
                          <p className="text-xs text-text-muted">{option.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                  {validation.errors.applicantCategory && (
                    <p className="mt-2 text-xs text-danger">{validation.errors.applicantCategory}</p>
                  )}
                </div>

                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={prerequisitesConfirmed}
                    onChange={(e) => setPrerequisitesConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-border-strong accent-brand-600"
                  />
                  <span className="text-sm text-text-secondary">
                    Confirmo que el solicitante aprobó las pruebas de SMS y AVSEC y cuenta con los certificados.
                  </span>
                </label>
                {validation.errors.prerequisitesConfirmed && (
                  <p className="text-xs text-danger">{validation.errors.prerequisitesConfirmed}</p>
                )}
              </div>
            )}
          </FormSection>
        )}

        {/* Step 2: General info */}
        {step === 2 && (
          <FormSection title="Información general" description="Datos de la solicitud">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Empresa solicitante" required error={validation.errors.companyId}>
                <Select value={general.companyId} onValueChange={(v) => setGeneral({ ...general, companyId: v })} disabled={hasFixedCompany}>
                  <SelectTrigger><SelectValue placeholder="Empresa" /></SelectTrigger>
                  <SelectContent>
                    {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.tradeName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Firmante autorizado" required error={validation.errors.signerId}>
                <Select value={general.signerId} onValueChange={(v) => setGeneral({ ...general, signerId: v })}>
                  <SelectTrigger><SelectValue placeholder="Firmante" /></SelectTrigger>
                  <SelectContent>
                    {availableSigners.map((s) => {
                      const u = users.find((x) => x.id === s.signerUserId);
                      return <SelectItem key={s.id} value={s.id}>{u ? `${u.firstName} ${u.lastName}` : '—'} — {s.position}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Motivo de visita o actividad" required error={validation.errors.reason}>
                <Input value={general.reason} onChange={(e) => setGeneral({ ...general, reason: e.target.value })} placeholder="Motivo" />
              </Field>
              <Field label="Empresa de asistencia / servicios">
                <Input value={general.serviceCompany} onChange={(e) => setGeneral({ ...general, serviceCompany: e.target.value })} placeholder="Si aplica" />
              </Field>
              <Field label="Fecha inicial" required error={validation.errors.startDate}>
                <DatePicker value={general.startDate} onChange={(value) => setGeneral({ ...general, startDate: value })} />
              </Field>
              <Field label="Fecha final" required error={validation.errors.endDate}>
                <DatePicker value={general.endDate} onChange={(value) => setGeneral({ ...general, endDate: value })} />
              </Field>
              <Field label="Horario desde" required error={validation.errors.startTime}>
                <TimePicker value={general.startTime} onChange={(value) => setGeneral({ ...general, startTime: value })} />
              </Field>
              <Field label="Horario hasta" required error={validation.errors.endTime}>
                <TimePicker value={general.endTime} onChange={(value) => setGeneral({ ...general, endTime: value })} />
              </Field>
            </div>
            <Field label="Observaciones">
              <Textarea value={general.observations} onChange={(e) => setGeneral({ ...general, observations: e.target.value })} rows={3} placeholder="Observaciones generales" />
            </Field>
          </FormSection>
        )}

        {/* Step 3: Beneficiaries */}
        {step === 3 && (
          <FormSection title="Beneficiarios" description="Registre las personas que serán beneficiarias del acceso. Un beneficiario puede tener una cuenta SGA o registrarse manualmente.">
            <div className="mb-4 flex items-center justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setEditingBeneficiaryId(null);
                  setBeneficiaryDialogOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" />Agregar beneficiario
              </Button>
            </div>

            {validation.errors.selectedPersonIds && (
              <p className="mb-3 text-sm text-danger">{validation.errors.selectedPersonIds}</p>
            )}

            {beneficiaries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center">
                <p className="text-sm text-text-muted">No hay beneficiarios registrados.</p>
                <Button
                  className="mt-3"
                  variant="outline"
                  onClick={() => {
                    setEditingBeneficiaryId(null);
                    setBeneficiaryDialogOpen(true);
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />Agregar beneficiario
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {beneficiaries.map((b) => {
                  const initials = b.fullName
                    ? b.fullName
                        .split(' ')
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((s) => s[0] ?? '')
                        .join('')
                        .toUpperCase()
                    : '?';
                  const subtitleParts = [
                    b.identificationTypeCode,
                    b.identification,
                    b.position,
                  ].filter(Boolean);
                  return (
                    <div
                      key={b.clientId}
                      className={cn(
                        'flex items-center gap-3 rounded-lg border p-3 transition-colors',
                        b.role === 'PRIMARY'
                          ? 'border-brand-400 bg-brand-50'
                          : 'border-border',
                      )}
                    >
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-text-primary">
                          {b.fullName || '—'}
                          {b.participantUserId && (
                            <span className="ml-2 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-text-muted">
                              Cuenta vinculada
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-text-muted">
                          {subtitleParts.join(' · ') || '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPrimary(b.clientId)}
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-xs font-medium',
                            b.role === 'PRIMARY'
                              ? 'border-brand-500 bg-brand-600 text-white'
                              : 'border-border text-text-muted hover:bg-surface-muted',
                          )}
                        >
                          {b.role === 'PRIMARY' ? 'Principal' : 'Marcar principal'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBeneficiaryId(b.clientId);
                            setBeneficiaryDialogOpen(true);
                          }}
                          className="rounded bg-surface-muted p-1 text-text-muted hover:text-text-primary"
                          aria-label="Editar beneficiario"
                        >
                          <FileText className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBeneficiary(b.clientId)}
                          className="rounded p-1 text-danger hover:bg-danger-soft"
                          aria-label="Eliminar beneficiario"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Permanent card extras */}
            {type === 'CARNE_PERMANENTE' && beneficiaries.length > 0 && (
              <div className="mt-6 space-y-4 border-t border-border-subtle pt-6">
                <h4 className="text-sm font-semibold text-text-primary">Información del carné permanente</h4>
                {beneficiaries.map((b) => (
                  <div key={b.clientId} className="rounded-lg border border-border p-4">
                    <p className="mb-3 text-sm font-medium text-text-primary">{b.fullName || '—'}</p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Departamento">
                        <Input
                          value={b.department}
                          onChange={(e) =>
                            upsertBeneficiary({ ...b, department: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="Cargo">
                        <Input
                          value={b.position}
                          onChange={(e) =>
                            upsertBeneficiary({ ...b, position: e.target.value })
                          }
                        />
                      </Field>
                      <div className="flex flex-wrap items-end gap-4">
                        <label className="flex items-center gap-2 text-sm text-text-secondary">
                          <input
                            type="checkbox"
                            checked={b.usePreviousPhoto}
                            onChange={(e) =>
                              upsertBeneficiary({ ...b, usePreviousPhoto: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-border-strong accent-brand-600"
                          />
                          Reutilizar foto
                        </label>
                        <label className="flex items-center gap-2 text-sm text-text-secondary">
                          <input
                            type="checkbox"
                            checked={b.personalEmergency}
                            onChange={(e) =>
                              upsertBeneficiary({ ...b, personalEmergency: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-border-strong accent-brand-600"
                          />
                          Personal de emergencia
                        </label>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </FormSection>
        )}

        {/* Step 4: Vehicles / Tools */}
        {step === 4 && (
          <FormSection title="Vehículos y equipos" description={
            type === 'PERMISO_VEHICULO' ? 'Registre los vehículos de la solicitud' :
            type === 'PERMISO_HERRAMIENTA' ? 'Registre las herramientas o equipos de la solicitud' :
            'Registre vehículos o equipos si aplica'
          }>
            {validation.errors.vehicles && (
              <p className="mb-3 text-sm text-danger">{validation.errors.vehicles}</p>
            )}
            {validation.errors.tools && (
              <p className="mb-3 text-sm text-danger">{validation.errors.tools}</p>
            )}
            {(type === 'PERMISO_VEHICULO' || type !== 'PERMISO_HERRAMIENTA') && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-text-primary">Vehículos</h4>
                  <Button variant="outline" size="sm" onClick={() => setVehicles([...vehicles, { id: genId('vh'), make: '', model: '', plate: '', color: '', year: new Date().getFullYear(), description: '' }])}>
                    <Plus className="mr-1.5 h-4 w-4" />Agregar vehículo
                  </Button>
                </div>
                {vehicles.map((v, i) => (
                  <div key={v.id} className="rounded-lg border border-border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-text-muted">Vehículo {i + 1}</span>
                      <button type="button" onClick={() => setVehicles(vehicles.filter((x) => x.id !== v.id))} className="text-danger hover:bg-danger-soft rounded p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Marca"><Input value={v.make} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, make: e.target.value } : x))} /></Field>
                      <Field label="Modelo"><Input value={v.model} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, model: e.target.value } : x))} /></Field>
                      <Field label="Matrícula"><Input value={v.plate} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, plate: e.target.value } : x))} /></Field>
                      <Field label="Color"><Input value={v.color} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, color: e.target.value } : x))} /></Field>
                      <Field label="Año"><Input type="number" value={v.year} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, year: Number(e.target.value) } : x))} /></Field>
                      <Field label="Descripción"><Input value={v.description ?? ''} onChange={(e) => setVehicles(vehicles.map((x) => x.id === v.id ? { ...x, description: e.target.value } : x))} /></Field>
                    </div>
                  </div>
                ))}
                {vehicles.length === 0 && <p className="text-sm text-text-muted">Sin vehículos registrados.</p>}
              </div>
            )}

            {(type === 'PERMISO_HERRAMIENTA' || (type !== 'PERMISO_VEHICULO' && type !== 'PERMISO_PERSONA' && type !== 'CARNE_PERMANENTE')) && (
              <div className="space-y-4 border-t border-border-subtle pt-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-text-primary">Herramientas / Equipos</h4>
                  <Button variant="outline" size="sm" onClick={() => setTools([...tools, { id: genId('tl'), make: '', type: '', serialNumber: '', description: '', quantity: 1 }])}>
                    <Plus className="mr-1.5 h-4 w-4" />Agregar equipo
                  </Button>
                </div>
                {tools.map((t, i) => (
                  <div key={t.id} className="rounded-lg border border-border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-text-muted">Equipo {i + 1}</span>
                      <button type="button" onClick={() => setTools(tools.filter((x) => x.id !== t.id))} className="text-danger hover:bg-danger-soft rounded p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <Field label="Marca"><Input value={t.make} onChange={(e) => setTools(tools.map((x) => x.id === t.id ? { ...x, make: e.target.value } : x))} /></Field>
                      <Field label="Tipo"><Input value={t.type} onChange={(e) => setTools(tools.map((x) => x.id === t.id ? { ...x, type: e.target.value } : x))} /></Field>
                      <Field label="Número de serie"><Input value={t.serialNumber} onChange={(e) => setTools(tools.map((x) => x.id === t.id ? { ...x, serialNumber: e.target.value } : x))} /></Field>
                      <Field label="Cantidad"><Input type="number" min={1} value={t.quantity} onChange={(e) => setTools(tools.map((x) => x.id === t.id ? { ...x, quantity: Number(e.target.value) } : x))} /></Field>
                      <Field label="Descripción" className="sm:col-span-2 lg:col-span-3"><Input value={t.description ?? ''} onChange={(e) => setTools(tools.map((x) => x.id === t.id ? { ...x, description: e.target.value } : x))} /></Field>
                    </div>
                  </div>
                ))}
                {tools.length === 0 && <p className="text-sm text-text-muted">Sin equipos registrados.</p>}
              </div>
            )}
          </FormSection>
        )}

        {/* Step 5: Access points */}
        {step === 5 && (
          <FormSection title="Puntos de acceso" description="Seleccione los puntos de acceso autorizados">
            {validation.errors.accessPoints && (
              <p className="mb-3 text-sm text-danger">{validation.errors.accessPoints}</p>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {accessPointCatalog.map((accessPoint) => {
                const ap = accessPoint.label;
                const selected = accessPoints.includes(ap);
                return (
                  <button type="button" key={ap}
                     onClick={() => setAccessPoints(selected ? accessPoints.filter((x) => x !== ap) : [...accessPoints, ap])}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg border p-3 text-left text-sm transition-colors',
                      selected ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-border text-text-secondary hover:bg-surface-muted'
                    )}
                  >
                    <MapPin className={cn('h-4 w-4', selected ? 'text-brand-600' : 'text-text-muted')} />
                    <span className="flex-1">{ap}</span>
                    {selected && <Check className="h-4 w-4 text-brand-600" />}
                  </button>
                );
              })}
            </div>
          </FormSection>
        )}

        {/* Step 6: Zones */}
        {step === 6 && (
          <FormSection title="Zonas y niveles de seguridad" description="Seleccione las zonas y áreas de acceso. Agregue una justificación por cada área.">
            {validation.errors.zones && (
              <p className="mb-3 text-sm text-danger">{validation.errors.zones}</p>
            )}
            <div className="space-y-4">
              {securityZones.map((zone) => {
                const meta = ZONE_COLOR_META[zone.zoneColor];
                return (
                  <div key={zone.zoneColor} className="rounded-lg border border-border overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2.5" style={{ backgroundColor: meta.soft }}>
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: meta.hex }} />
                      <span className="text-sm font-semibold" style={{ color: meta.hex }}>Zona {meta.label}</span>
                    </div>
                    <div className="divide-y divide-border-subtle">
                      {zone.areas.map((area) => {
                        const selected = zones.find((z) => z.zoneColor === zone.zoneColor && z.areaCode === area.code);
                        return (
                          <div key={area.code} className="p-3">
                            <button type="button" onClick={() => {
                                if (selected) {
                                  setZones(zones.filter((z) => !(z.zoneColor === zone.zoneColor && z.areaCode === area.code)));
                                } else {
                                  setZones([...zones, { zoneColor: zone.zoneColor, areaCode: area.code, areaName: area.name, justification: '' }]);
                                }
                              }}
                              className={cn(
                                'flex w-full items-center gap-2.5 text-left',
                                selected ? 'text-brand-700' : 'text-text-secondary'
                              )}
                            >
                              <input type="checkbox" checked={!!selected} readOnly className="h-4 w-4 rounded border-border-strong accent-brand-600" />
                              <span className="text-sm font-medium">{area.code}</span>
                              <span className="text-sm">{area.name}</span>
                            </button>
                            {selected && (
                              <Input
                                value={selected.justification}
                                onChange={(e) => setZones(zones.map((z) => z.zoneColor === zone.zoneColor && z.areaCode === area.code ? { ...z, justification: e.target.value } : z))}
                                placeholder="Justificación del acceso"
                                className="mt-2 ml-6 text-xs"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </FormSection>
        )}

        {/* Step 7: Documents */}
        {step === 7 && (
          <FormSection title="Documentos" description="Adjunte los documentos requeridos">
            {validation.errors.documents && (
              <p className="mb-3 text-sm text-danger">{validation.errors.documents}</p>
            )}
            {missingRequiredDocuments.length > 0 && (
              <p className="mb-3 text-sm text-danger">
                Faltan documentos obligatorios: {missingRequiredDocuments.join(', ')}
              </p>
            )}
            {applicantCategory === 'SUPPLIER' && isCarne && (
              <p className="mb-3 text-xs text-text-muted">
                El comprobante de pago se gestiona en caja; adjunte el recibo emitido.
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {orderedDocumentTypes.map((documentType) => {
                const doc = findDocumentFor(documentType);
                const isRequired = requiredDocumentTypeIds.has(documentType.id);
                return (
                  <div key={documentType.id} className={cn('relative rounded-lg border-2 border-dashed p-4 text-center', doc ? 'border-success/40 bg-success-soft/30' : isRequired ? 'border-warning/60 hover:border-brand-300' : 'border-border hover:border-brand-300')}>
                    {isRequired && (
                      <span className="absolute right-2 top-2 rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase text-warning">
                        Obligatorio
                      </span>
                    )}
                    {doc ? (
                      <div>
                        <FileText className="mx-auto h-8 w-8 text-success" />
                        <p className="mt-2 text-sm font-medium text-text-primary">{doc.name}</p>
                        <p className="text-xs text-text-muted">{formatBytes(doc.size)} · {doc.type}</p>
                        <div className="mt-2 flex justify-center gap-2">
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => {
                            setDocuments(documents.filter((d) => d.id !== doc.id));
                            setPendingFiles((files) => {
                              const next = { ...files };
                              delete next[documentType.id];
                              return next;
                            });
                          }}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center">
                        <input type="file" className="sr-only" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (!file) return;
                          setPendingFiles((files) => ({ ...files, [documentType.id]: file }));
                          setDocuments((items) => [...items.filter((item) => item.id !== documentType.id), {
                            id: documentType.id,
                            name: file.name,
                            type: documentType.label,
                            size: file.size,
                            uploadedAt: new Date().toISOString(),
                            status: 'PENDIENTE',
                          }]);
                        }} />
                        <UploadCloud className="h-8 w-8 text-text-muted" />
                        <p className="mt-2 text-sm font-medium text-text-secondary">{documentType.label}</p>
                        <p className="text-xs text-text-muted">Click para adjuntar</p>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </FormSection>
        )}

        {/* Step 8: Review & Submit */}
        {step === 8 && (
          <FormSection title="Revisión y envío" description="Revise la información antes de enviar">
            <div className="space-y-4">
              <ReviewBlock title="Tipo de solicitud">
                {requestTypes.find((rt) => rt.value === type)?.label}
                {isCarne && applicantCategory && (
                  <span className="text-text-muted">
                    {' '}· {APPLICANT_CATEGORY_OPTIONS.find((o) => o.value === applicantCategory)?.label}
                  </span>
                )}
              </ReviewBlock>
              <ReviewBlock title="Información general">
                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 [&>span]:min-w-0 [&>span]:break-words">
                  <span><span className="text-text-muted">Empresa:</span> {companies.find((c) => c.id === general.companyId)?.tradeName}</span>
                  <span><span className="text-text-muted">Firmante:</span> {(() => {
                    const s = signers.find((x) => x.id === general.signerId);
                    const u = s ? users.find((x) => x.id === s.signerUserId) : null;
                    return u ? `${u.firstName} ${u.lastName}` : '—';
                  })()}</span>
                  <span><span className="text-text-muted">Motivo:</span> {general.reason}</span>
                  <span><span className="text-text-muted">Vigencia:</span> {formatDate(general.startDate)} — {formatDate(general.endDate)}</span>
                  <span><span className="text-text-muted">Horario:</span> {general.startTime} — {general.endTime}</span>
                </div>
              </ReviewBlock>
              <ReviewBlock title="Beneficiarios">
                {beneficiaries.length === 0 ? (
                  <span className="text-sm text-text-muted">Sin beneficiarios</span>
                ) : (
                  beneficiaries.map((b) => (
                    <div
                      key={b.clientId}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>
                        {b.fullName} <span className="text-text-muted">({b.identification})</span>
                      </span>
                      {b.role === 'PRIMARY' && (
                        <span className="text-brand-600 font-medium">(Principal)</span>
                      )}
                    </div>
                  ))
                )}
              </ReviewBlock>
              {vehicles.length > 0 && (
                <ReviewBlock title="Vehículos">
                  {vehicles.map((v) => <div key={v.id} className="text-sm">{v.make} {v.model} — {v.plate}</div>)}
                </ReviewBlock>
              )}
              {tools.length > 0 && (
                <ReviewBlock title="Equipos">
                  {tools.map((t) => <div key={t.id} className="text-sm">{t.make} {t.type} — {t.serialNumber} (x{t.quantity})</div>)}
                </ReviewBlock>
              )}
              <ReviewBlock title="Puntos de acceso">
                <div className="flex flex-wrap gap-1.5">
                  {accessPoints.map((ap) => <span key={ap} className="rounded-md border border-border bg-surface-muted px-2 py-0.5 text-xs">{ap}</span>)}
                </div>
              </ReviewBlock>
              <ReviewBlock title="Zonas de seguridad">
                <div className="flex flex-wrap gap-1.5">
                  {zones.map((z) => {
                    const meta = ZONE_COLOR_META[z.zoneColor];
                    return <span key={`${z.zoneColor}-${z.areaCode}`} className="rounded-md border px-2 py-0.5 text-xs" style={{ backgroundColor: meta.soft, color: meta.hex, borderColor: meta.hex + '40' }}>{meta.label} - {z.areaCode}</span>;
                  })}
                </div>
              </ReviewBlock>
              <ReviewBlock title="Documentos">
                {documents.length === 0 ? <span className="text-sm text-text-muted">Sin documentos</span> : documents.map((d) => <div key={d.id} className="text-sm">{d.name} ({d.type})</div>)}
              </ReviewBlock>

              <div className="rounded-lg border border-border bg-surface-muted p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border-strong accent-brand-600" />
                  <span className="text-sm text-text-secondary">
                    Declaro que la información proporcionada es veraz y que los documentos adjuntos son auténticos. Acepto los términos y condiciones del proceso de solicitud de accesos.
                  </span>
                </label>
                {validation.errors.declaration && (
                  <p className="mt-2 text-xs text-danger">{validation.errors.declaration}</p>
                )}
              </div>
            </div>
          </FormSection>
        )}
      </div>

      {/* Footer actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" onClick={step === 1 ? () => setConfirmExit(true) : handlePrev} disabled={step === 1 && false}>
          <ArrowLeft className="mr-2 h-4 w-4" />{step === 1 ? 'Salir' : 'Anterior'}
        </Button>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={handleSaveDraft}>
            <Save className="mr-2 h-4 w-4" />Guardar borrador
          </Button>
          {step < 8 ? (
            <Button onClick={handleNext} disabled={!canProceed}>
              Siguiente <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={!declaration}>
              <Send className="mr-2 h-4 w-4" />Enviar solicitud
            </Button>
          )}
        </div>
      </div>

      {/* Exit confirmation */}
      <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Abandonar la solicitud?</AlertDialogTitle>
            <AlertDialogDescription>
              Si abandona ahora, los cambios no guardados se perderán. El borrador se guarda automáticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push('/requests')}>Salir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Beneficiary editor dialog (manual entry or autocomplete from a User) */}
      <BeneficiaryEditorDialog
        open={beneficiaryDialogOpen}
        onOpenChange={setBeneficiaryDialogOpen}
        editingBeneficiary={
          editingBeneficiaryId
            ? beneficiaries.find((b) => b.clientId === editingBeneficiaryId) ?? null
            : null
        }
        autocompleteUsers={companyUsersForAutocomplete}
        identificationTypes={identificationTypes}
        onSave={(payload) => {
          upsertBeneficiary(payload);
          setEditingBeneficiaryId(null);
          setBeneficiaryDialogOpen(false);
        }}
      />
    </div>
  );
}

function Field({ label, required, children, className, error, description }: { label: string; required?: boolean; children: React.ReactNode; className?: string; error?: string; description?: string }) {
  return (
    <div className={className}>
      <Label className="mb-1.5 flex items-center gap-1 text-sm font-medium text-text-primary">
        {label}{required && <span className="text-danger">*</span>}
      </Label>
      {description && <p className="mb-1.5 text-xs text-text-muted">{description}</p>}
      {children}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}

function ReviewBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-border p-4">
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</h4>
      <div className="min-w-0 break-words text-text-primary">{children}</div>
    </div>
  );
}

interface BeneficiaryEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingBeneficiary: DraftBeneficiary | null;
  /**
   * Users available for autocomplete. Loosely typed so we can accept the raw
   * `User[]` from `useUsersQuery`; only `id`, `firstName`, `lastName`,
   * `documentType`, `documentNumber` are read.
   */
  autocompleteUsers: ReadonlyArray<{
    id: string;
    firstName: string;
    lastName: string;
    documentType?: unknown;
    documentNumber?: string;
  }>;
  identificationTypes: ReadonlyArray<{
    id: string;
    code: string;
    label?: string;
    name?: string;
  }>;
  onSave: (payload: DraftBeneficiary) => void;
}

/**
 * Inline editor for a single beneficiary. Captures all the snapshot fields
 * required by the official AIT forms: nombre completo, tipo + número de
 * identificación, cargo, departamento, empresa. Optionally references an
 * existing User to pre-fill the data when desired; the operator can still
 * tweak any field afterwards.
 */
function BeneficiaryEditorDialog({
  open,
  onOpenChange,
  editingBeneficiary,
  autocompleteUsers,
  identificationTypes,
  onSave,
}: BeneficiaryEditorDialogProps) {
  const initial: DraftBeneficiary = editingBeneficiary ?? {
    clientId: genId('ben'),
    participantUserId: undefined,
    fullName: '',
    identification: '',
    identificationTypeCode: IDENTIFICATION_TYPE_DEFAULT,
    position: '',
    department: '',
    companyName: '',
    personalEmergency: false,
    usePreviousPhoto: false,
    role: 'BENEFICIARY',
  };
  const [form, setForm] = useState<DraftBeneficiary>(initial);
  const [error, setError] = useState<string | null>(null);

  // Reset form state when the dialog opens / changes target beneficiary.
  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setForm(initial);
      setError(null);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingBeneficiary?.clientId]);

  const handleUserSelect = (userId: string) => {
    if (!userId) {
      setForm((prev) => ({ ...prev, participantUserId: undefined }));
      return;
    }
    const user = autocompleteUsers.find((u) => u.id === userId);
    if (!user) return;
    const documentType =
      typeof user.documentType === 'string'
        ? user.documentType
        : IDENTIFICATION_TYPE_DEFAULT;
    setForm((prev) => ({
      ...prev,
      participantUserId: user.id,
      // Pre-fill only when empty — preserves manual overrides from previous edits.
      fullName:
        prev.fullName ||
        `${user.firstName} ${user.lastName}`.trim(),
      identification: prev.identification || user.documentNumber || '',
      identificationTypeCode: prev.identificationTypeCode || documentType,
    }));
  };

  const handleSave = () => {
    if (!form.fullName.trim()) {
      setError('El nombre completo es obligatorio.');
      return;
    }
    if (!form.identification.trim()) {
      setError('El número de identificación es obligatorio.');
      return;
    }
    onSave({ ...form, fullName: form.fullName.trim(), identification: form.identification.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingBeneficiary ? 'Editar beneficiario' : 'Agregar beneficiario'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {autocompleteUsers.length > 0 && (
            <Field
              label="Seleccionar usuario existente (opcional)"
              description="Autocompleta los datos desde una cuenta SGA existente."
            >
              <Select
                value={form.participantUserId ?? ''}
                onValueChange={handleUserSelect}
              >
                <SelectTrigger>
                  <SelectValue placeholder="No — ingreso manual" />
                </SelectTrigger>
                <SelectContent>
                  {autocompleteUsers.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.firstName} {u.lastName}
                      {u.documentNumber ? ` · ${u.documentNumber}` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nombre completo" required>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ej. Juan Pérez González"
              />
            </Field>
            <Field label="Tipo de identificación">
              <Select
                value={form.identificationTypeCode}
                onValueChange={(v) =>
                  setForm({ ...form, identificationTypeCode: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  {identificationTypes.length === 0 ? (
                    <>
                      <SelectItem value="NATIONAL_ID">Cédula panameña</SelectItem>
                      <SelectItem value="PASSPORT">Pasaporte</SelectItem>
                      <SelectItem value="FOREIGNER_ID">Carné extranjero</SelectItem>
                    </>
                  ) : (
                    identificationTypes.map((t) => (
                      <SelectItem key={t.id} value={t.code}>
                        {t.label ?? t.name ?? t.code}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Número de identificación" required>
              <Input
                value={form.identification}
                onChange={(e) =>
                  setForm({ ...form, identification: e.target.value })
                }
                placeholder="Ej. 8-123-456"
              />
            </Field>
            <Field label="Cargo / función">
              <Input
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                placeholder="Ej. Técnico de mantenimiento"
              />
            </Field>
            <Field label="Departamento">
              <Input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="Ej. Operaciones"
              />
            </Field>
            <Field label="Empresa u organismo (override)">
              <Input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Cubre la empresa de asistencia si aplica"
              />
            </Field>
            <div className="flex flex-wrap items-end gap-4 sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={form.personalEmergency}
                  onChange={(e) =>
                    setForm({ ...form, personalEmergency: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border-strong accent-brand-600"
                />
                Personal de emergencia
              </label>
              <label className="flex items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={form.usePreviousPhoto}
                  onChange={(e) =>
                    setForm({ ...form, usePreviousPhoto: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border-strong accent-brand-600"
                />
                Reutilizar foto anterior (renovaciones)
              </label>
            </div>
          </div>

          {error && <p className="text-sm text-danger">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSave}>
            {editingBeneficiary ? 'Guardar cambios' : 'Agregar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  RiArrowLeftLine as ArrowLeft,
} from "@remixicon/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { useCreateWorkflowDefinitionMutation } from "@/hooks/workflow-hooks";
import type { WorkflowRequestType } from "@/lib/workflow-types";

const schema = z.object({
  key: z
    .string()
    .min(3, "Mínimo 3 caracteres")
    .max(100, "Máximo 100 caracteres")
    .regex(
      /^[a-z0-9_]+$/i,
      "Solo letras, números y guion bajo. Sin espacios ni acentos.",
    ),
  name: z
    .string()
    .min(3, "Mínimo 3 caracteres")
    .max(255, "Máximo 255 caracteres"),
  description: z.string().optional(),
  requestType: z.enum([
    "NEW_PERSONNEL",
    "TEMPORARY_PERSONNEL",
    "VEHICLE",
    "EQUIPMENT",
  ]),
});
type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

const REQUEST_TYPE_OPTIONS: {
  value: WorkflowRequestType;
  label: string;
}[] = [
  { value: "NEW_PERSONNEL", label: "Persona nueva (permanente)" },
  { value: "TEMPORARY_PERSONNEL", label: "Persona temporal" },
  { value: "VEHICLE", label: "Vehículo" },
  { value: "EQUIPMENT", label: "Equipo / herramienta" },
];

export default function NewWorkflowPage() {
  const router = useRouter();
  const createMutation = useCreateWorkflowDefinitionMutation();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      key: "",
      name: "",
      description: "",
      requestType: "TEMPORARY_PERSONNEL",
    },
  });

  const requestType = watch("requestType");

  const onSubmit = async (values: FormValues) => {
    try {
      const created = await createMutation.mutateAsync({
        key: values.key,
        name: values.name,
        description: values.description || undefined,
        requestType: values.requestType,
      });
      toast({ title: "Flujo creado", description: created.name });
      router.push(`/workflows/${created.id}`);
    } catch (e) {
      toast({
        title: "No se pudo crear el flujo",
        description: (e as Error).message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => router.push("/workflows")}
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver
      </Button>
      <PageHeader
        title="Nuevo flujo de trabajo"
        description="Define la metadata inicial. Después podrás diseñar el grafo en el editor."
      />

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex w-full max-w-2xl flex-col rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs"
      >
        <header className="flex flex-col gap-0.5 px-5 pt-5 pb-4">
          <h2 className="m-0 text-headline-semibold text-text-primary">Datos del flujo</h2>
          <p className="text-body-2-regular text-text-tertiary">
            Los campos marcados con * son obligatorios.
          </p>
        </header>
        <div className="flex flex-col gap-5 px-5 pb-5">
          <Field data-invalid={Boolean(errors.key)}>
            <FieldLabel htmlFor="key">Código único *</FieldLabel>
            <Input
              id="key"
              placeholder="ej: persona_temporal_default"
              className="font-mono"
              aria-invalid={Boolean(errors.key)}
              {...register("key")}
            />
            {errors.key ? (
              <FieldError>{errors.key.message}</FieldError>
            ) : (
              <FieldDescription>
                Identificador estable. Una vez publicado no se podrá cambiar.
              </FieldDescription>
            )}
          </Field>

          <Field data-invalid={Boolean(errors.name)}>
            <FieldLabel htmlFor="name">Nombre *</FieldLabel>
            <Input
              id="name"
              placeholder="ej: Persona temporal — estándar"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name && <FieldError>{errors.name.message}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="description">Descripción</FieldLabel>
            <Textarea
              id="description"
              rows={3}
              placeholder="Resumen del propósito del flujo…"
              {...register("description")}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="requestType">Tipo de solicitud *</FieldLabel>
            <Select
              value={requestType}
              onValueChange={(v) =>
                setValue("requestType", v as WorkflowRequestType)
              }
            >
              <SelectTrigger id="requestType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REQUEST_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-separator-border pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/workflows")}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Creando…" : "Crear flujo"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

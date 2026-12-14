"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  RiArrowRightLine,
  RiEyeLine,
  RiEyeOffLine,
  RiFileTextLine,
  RiLock2Line,
} from "@remixicon/react";

import { Button } from "@/components/base/buttons/button";
import { LinkButton } from "@/components/base/buttons/link-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Notification } from "@/components/base/notification/notification";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { fieldClassName } from "@/components/ui/input";
import { Select } from "@/components/workspace/select";
import { cx } from "@/utils/cx";
import { useSgaStore } from "@/lib/store";
import { toast } from "@/hooks/use-toast";
import { useLoginMutation, buildCurrentUser } from "@/hooks/auth-hooks";

type DocumentType = "NATIONAL_ID" | "PASSPORT" | "RESIDENCE_ID" | "OTHER";
type FieldErrors = { documentNumber?: string; password?: string };

/** Orden de entrada escalonada (clase .stagger-in en globals.css). */
const enter = (i: number) => ({ "--i": i }) as CSSProperties;

export function LoginForm() {
  const router = useRouter();
  const setCurrentUser = useSgaStore((s) => s.setCurrentUser);
  const currentUser = useSgaStore((s) => s.currentUser);

  const [documentType, setDocumentType] = useState<DocumentType>("NATIONAL_ID");
  const [documentNumber, setDocumentNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const loginMutation = useLoginMutation();

  useEffect(() => {
    if (currentUser) {
      router.replace("/dashboard");
    }
  }, [currentUser, router]);

  function handleDocumentNumberChange(value: string) {
    setDocumentNumber(value);
    if (fieldErrors.documentNumber)
      setFieldErrors((e) => ({ ...e, documentNumber: undefined }));
    if (formError) setFormError(null);
  }

  function handlePasswordChange(value: string) {
    setPassword(value);
    if (fieldErrors.password)
      setFieldErrors((e) => ({ ...e, password: undefined }));
    if (formError) setFormError(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loginMutation.isPending) return;

    const trimmedDoc = documentNumber.trim();
    const nextErrors: FieldErrors = {};
    if (!trimmedDoc) nextErrors.documentNumber = "Ingresa tu número de documento.";
    if (!password) nextErrors.password = "Ingresa tu contraseña.";

    setFieldErrors(nextErrors);
    setFormError(null);
    if (nextErrors.documentNumber || nextErrors.password) return;

    loginMutation.mutate(
      { documentType, documentNumber: trimmedDoc, password },
      {
        onSuccess: (data) => {
          setCurrentUser(buildCurrentUser(data.user));
          toast({
            title: "Bienvenido al SGA",
            description: `${data.user.firstName} ${data.user.lastName}`,
          });
          router.push(
            data.user.mustChangePassword ? "/change-password" : "/dashboard",
          );
        },
        onError: (err: unknown) => {
          const status =
            err && typeof err === "object" && "status" in err
              ? (err as { status: number }).status
              : undefined;
          if (status === 401) {
            const payload =
              err && typeof err === "object" && "payload" in err
                ? (err as { payload?: { message?: string } }).payload
                : undefined;
            const msg = payload?.message ?? "";
            if (/blocked|not active|bloquead|inactiv/i.test(msg)) {
              setFormError(
                "Esta cuenta se encuentra bloqueada o inactiva. Contacta al administrador.",
              );
            } else if (/locked|bloqueada temporalmente/i.test(msg)) {
              setFormError(
                "Cuenta bloqueada temporalmente por múltiples intentos fallidos. Inténtalo más tarde.",
              );
            } else {
              setFormError(
                "No fue posible iniciar sesión. Verifica el documento y contraseña e inténtalo nuevamente.",
              );
            }
            return;
          }
          setFormError(
            "No fue posible iniciar sesión. Verifica tus credenciales e inténtalo nuevamente.",
          );
        },
      },
    );
  }

  function handleForgotPassword(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    toast({
      title: "Recuperación de contraseña",
      description:
        "Ingresa tu número de documento para recibir un código de recuperación en tu correo verificado.",
    });
  }

  const docInvalid = Boolean(fieldErrors.documentNumber);
  const passwordInvalid = Boolean(fieldErrors.password);
  const loading = loginMutation.isPending;

  return (
    <div className="flex flex-col gap-7">
      <div className="stagger-in flex flex-col gap-2" style={enter(1)}>
        <span className="text-caption-1-semibold tracking-[0.14em] text-accent-600 uppercase dark:text-accent-400">
          Sistema de Gestión de Accesos
        </span>
        <h1 className="m-0 text-[2rem] leading-tight font-bold tracking-[-0.03em] text-text-primary">
          Iniciar sesión
        </h1>
        <p className="m-0 text-body-regular text-text-secondary">
          Ingrese con su documento de identidad y su contraseña.
        </p>
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="stagger-in grid gap-4 sm:grid-cols-[132px_1fr]" style={enter(2)}>
          <Field>
            <FieldLabel htmlFor="documentType">Tipo</FieldLabel>
            <Select
              id="documentType"
              aria-label="Tipo de documento"
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value as DocumentType)}
              className="[&_button]:h-12 [&_button]:rounded-xl"
            >
              <option value="NATIONAL_ID">Cédula</option>
              <option value="PASSPORT">Pasaporte</option>
              <option value="RESIDENCE_ID">Carné de residencia</option>
              <option value="OTHER">Otro</option>
            </Select>
          </Field>

          <Field data-invalid={docInvalid}>
            <FieldLabel htmlFor="documentNumber">Número de documento</FieldLabel>
            <div className="group relative">
              <RiFileTextLine
                className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-foreground-icon-tertiary transition-colors duration-200 group-focus-within:text-accent-500"
                aria-hidden
              />
              <input
                id="documentNumber"
                name="documentNumber"
                type="text"
                autoComplete="username"
                placeholder="Ej. 8-123-456"
                value={documentNumber}
                onChange={(e) => handleDocumentNumberChange(e.target.value)}
                aria-invalid={docInvalid}
                aria-describedby={docInvalid ? "doc-error" : undefined}
                className={cx(fieldClassName, "sga-field h-12 rounded-xl ps-10")}
              />
            </div>
            {docInvalid && <FieldError id="doc-error">{fieldErrors.documentNumber}</FieldError>}
          </Field>
        </div>

        <Field data-invalid={passwordInvalid} className="stagger-in" style={enter(3)}>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="password">Contraseña</FieldLabel>
            <LinkButton size="xs" onClick={handleForgotPassword}>
              ¿Olvidó su contraseña?
            </LinkButton>
          </div>
          <div className="group relative">
            <RiLock2Line
              className="pointer-events-none absolute start-3.5 top-1/2 size-4.5 -translate-y-1/2 text-foreground-icon-tertiary transition-colors duration-200 group-focus-within:text-accent-500"
              aria-hidden
            />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => handlePasswordChange(e.target.value)}
              aria-invalid={passwordInvalid}
              aria-describedby={passwordInvalid ? "password-error" : undefined}
              className={cx(fieldClassName, "sga-field h-12 rounded-xl ps-10 pe-11")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-pressed={showPassword}
              className="absolute end-2 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none transition-[background-color,transform] duration-200 hover:bg-background-secondary-hover active:scale-90 focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              {showPassword ? (
                <RiEyeOffLine className="size-4.5" aria-hidden />
              ) : (
                <RiEyeLine className="size-4.5" aria-hidden />
              )}
            </button>
          </div>
          {passwordInvalid && (
            <FieldError id="password-error">{fieldErrors.password}</FieldError>
          )}
        </Field>

        <div className="stagger-in" style={enter(4)}>
          <Checkbox isSelected={rememberMe} onChange={setRememberMe}>
            Recordarme
          </Checkbox>
        </div>

        <div aria-live="assertive">
          {formError && (
            <Notification
              role="alert"
              status="error"
              dismissible={false}
              title="No se pudo iniciar sesión"
              description={formError}
              className="w-full max-w-none"
            />
          )}
        </div>

        <Button
          type="submit"
          className="stagger-in h-12 w-full rounded-xl text-body-semibold"
          style={enter(5)}
          disabled={loading}
          trailingIcon={loading ? undefined : RiArrowRightLine}
        >
          {loading ? "Validando acceso…" : "Iniciar sesión"}
        </Button>
      </form>

      <p
        className="stagger-in border-t border-separator-border pt-5 text-center text-body-2-regular text-text-tertiary"
        style={enter(6)}
      >
        ¿Necesita acceso? Solicítelo al administrador de su empresa.
      </p>
    </div>
  );
}

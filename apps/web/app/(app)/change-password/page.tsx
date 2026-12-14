"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { RiKey2Line, RiLock2Line, RiShieldCheckLine } from "@remixicon/react";
import {
  useChangePasswordMutation,
  buildCurrentUser,
} from "@/hooks/auth-hooks";
import { useSgaStore } from "@/lib/store";
import { Button } from "@/components/base/buttons/button";
import { Notification } from "@/components/base/notification/notification";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const enter = (i: number) => ({ "--i": i }) as CSSProperties;

export default function ChangePasswordPage() {
  const router = useRouter();
  const changePassword = useChangePasswordMutation();
  const setCurrentUser = useSgaStore((state) => state.setCurrentUser);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    )
      return setError(
        "Usa al menos 8 caracteres, una mayúscula y un carácter especial.",
      );
    if (password !== confirmation)
      return setError("Las contraseñas no coinciden.");
    try {
      const profile = await changePassword.mutateAsync(password);
      setCurrentUser(buildCurrentUser(profile));
      router.replace("/dashboard");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No fue posible cambiar la contraseña.",
      );
    }
  };

  return (
    <main className="auth-page relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-accent-950 px-4 py-8 sm:py-12">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <Image
          src="/panama.jpg"
          alt=""
          fill
          sizes="100vw"
          priority
          className="lp-hero-photo object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-linear-to-b from-accent-950/70 via-accent-950/85 to-accent-950" />
        <span className="auth-glow auth-glow-a absolute -start-32 -top-32 size-[28rem] rounded-full bg-accent-500/35 blur-3xl" />
        <span className="auth-glow auth-glow-b absolute -end-24 top-1/3 size-[24rem] rounded-full bg-chart-4/25 blur-3xl" />
        <div className="auth-grid absolute inset-0 opacity-[0.07]" />
      </div>

      <div
        className="lp-enter w-full max-w-[440px] rounded-[28px] border border-border-button-white/60 bg-background-primary-default p-6 shadow-sidebar sm:p-8"
        style={enter(1)}
      >
        <div className="auth-step flex flex-col gap-7">
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-background-secondary-default text-accent-600 shadow-xs">
              <RiShieldCheckLine className="size-6" aria-hidden />
            </span>
            <div className="flex flex-col items-center gap-1.5">
              <p className="text-caption-1-semibold tracking-[0.14em] text-accent-500 uppercase">
                Mi cuenta
              </p>
              <h1 className="m-0 text-title-2-semibold text-text-primary">
                Crea tu contraseña
              </h1>
              <p className="max-w-xs text-body-regular text-text-secondary">
                Por seguridad debes reemplazar la contraseña temporal antes de
                continuar.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-5">
            <Field>
              <FieldLabel htmlFor="new-password">Nueva contraseña</FieldLabel>
              <div className="relative">
                <RiLock2Line
                  className="pointer-events-none absolute start-3 top-1/2 size-4.5 -translate-y-1/2 text-foreground-icon-tertiary"
                  aria-hidden
                />
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  aria-invalid={Boolean(error) || undefined}
                  className="h-11 ps-10"
                  autoFocus
                />
              </div>
              <FieldDescription>
                Al menos 8 caracteres, una mayúscula y un carácter especial.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">
                Confirmar contraseña
              </FieldLabel>
              <div className="relative">
                <RiLock2Line
                  className="pointer-events-none absolute start-3 top-1/2 size-4.5 -translate-y-1/2 text-foreground-icon-tertiary"
                  aria-hidden
                />
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(event) => {
                    setConfirmation(event.target.value);
                    setError("");
                  }}
                  aria-invalid={Boolean(error) || undefined}
                  className="h-11 ps-10"
                />
              </div>
            </Field>

            <div aria-live="assertive">
              {error && (
                <Notification
                  role="alert"
                  status="error"
                  dismissible={false}
                  title="No se pudo cambiar la contraseña"
                  description={error}
                  className="w-full max-w-none"
                />
              )}
            </div>

            <Button
              type="submit"
              leadingIcon={RiKey2Line}
              disabled={changePassword.isPending}
              className="h-11 w-full"
            >
              {changePassword.isPending
                ? "Guardando…"
                : "Cambiar contraseña y continuar"}
            </Button>
          </form>
        </div>
      </div>

      <p
        className="lp-fade-in mt-6 flex items-center gap-1.5 text-caption-1-medium text-text-white/70"
        style={enter(3)}
      >
        <RiShieldCheckLine className="size-4" aria-hidden />
        Acceso restringido a personal autorizado. Toda actividad queda auditada.
      </p>
    </main>
  );
}

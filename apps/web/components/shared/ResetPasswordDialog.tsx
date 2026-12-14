"use client";

import {
  cloneElement,
  isValidElement,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  RiCheckLine,
  RiEyeLine,
  RiEyeOffLine,
  RiKey2Line,
  RiLockPasswordLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { Input, InputBase, TextField } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Notification } from "@/components/base/notification/notification";
import { useResetUserPasswordMutation } from "@/hooks/api-hooks";
import { toast } from "@/hooks/use-toast";

type ClickableProps = { onClick?: (event: MouseEvent<HTMLElement>) => void };

export function ResetPasswordDialog({
  userId,
  userName,
  trigger,
  defaultOpen = false,
}: {
  userId: string;
  userName: string;
  trigger: ReactNode;
  defaultOpen?: boolean;
}) {
  const resetPassword = useResetUserPasswordMutation();
  const [open, setOpen] = useState(defaultOpen);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [generatedPassword, setGeneratedPassword] = useState("");
  const formId = `reset-password-${userId}`;

  const checks = [
    { label: "8 caracteres", valid: password.length >= 8 },
    { label: "Una mayúscula", valid: /[A-Z]/.test(password) },
    { label: "Un carácter especial", valid: /[^A-Za-z0-9]/.test(password) },
  ];

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setPassword("");
      setConfirmation("");
      setError("");
      setShowPassword(false);
      setGeneratedPassword("");
    }
  }

  async function generateTemporaryPassword() {
    setError("");
    try {
      const result = await resetPassword.mutateAsync({ id: userId });
      setGeneratedPassword(result.temporaryPassword);
      setPassword("");
      setConfirmation("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No fue posible generar la contraseña temporal.",
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (!/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      setError("Incluye al menos una mayúscula y un carácter especial.");
      return;
    }
    if (password !== confirmation) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    try {
      await resetPassword.mutateAsync({ id: userId, newPassword: password });
      handleOpenChange(false);
      toast({
        title: "Contraseña restablecida",
        description: `La nueva contraseña de ${userName} ya está activa.`,
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "No fue posible restablecer la contraseña.",
      );
    }
  }

  const opener = isValidElement<ClickableProps>(trigger) ? (
    cloneElement(trigger as ReactElement<ClickableProps>, {
      onClick: (event: MouseEvent<HTMLElement>) => {
        trigger.props.onClick?.(event);
        if (!event.defaultPrevented) setOpen(true);
      },
    })
  ) : (
    <span role="presentation" onClick={() => setOpen(true)}>
      {trigger}
    </span>
  );

  return (
    <>
      {opener}
      <Modal isOpen={open} onOpenChange={handleOpenChange} size="md">
        <ModalHeader
          icon={RiLockPasswordLine}
          title="Restablecer contraseña"
          description={`Define una nueva contraseña segura para ${userName}.`}
          closeLabel="Cerrar"
        />
        <ModalBody>
          <form id={formId} onSubmit={handleSubmit} className="flex flex-col gap-4">
            {generatedPassword && (
              <div className="flex flex-col gap-2 rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
                <p className="text-caption-1-semibold tracking-wide text-accent-500 uppercase">
                  Contraseña temporal generada
                </p>
                <code className="block rounded-xl bg-background-primary-default px-3 py-2 text-headline-semibold break-all text-text-primary">
                  {generatedPassword}
                </code>
                <p className="text-body-2-regular text-text-tertiary">
                  Compártela de forma segura. Se solicitará cambiarla al iniciar sesión.
                </p>
              </div>
            )}

            <TextField
              value={password}
              onChange={(value) => {
                setPassword(value);
                setError("");
              }}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              autoFocus
            >
              <Label>Nueva contraseña</Label>
              <InputBase
                placeholder="Mínimo 8 caracteres"
                leadingIcon={RiKey2Line}
                trailingAddon={
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    iconOnly
                    leadingIcon={showPassword ? RiEyeOffLine : RiEyeLine}
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    onClick={() => setShowPassword((value) => !value)}
                  />
                }
              />
            </TextField>

            <Input
              label="Confirmar contraseña"
              value={confirmation}
              onChange={(value) => {
                setConfirmation(value);
                setError("");
              }}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repite la nueva contraseña"
            />

            <div className="flex flex-wrap gap-1.5" aria-label="Requisitos de la contraseña">
              {checks.map((check) => (
                <Chip
                  key={check.label}
                  variant="caption"
                  color={check.valid ? "lime" : "neutral"}
                  className="gap-1"
                >
                  {check.valid && <RiCheckLine className="size-3.5" aria-hidden />}
                  {check.label}
                </Chip>
              ))}
            </div>

            {error && (
              <Notification
                role="alert"
                status="error"
                dismissible={false}
                title="No se pudo restablecer"
                description={error}
                className="w-full max-w-none"
              />
            )}
          </form>
        </ModalBody>
        <ModalFooter className="sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            leadingIcon={RiRefreshLine}
            onClick={() => void generateTemporaryPassword()}
            disabled={resetPassword.isPending}
          >
            Generar automáticamente
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form={formId}
              leadingIcon={RiKey2Line}
              disabled={resetPassword.isPending}
            >
              {resetPassword.isPending ? "Restableciendo…" : "Restablecer contraseña"}
            </Button>
          </div>
        </ModalFooter>
      </Modal>
    </>
  );
}

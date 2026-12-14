'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { RiCalendarCheckLine, RiCheckboxCircleLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Input } from '@/components/base/input/input';
import { HintText } from '@/components/base/input/hint-text';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { DatePicker } from '@/components/shared/DatePicker';
import { useCredentialTransitionMutation } from '@/hooks/api-workflow-hooks';
import { toast } from '@/hooks/use-toast';

export const DEFAULT_PICKUP_LOCATION = 'Ventanilla 3';

/**
 * "Marcar lista" action. Every card marked ready gets a specific pickup date
 * (and window, "Ventanilla 3" by default) that is notified to the applicant.
 */
export function MarkReadyButton({
  credentialId,
  disabled,
  label = 'Marcar lista',
}: {
  credentialId: string;
  disabled?: boolean;
  label?: string;
}) {
  const mutation = useCredentialTransitionMutation(credentialId);
  const [open, setOpen] = useState(false);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupLocation, setPickupLocation] = useState(DEFAULT_PICKUP_LOCATION);
  const today = format(new Date(), 'yyyy-MM-dd');
  const isValidDate = Boolean(pickupDate) && pickupDate >= today;

  const submit = () => {
    if (!isValidDate) return;
    mutation.mutate(
      {
        transition: 'mark_ready',
        // Noon Panama time keeps the calendar day stable across time zones.
        pickupScheduledAt: `${pickupDate}T12:00:00-05:00`,
        pickupLocation: pickupLocation.trim() || DEFAULT_PICKUP_LOCATION,
      },
      {
        onSuccess: () => {
          toast({
            title: 'Credencial lista para retiro',
            description: `Retiro asignado para el ${pickupDate} en ${pickupLocation.trim() || DEFAULT_PICKUP_LOCATION}`,
          });
          setOpen(false);
        },
        onError: (error) =>
          toast({
            title: 'No se pudo marcar lista',
            description: error instanceof Error ? error.message : undefined,
            variant: 'destructive',
          }),
      },
    );
  };

  return (
    <>
      <Button
        size="small"
        leadingIcon={RiCheckboxCircleLine}
        disabled={disabled || mutation.isPending}
        onClick={() => {
          setPickupDate('');
          setPickupLocation(DEFAULT_PICKUP_LOCATION);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Modal isOpen={open} onOpenChange={setOpen} size="md">
        <ModalHeader
          icon={RiCalendarCheckLine}
          title="Asignar fecha de retiro"
          description="Se notificará al solicitante la fecha y el lugar para retirar el carné."
          closeLabel="Cerrar"
        />
        <ModalBody>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-body-medium text-text-primary">
                Fecha de retiro <span className="text-text-error-primary">*</span>
              </span>
              <DatePicker
                value={pickupDate}
                onChange={setPickupDate}
                placeholder="Seleccione la fecha"
                minYear={new Date().getFullYear()}
              />
              {pickupDate && !isValidDate && (
                <HintText isInvalid>La fecha no puede estar en el pasado.</HintText>
              )}
            </div>
            <Input
              label="Lugar de retiro"
              value={pickupLocation}
              maxLength={120}
              onChange={setPickupLocation}
            />
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!isValidDate || mutation.isPending}>
            Confirmar
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import {
  EventStatus,
  UniformType,
  createEventSchema,
  type CreateEventInput,
} from '@eventos-alfa/shared';
import { Button, Card, CardContent, Input, Label, Select, Textarea } from '@/components/ui';
import { PageHeader } from '@/components/shared';
import { useCreateEvent, useEvent, useSupervisors, useUpdateEvent } from '@/hooks/use-data';

function toTimeLocal(iso?: string) {
  if (!iso) return '18:00';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '18:00';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function EventEditor({ eventId }: { eventId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(eventId);
  const { data: event, isLoading } = useEvent(eventId ?? '');
  const { data: supervisorsData } = useSupervisors();
  const supervisors = Array.isArray(supervisorsData)
    ? supervisorsData
    : ((supervisorsData as any)?.data ?? []);
  const create = useCreateEvent();
  const update = useUpdateEvent(eventId ?? '');
  const form = useForm<CreateEventInput>({
    resolver: zodResolver(createEventSchema) as any,
    defaultValues: {
      name: '',
      description: '',
      date: new Date().toISOString().slice(0, 10),
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      placeName: '',
      address: '',
      requiredOfficers: 10,
      uniformType: UniformType.FORMAL,
      paymentAmount: 45000,
      autoApproveApplications: false,
      supervisorIds: [],
      status: EventStatus.ACTIVE,
      observations: '',
    },
  });
  const selectedSupervisors = form.watch('supervisorIds') ?? [];

  useEffect(() => {
    if (!event || !isEdit) return;
    form.reset({
      name: event.name ?? '',
      description: event.description ?? '',
      date: String(event.date).slice(0, 10),
      startTime: event.startTime ?? new Date().toISOString(),
      endTime: event.endTime ?? new Date().toISOString(),
      placeName: event.placeName ?? '',
      address: event.address ?? '',
      requiredOfficers: Number(event.requiredOfficers ?? 1),
      uniformType: event.uniformType ?? UniformType.FORMAL,
      paymentAmount: Number(event.paymentAmount ?? 0),
      autoApproveApplications: Boolean(event.autoApproveApplications),
      supervisorIds: (event.supervisors ?? []).map((s: any) => s.userId ?? s.id).filter(Boolean),
      status: event.status ?? EventStatus.DRAFT,
      observations: event.observations ?? '',
    });
    const startEl = document.getElementById('startTimeLocal') as HTMLInputElement | null;
    const endEl = document.getElementById('endTimeLocal') as HTMLInputElement | null;
    if (startEl) startEl.value = toTimeLocal(event.startTime);
    if (endEl) endEl.value = toTimeLocal(event.endTime);
  }, [event, form, isEdit]);

  const pending = create.isPending || update.isPending;

  const onSubmit = form.handleSubmit(async (values) => {
    const date = values.date.slice(0, 10);
    const startLocal = (document.getElementById('startTimeLocal') as HTMLInputElement)?.value;
    const endLocal = (document.getElementById('endTimeLocal') as HTMLInputElement)?.value;
    const startTime = new Date(`${date}T${startLocal || '18:00'}:00`).toISOString();
    const endTime = new Date(`${date}T${endLocal || '23:00'}:00`).toISOString();
    const body = {
      ...values,
      date,
      startTime,
      endTime,
      requiredOfficers: Number(values.requiredOfficers),
      paymentAmount: Number(values.paymentAmount),
      supervisorIds: values.supervisorIds ?? [],
    };

    if (isEdit && eventId) {
      update.mutate(body, {
        onSuccess: () => {
          toast.success('Evento actualizado');
          router.push(`/events/${eventId}`);
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : 'No se pudo guardar'),
      });
      return;
    }

    create.mutate(body, {
      onSuccess: (created: any) => {
        toast.success('Evento creado');
        router.push(`/events/${created.id}`);
      },
      onError: (e) => toast.error(e instanceof Error ? e.message : 'No se pudo crear'),
    });
  });

  if (isEdit && isLoading) return <p className="muted">Cargando evento…</p>;

  return (
    <>
      <PageHeader
        title={isEdit ? 'Editar evento' : 'Nuevo evento'}
        description={
          isEdit
            ? 'Actualiza cupos, horario, pago o estado de la operación.'
            : 'Publica una operación y define cupos, pago y ubicación.'
        }
      />
      <Card>
        <CardContent>
          <form className="grid gap-5 md:grid-cols-2" onSubmit={onSubmit}>
            <div className="md:col-span-2">
              <Label>Nombre</Label>
              <Input {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="mt-1 text-xs text-rose-600">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div>
              <Label>Lugar</Label>
              <Input {...form.register('placeName')} />
            </div>
            <div>
              <Label>Dirección</Label>
              <Input {...form.register('address')} />
            </div>
            <div>
              <Label>Fecha</Label>
              <Input type="date" {...form.register('date')} />
            </div>
            <div>
              <Label>Hora inicio</Label>
              <Input id="startTimeLocal" type="time" defaultValue={toTimeLocal(form.getValues('startTime'))} />
            </div>
            <div>
              <Label>Hora fin</Label>
              <Input id="endTimeLocal" type="time" defaultValue={toTimeLocal(form.getValues('endTime'))} />
            </div>
            <div>
              <Label>Oficiales requeridos</Label>
              <Input type="number" {...form.register('requiredOfficers', { valueAsNumber: true })} />
            </div>
            <div>
              <Label>Pago por oficial (₡)</Label>
              <Input type="number" {...form.register('paymentAmount', { valueAsNumber: true })} />
            </div>
            <div>
              <Label>Uniforme</Label>
              <Select {...form.register('uniformType')}>
                <option value={UniformType.FORMAL}>Formal</option>
                <option value={UniformType.TACTICAL}>Táctico</option>
                <option value={UniformType.EVENT_BRANDED}>Marca del evento</option>
                <option value={UniformType.CIVIL}>Civil</option>
              </Select>
            </div>
            <div>
              <Label>Estado</Label>
              <Select {...form.register('status')}>
                <option value={EventStatus.DRAFT}>Borrador</option>
                <option value={EventStatus.ACTIVE}>Activo</option>
                <option value={EventStatus.FINISHED}>Finalizado</option>
                <option value={EventStatus.CANCELLED}>Cancelado</option>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label>Descripción</Label>
              <Textarea {...form.register('description')} />
              {form.formState.errors.description && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>
            <div className="md:col-span-2">
              <Label>Observaciones</Label>
              <Textarea {...form.register('observations')} />
            </div>
            <div className="md:col-span-2">
              <Label>Supervisores</Label>
              <div className="mt-2 max-h-48 space-y-2 overflow-auto rounded-xl border p-3">
                {supervisors.length ? (
                  supervisors.map((s: { id: string; fullName: string; email: string }) => {
                    const checked = selectedSupervisors.includes(s.id);
                    return (
                      <label key={s.id} className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...selectedSupervisors, s.id]
                              : selectedSupervisors.filter((id) => id !== s.id);
                            form.setValue('supervisorIds', next, { shouldDirty: true });
                          }}
                        />
                        <span>
                          {s.fullName}{' '}
                          <span className="muted">({s.email})</span>
                        </span>
                      </label>
                    );
                  })
                ) : (
                  <p className="text-sm muted">No hay supervisores disponibles.</p>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" {...form.register('autoApproveApplications')} />
              Aprobar postulaciones automáticamente cuando haya cupo
            </label>
            <Button className="md:col-span-2" type="submit" disabled={pending}>
              {pending ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Publicar evento'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

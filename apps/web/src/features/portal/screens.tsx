'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BarChart3, Plus } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import {
  ApplicationStatus,
  DOCUMENT_TYPE_LABELS,
  DocumentType,
  OfficerStatus,
  Permission,
  REQUIRED_OFFICER_DOCUMENTS,
  officerProfileSchema,
  type OfficerProfileInput,
} from '@eventos-alfa/shared';
import { Button, Card, CardContent, Input, Label, Select, Table } from '@/components/ui';
import {
  ConfirmDialog,
  DocumentUploader,
  EmptyState,
  EventCard,
  KPIStat,
  OfficerStatusTimeline,
  PageHeader,
  PermissionGate,
  StatusBadge,
} from '@/components/shared';
import {
  useApplications,
  useApplyToEvent,
  useAssignOfficerToEvent,
  useAvailableEvents,
  useChangeOfficerStatus,
  useConfirmApplication,
  useConfirmBackupApplication,
  useDashboardKPIs,
  useEvent,
  useEvents,
  useMarkAttendance,
  useMyOfficerProfile,
  useOfficerDossier,
  useOfficers,
  usePresignedUpload,
  useRejectApplication,
  useSaveOfficerProfile,
} from '@/hooks/use-data';
import { useAuth } from '@/hooks/use-auth';

const unwrap = (data: any) => (Array.isArray(data) ? data : (data?.data ?? []));

export function OfficerEvents() {
  const { data, isLoading } = useAvailableEvents();
  const [selected, setSelected] = useState<any>();
  const apply = useApplyToEvent();
  const events = unwrap(data);
  return (
    <>
      <PageHeader
        title="Eventos disponibles"
        description="Encuentra oportunidades que coinciden con tu perfil."
      />
      {isLoading ? (
        <p className="muted">Cargando eventos…</p>
      ) : events.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event: any) => (
            <EventCard key={event.id} event={event} onApply={() => setSelected(event)} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No hay eventos disponibles"
          description="Vuelve pronto para conocer nuevas asignaciones."
        />
      )}
      <ConfirmDialog
        open={Boolean(selected)}
        title={`¿Aplicar a ${selected?.name}?`}
        onCancel={() => setSelected(undefined)}
        onConfirm={() => {
          apply.mutate(
            { eventId: selected.id },
            {
              onSuccess: () => toast.success('Tu solicitud fue enviada'),
              onError: (e) => toast.error(e instanceof Error ? e.message : 'No se pudo aplicar'),
            },
          );
          setSelected(undefined);
        }}
      />
    </>
  );
}

export function OfficerApplications() {
  const { data } = useApplications();
  const rows = unwrap(data);
  return (
    <>
      <PageHeader title="Mis solicitudes" description="Consulta el estado de tus aplicaciones." />
      {rows.length ? (
        <Card>
          <CardContent>
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Evento</th>
                  <th>Fecha</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x: any) => (
                  <tr key={x.id} className="border-b last:border-0">
                    <td className="py-4 font-medium">{x.event?.name ?? x.eventName}</td>
                    <td>{String(x.event?.date ?? x.createdAt ?? '').slice(0, 10)}</td>
                    <td>
                      <StatusBadge status={x.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <EmptyState />
      )}
    </>
  );
}

export function OfficerProfile() {
  const { data: profile, isLoading } = useMyOfficerProfile();
  const save = useSaveOfficerProfile();
  const upload = usePresignedUpload();
  const { user } = useAuth();
  const form = useForm<OfficerProfileInput>({
    resolver: zodResolver(officerProfileSchema) as any,
    values: profile
      ? {
          fullName: profile.fullName ?? user?.fullName ?? '',
          identification: profile.identification ?? '',
          birthDate: profile.birthDate ? String(profile.birthDate).slice(0, 10) : '',
          email: profile.email ?? user?.email ?? '',
          phone: profile.phone ?? '',
          address: profile.address ?? '',
          bankName: profile.bankName ?? '',
          bankAccountNumber: profile.bankAccountNumber ?? '',
          sinpeNumber: profile.sinpeNumber ?? '',
          emergencyContactName: profile.emergencyContactName ?? '',
          emergencyContactPhone: profile.emergencyContactPhone ?? '',
        }
      : undefined,
  });

  const uploadedTypes = useMemo(
    () => new Set((profile?.documents ?? []).map((d: any) => d.type as string)),
    [profile],
  );

  if (isLoading) return <p className="muted">Cargando expediente…</p>;

  return (
    <>
      <PageHeader
        title="Mi expediente"
        description="Completa tus datos y documentos obligatorios para poder aplicar a eventos."
        actions={
          <div className="flex items-center gap-3">
            {profile?.status && <StatusBadge status={profile.status} />}
            <Button
              onClick={form.handleSubmit((values) =>
                save.mutate(values, {
                  onSuccess: () => toast.success('Perfil guardado'),
                  onError: (e) =>
                    toast.error(e instanceof Error ? e.message : 'No se pudo guardar'),
                }),
              )}
              disabled={save.isPending}
            >
              Guardar cambios
            </Button>
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['fullName', 'Nombre completo'],
                ['identification', 'Identificación'],
                ['birthDate', 'Fecha de nacimiento'],
                ['email', 'Correo electrónico'],
                ['phone', 'Teléfono'],
                ['address', 'Dirección'],
                ['bankName', 'Banco'],
                ['bankAccountNumber', 'Número de cuenta'],
                ['sinpeNumber', 'Número SINPE'],
                ['emergencyContactName', 'Contacto de emergencia'],
                ['emergencyContactPhone', 'Teléfono de emergencia'],
              ] as const
            ).map(([name, label]) => (
              <div key={name} className={name === 'address' ? 'sm:col-span-2' : undefined}>
                <Label htmlFor={name}>{label}</Label>
                <Input
                  id={name}
                  type={name === 'birthDate' ? 'date' : name === 'email' ? 'email' : 'text'}
                  {...form.register(name)}
                />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <h2 className="font-semibold">Documentos obligatorios</h2>
            <p className="mt-1 text-sm muted">
              Debes subir todos para enviar tu expediente a revisión.
            </p>
            <div className="mt-5 space-y-4">
              {REQUIRED_OFFICER_DOCUMENTS.map((type) => (
                <div key={type} className="rounded-xl border p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{DOCUMENT_TYPE_LABELS[type]}</p>
                    {uploadedTypes.has(type) ? (
                      <span className="text-xs font-medium text-emerald-600">Listo</span>
                    ) : (
                      <span className="text-xs font-medium text-amber-600">Pendiente</span>
                    )}
                  </div>
                  <DocumentUploader
                    label={uploadedTypes.has(type) ? 'Reemplazar archivo' : 'Subir archivo'}
                    onFile={(file) => {
                      if (!profile?.id) {
                        toast.error('Guarda primero tus datos personales');
                        return;
                      }
                      upload.mutate(
                        { file, type, officerId: profile.id },
                        {
                          onSuccess: (res) =>
                            toast.success(
                              res.mockedStorage
                                ? 'Documento registrado (almacenamiento mock local)'
                                : 'Documento cargado',
                            ),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : 'Error al subir'),
                        },
                      );
                    }}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export function StaffDashboard() {
  const { data } = useDashboardKPIs();
  const stats = data ?? {};
  const chart = [
    { n: 'Pend.', v: stats.officersByStatus?.PENDING ?? 0 },
    { n: 'Revisión', v: stats.officersByStatus?.UNDER_REVIEW ?? 0 },
    { n: 'Aprob.', v: stats.officersByStatus?.APPROVED ?? 0 },
    { n: 'Rech.', v: stats.officersByStatus?.REJECTED ?? 0 },
  ];
  return (
    <>
      <PageHeader
        title="Resumen operativo"
        description="Visibilidad sobre la operación de oficiales y eventos."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KPIStat
          label="Oficiales aprobados"
          value={stats.officersByStatus?.APPROVED ?? 0}
        />
        <KPIStat label="Eventos activos" value={stats.eventsActive ?? 0} />
        <KPIStat
          label="Solicitudes pendientes"
          value={stats.applicationsPipeline?.PENDING ?? 0}
        />
        <KPIStat
          label="Tasa de asistencia"
          value={`${Math.round((stats.attendanceRate ?? 0) * 100)}%`}
        />
      </div>
      <Card className="mt-6">
        <CardContent>
          <div className="mb-5 flex items-center gap-2">
            <BarChart3 size={18} className="text-brand-600" />
            <h2 className="font-semibold">Pipeline de oficiales</h2>
          </div>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={chart}>
                <XAxis dataKey="n" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="v" fill="#4169e1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export function Officers() {
  const [search, setSearch] = useState('');
  const { data } = useOfficers(search);
  const rows = unwrap(data);
  return (
    <>
      <PageHeader
        title="Oficiales"
        description="Administra expedientes, estado y disponibilidad."
      />
      <div className="mb-4 max-w-sm">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o correo…"
        />
      </div>
      <Card>
        <CardContent>
          {rows.length ? (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Oficial</th>
                  <th>Contacto</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x: any) => (
                  <tr key={x.id} className="border-b last:border-0">
                    <td className="py-4 font-medium">{x.fullName}</td>
                    <td>{x.email}</td>
                    <td>
                      <StatusBadge status={x.status ?? OfficerStatus.PENDING} />
                    </td>
                    <td>
                      <Link className="text-sm text-brand-600" href={`/officers/${x.id}`}>
                        Ver expediente
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function OfficerDossier({ id }: { id: string }) {
  const { data: officer, isLoading, refetch } = useOfficerDossier(id);
  const changeStatus = useChangeOfficerStatus();
  const [tab, setTab] = useState('Documentos');
  const [status, setStatus] = useState<OfficerStatus>(OfficerStatus.APPROVED);
  const [reason, setReason] = useState('Aprobado tras revisión documental');

  if (isLoading) return <p className="muted">Cargando expediente…</p>;
  if (!officer) return <EmptyState title="Oficial no encontrado" />;

  return (
    <>
      <PageHeader
        title={officer.fullName}
        description={officer.email}
        actions={
          <PermissionGate permission={Permission.OFFICERS_REVIEW}>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <Label>Nuevo estado</Label>
                <Select
                  className="w-48"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OfficerStatus)}
                >
                  {Object.values(OfficerStatus).map((s) => (
                    <option key={s} value={s}>
                      {s.replaceAll('_', ' ')}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Motivo</Label>
                <Input className="w-64" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
              <Button
                disabled={changeStatus.isPending}
                onClick={() =>
                  changeStatus.mutate(
                    { id, status, reason },
                    {
                      onSuccess: async () => {
                        toast.success('Estado actualizado');
                        await refetch();
                      },
                      onError: (e) =>
                        toast.error(e instanceof Error ? e.message : 'No se pudo actualizar'),
                    },
                  )
                }
              >
                Guardar estado
              </Button>
            </div>
          </PermissionGate>
        }
      />
      <div className="mb-4 flex items-center gap-3">
        <StatusBadge status={officer.status} />
        <span className="text-sm muted">
          {officer.counts?.documents ?? 0} docs · {officer.counts?.attendance ?? 0} asistencias
        </span>
      </div>
      <div className="mb-4 flex gap-2 overflow-auto">
        {['Documentos', 'Eventos', 'Historial', 'Incidentes', 'Notas'].map((x) => (
          <Button
            key={x}
            size="sm"
            variant={tab === x ? 'default' : 'outline'}
            onClick={() => setTab(x)}
          >
            {x}
          </Button>
        ))}
      </div>
      <Card>
        <CardContent>
          {tab === 'Documentos' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(officer.documents ?? []).length ? (
                (officer.documents ?? []).map((doc: any) => (
                  <div key={doc.id} className="rounded-xl border p-4">
                    <p className="font-medium">
                      {DOCUMENT_TYPE_LABELS[doc.type as DocumentType] ?? doc.type}
                    </p>
                    <p className="mt-1 text-sm muted">{doc.fileName}</p>
                  </div>
                ))
              ) : (
                <EmptyState title="Sin documentos" description="El oficial aún no ha subido archivos." />
              )}
            </div>
          )}
          {tab === 'Eventos' && (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Evento</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {(officer.applications ?? []).map((a: any) => (
                  <tr key={a.id} className="border-b">
                    <td className="py-3">{a.event?.name}</td>
                    <td>
                      <StatusBadge status={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {tab === 'Historial' && (
            <OfficerStatusTimeline
              entries={(officer.statusHistory ?? []).map((h: any) => ({
                status: h.toStatus,
                date: String(h.createdAt).slice(0, 19).replace('T', ' '),
                note: h.reason,
              }))}
            />
          )}
          {tab === 'Incidentes' && <EmptyState title="Sin incidentes" />}
          {tab === 'Notas' && <EmptyState title="Sin notas" />}
        </CardContent>
      </Card>
    </>
  );
}

export function Events({ staff = false }: { staff?: boolean }) {
  const { data } = staff ? useEvents() : useAvailableEvents();
  const rows = unwrap(data);
  return (
    <>
      <PageHeader
        title={staff ? 'Eventos' : 'Eventos disponibles'}
        description={
          staff
            ? 'Planifica y cubre cada operación. Ve confirmados vs. cupos faltantes.'
            : 'Oportunidades abiertas para ti.'
        }
        actions={
          staff ? (
            <Link href="/events/new">
              <Button>
                <Plus size={16} />
                Nuevo evento
              </Button>
            </Link>
          ) : undefined
        }
      />
      {rows.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((e: any) =>
            staff ? (
              <Link key={e.id} href={`/events/${e.id}`} className="block transition hover:opacity-95">
                <EventCard event={e} />
              </Link>
            ) : (
              <EventCard key={e.id} event={e} />
            ),
          )}
        </div>
      ) : (
        <EmptyState title="No hay eventos para mostrar" />
      )}
    </>
  );
}

export function EventDetail({ id }: { id: string }) {
  const { data: event, isLoading, refetch } = useEvent(id);
  const { data: officersData } = useOfficers('');
  const assign = useAssignOfficerToEvent();
  const confirm = useConfirmApplication();
  const confirmBackup = useConfirmBackupApplication();
  const reject = useRejectApplication();
  const attendance = useMarkAttendance();
  const [officerId, setOfficerId] = useState('');
  const [role, setRole] = useState<'TITULAR' | 'BACKUP'>('TITULAR');

  const officers = unwrap(officersData).filter((o: any) => o.status === OfficerStatus.APPROVED);
  const assignedIds = new Set(
    (event?.applications ?? []).map((a: any) => a.officerId ?? a.officer?.id),
  );
  const availableOfficers = officers.filter((o: any) => !assignedIds.has(o.id));

  if (isLoading) return <p className="muted">Cargando evento…</p>;
  if (!event) return <EmptyState title="Evento no encontrado" />;

  const titulares = event.roster?.titulares ?? [];
  const backups = event.roster?.backups ?? [];
  const pending = event.roster?.pending ?? [];

  return (
    <>
      <PageHeader
        title={event.name}
        description={`${event.placeName} · ${String(event.date).slice(0, 10)}`}
        actions={
          <div className="flex gap-2">
            <Link href={`/events/${id}/edit`}>
              <Button variant="outline">Editar</Button>
            </Link>
            <Link href="/events">
              <Button variant="outline">Volver</Button>
            </Link>
          </div>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KPIStat
          label="Titulares confirmados"
          value={`${event.confirmedCount ?? 0}/${event.requiredOfficers}`}
        />
        <KPIStat label="Cupos libres" value={event.slotsLeft ?? 0} />
        <KPIStat label="Backup" value={event.backupCount ?? backups.length} />
      </div>

      <PermissionGate permission={Permission.APPLICATIONS_CONFIRM}>
        <Card className="mb-6">
          <CardContent className="grid gap-4 md:grid-cols-[1fr_180px_auto] md:items-end">
            <div>
              <Label>Agregar oficial aprobado</Label>
              <Select value={officerId} onChange={(e) => setOfficerId(e.target.value)}>
                <option value="">Selecciona un oficial…</option>
                {availableOfficers.map((o: any) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName} · {o.identification}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Rol</Label>
              <Select
                value={role}
                onChange={(e) => setRole(e.target.value as 'TITULAR' | 'BACKUP')}
              >
                <option value="TITULAR">Titular</option>
                <option value="BACKUP">Backup</option>
              </Select>
            </div>
            <Button
              disabled={!officerId || assign.isPending}
              onClick={() =>
                assign.mutate(
                  { eventId: id, officerId, role },
                  {
                    onSuccess: async () => {
                      toast.success(
                        role === 'BACKUP'
                          ? 'Backup asignado. Se envió correo al oficial.'
                          : 'Titular asignado. Se envió correo al oficial.',
                      );
                      setOfficerId('');
                      await refetch();
                    },
                    onError: (e) =>
                      toast.error(e instanceof Error ? e.message : 'No se pudo asignar'),
                  },
                )
              }
            >
              Asignar
            </Button>
          </CardContent>
        </Card>
      </PermissionGate>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent>
            <h2 className="mb-4 font-semibold">Oficiales titulares</h2>
            {titulares.length ? (
              <Table>
                <thead>
                  <tr className="border-b text-xs uppercase muted">
                    <th className="pb-3">Oficial</th>
                    <th>Contacto</th>
                    <th>Estado</th>
                    <th>Asistencia</th>
                  </tr>
                </thead>
                <tbody>
                  {titulares.map((a: any) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="py-3 font-medium">{a.officer?.fullName}</td>
                      <td className="text-sm">{a.officer?.phone ?? a.officer?.email}</td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="space-x-1">
                        <Button
                          size="sm"
                          disabled={attendance.isPending}
                          onClick={() =>
                            attendance.mutate(
                              { id: a.id, status: 'ATTENDED' },
                              {
                                onSuccess: async () => {
                                  toast.success('Asistencia marcada');
                                  await refetch();
                                },
                                onError: (e) =>
                                  toast.error(e instanceof Error ? e.message : 'Error'),
                              },
                            )
                          }
                        >
                          Asistió
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={attendance.isPending}
                          onClick={() =>
                            attendance.mutate(
                              { id: a.id, status: 'NO_SHOW' },
                              {
                                onSuccess: async () => {
                                  toast.success('Marcado como no asistió');
                                  await refetch();
                                },
                                onError: (e) =>
                                  toast.error(e instanceof Error ? e.message : 'Error'),
                              },
                            )
                          }
                        >
                          No asistió
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Sin titulares" description="Asigna oficiales o confirma solicitudes." />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <h2 className="mb-4 font-semibold">Oficiales backup</h2>
            {backups.length ? (
              <Table>
                <thead>
                  <tr className="border-b text-xs uppercase muted">
                    <th className="pb-3">Oficial</th>
                    <th>Contacto</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((a: any) => (
                    <tr key={a.id} className="border-b last:border-0">
                      <td className="py-3 font-medium">{a.officer?.fullName}</td>
                      <td className="text-sm">{a.officer?.phone ?? a.officer?.email}</td>
                      <td>
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState
                title="Sin backups"
                description="Agrega oficiales de respaldo desde el selector superior."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardContent>
          <h2 className="mb-4 font-semibold">Pendientes / lista de espera</h2>
          {pending.length ? (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Oficial</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pending.map((a: any) => (
                  <tr key={a.id} className="border-b last:border-0">
                    <td className="py-3 font-medium">{a.officer?.fullName}</td>
                    <td>
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="space-x-2">
                      <Button
                        size="sm"
                        disabled={confirm.isPending}
                        onClick={() =>
                          confirm.mutate(
                            { id: a.id },
                            {
                              onSuccess: async () => {
                                toast.success('Confirmado como titular. Correo enviado.');
                                await refetch();
                              },
                              onError: (e) =>
                                toast.error(e instanceof Error ? e.message : 'Error'),
                            },
                          )
                        }
                      >
                        Titular
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={confirmBackup.isPending}
                        onClick={() =>
                          confirmBackup.mutate(
                            { id: a.id },
                            {
                              onSuccess: async () => {
                                toast.success('Confirmado como backup. Correo enviado.');
                                await refetch();
                              },
                              onError: (e) =>
                                toast.error(e instanceof Error ? e.message : 'Error'),
                            },
                          )
                        }
                      >
                        Backup
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={reject.isPending}
                        onClick={() =>
                          reject.mutate(
                            { id: a.id },
                            {
                              onSuccess: async () => {
                                toast.success('Solicitud rechazada');
                                await refetch();
                              },
                              onError: (e) =>
                                toast.error(e instanceof Error ? e.message : 'Error'),
                            },
                          )
                        }
                      >
                        Rechazar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Sin pendientes" />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function Applications() {
  const { data, refetch } = useApplications();
  const confirm = useConfirmApplication();
  const confirmBackup = useConfirmBackupApplication();
  const reject = useRejectApplication();
  const rows = unwrap(data);
  return (
    <>
      <PageHeader
        title="Solicitudes"
        description="Confirma como titular o backup. El oficial recibe correo automático."
      />
      <Card>
        <CardContent>
          {rows.length ? (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Oficial</th>
                  <th>Evento</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x: any) => (
                  <tr key={x.id} className="border-b">
                    <td className="py-4 font-medium">{x.officer?.fullName ?? 'Oficial'}</td>
                    <td>
                      <Link className="text-brand-600" href={`/events/${x.event?.id}`}>
                        {x.event?.name ?? 'Evento'}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge status={x.status ?? ApplicationStatus.PENDING} />
                    </td>
                    <td className="space-x-2">
                      {x.status === ApplicationStatus.PENDING ||
                      x.status === ApplicationStatus.WAITLISTED ? (
                        <>
                          <Button
                            size="sm"
                            disabled={confirm.isPending || confirmBackup.isPending || reject.isPending}
                            onClick={() =>
                              confirm.mutate(
                                { id: x.id },
                                {
                                  onSuccess: async () => {
                                    toast.success('Aprobado titular. Correo enviado al oficial.');
                                    await refetch();
                                  },
                                  onError: (e) =>
                                    toast.error(
                                      e instanceof Error ? e.message : 'No se pudo confirmar',
                                    ),
                                },
                              )
                            }
                          >
                            Titular
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={confirm.isPending || confirmBackup.isPending || reject.isPending}
                            onClick={() =>
                              confirmBackup.mutate(
                                { id: x.id },
                                {
                                  onSuccess: async () => {
                                    toast.success('Aprobado backup. Correo enviado al oficial.');
                                    await refetch();
                                  },
                                  onError: (e) =>
                                    toast.error(
                                      e instanceof Error ? e.message : 'No se pudo confirmar backup',
                                    ),
                                },
                              )
                            }
                          >
                            Backup
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={confirm.isPending || confirmBackup.isPending || reject.isPending}
                            onClick={() =>
                              reject.mutate(
                                { id: x.id, notes: 'Rechazado por staff' },
                                {
                                  onSuccess: async () => {
                                    toast.success('Solicitud rechazada');
                                    await refetch();
                                  },
                                  onError: (e) =>
                                    toast.error(
                                      e instanceof Error ? e.message : 'No se pudo rechazar',
                                    ),
                                },
                              )
                            }
                          >
                            Rechazar
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs muted">Sin acciones</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState />
          )}
        </CardContent>
      </Card>
    </>
  );
}

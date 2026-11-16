'use client';

import { useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { toast } from 'sonner';
import { SystemRole } from '@eventos-alfa/shared';
import { Button, Card, CardContent, Input, Select, Table } from '@/components/ui';
import { EmptyState, PageHeader, StatusBadge } from '@/components/shared';
import {
  useAssignUserRoles,
  useAuditLogs,
  useNotifications,
  useReportExport,
  useRoles,
  useUsers,
} from '@/hooks/use-data';

const unwrap = (data: any) => (Array.isArray(data) ? data : (data?.data ?? []));

export function UsersAdmin() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const { data, isLoading, isFetching } = useUsers({
    q: debouncedSearch,
    role: roleFilter || undefined,
  });
  const { data: rolesData } = useRoles();
  const assign = useAssignUserRoles();
  const rows = unwrap(data);
  const roles = Array.isArray(rolesData) ? rolesData : unwrap(rolesData);
  const roleOptions = roles.length
    ? roles
    : Object.values(SystemRole).map((code) => ({ code, name: code }));

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <>
      <PageHeader title="Usuarios" description="Gestión de acceso y roles de la organización." />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o correo…"
            aria-label="Buscar usuarios"
          />
        </div>
        <Select
          className="w-full sm:w-52"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filtrar por rol"
        >
          <option value="">Todos los roles</option>
          {roleOptions.map((r: any) => (
            <option key={r.code} value={r.code}>
              {r.name ?? r.code}
            </option>
          ))}
        </Select>
      </div>
      <Card>
        <CardContent>
          {isLoading ? (
            <p className="muted text-sm">Cargando…</p>
          ) : rows.length ? (
            <>
              <p className="mb-3 text-xs muted">
                {rows.length} resultado{rows.length === 1 ? '' : 's'}
                {isFetching ? ' · actualizando…' : ''}
              </p>
              <Table>
                <thead>
                  <tr className="border-b text-xs uppercase muted">
                    <th className="pb-3">Usuario</th>
                    <th>Correo</th>
                    <th>Roles</th>
                    <th>Asignar</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u: any) => (
                    <tr key={u.id} className="border-b last:border-0">
                      <td className="py-4 font-medium">{u.fullName}</td>
                      <td>{u.email}</td>
                      <td className="space-x-1">
                        {(u.roles ?? []).map((r: any) => (
                          <StatusBadge
                            key={r.code ?? r.role?.code}
                            status={r.code ?? r.role?.code ?? 'ADMIN'}
                          />
                        ))}
                      </td>
                      <td>
                        <Select
                          className="w-40"
                          defaultValue=""
                          onChange={(e) => {
                            if (!e.target.value) return;
                            assign.mutate(
                              { id: u.id, roleCodes: [e.target.value] },
                              {
                                onSuccess: () => toast.success('Rol actualizado'),
                                onError: (err) =>
                                  toast.error(err instanceof Error ? err.message : 'Error'),
                              },
                            );
                          }}
                        >
                          <option value="">Cambiar rol…</option>
                          {roleOptions.map((r: any) => (
                            <option key={r.code} value={r.code}>
                              {r.name ?? r.code}
                            </option>
                          ))}
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </>
          ) : (
            <EmptyState
              title="Sin resultados"
              description={
                debouncedSearch || roleFilter
                  ? 'Prueba otro término o limpia el filtro de rol.'
                  : 'Cuando haya usuarios aparecerán aquí.'
              }
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function ReportsAdmin() {
  const exportReport = useReportExport();
  const [type, setType] = useState<'officers' | 'events' | 'applications'>('officers');

  const download = (format: 'csv' | 'excel' | 'pdf') =>
    exportReport.mutate(
      { format, type },
      {
        onSuccess: () => toast.success(`Exportación ${format.toUpperCase()} lista`),
        onError: (e) => toast.error(e instanceof Error ? e.message : 'Error al exportar'),
      },
    );

  return (
    <>
      <PageHeader
        title="Reportes"
        description="Exporta información operacional."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" disabled={exportReport.isPending} onClick={() => download('csv')}>
              <Download size={16} /> CSV
            </Button>
            <Button variant="outline" disabled={exportReport.isPending} onClick={() => download('excel')}>
              <Download size={16} /> Excel
            </Button>
            <Button variant="outline" disabled={exportReport.isPending} onClick={() => download('pdf')}>
              <Download size={16} /> PDF
            </Button>
          </div>
        }
      />
      <Card>
        <CardContent className="space-y-4">
          <div className="max-w-sm">
            <Select value={type} onChange={(e) => setType(e.target.value as any)}>
              <option value="officers">Oficiales</option>
              <option value="events">Eventos</option>
              <option value="applications">Solicitudes</option>
            </Select>
          </div>
          <p className="text-sm muted">
            El archivo se descarga con el conjunto de datos seleccionado.
          </p>
        </CardContent>
      </Card>
    </>
  );
}

export function NotificationsInbox() {
  const { data, isLoading } = useNotifications();
  const rows = unwrap(data);
  return (
    <>
      <PageHeader title="Notificaciones" description="Historial de avisos enviados a tu cuenta." />
      <Card>
        <CardContent>
          {isLoading ? (
            <p className="muted text-sm">Cargando…</p>
          ) : rows.length ? (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Título</th>
                  <th>Tipo</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n: any) => (
                  <tr key={n.id} className="border-b last:border-0">
                    <td className="py-4">
                      <p className="font-medium">{n.title}</p>
                      <p className="mt-1 text-sm muted whitespace-pre-line">{n.body}</p>
                    </td>
                    <td>
                      <StatusBadge status={n.type} />
                    </td>
                    <td className="text-sm muted">{String(n.createdAt).slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Sin notificaciones" />
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function AuditAdmin() {
  const { data, isLoading } = useAuditLogs();
  const rows = unwrap(data);
  return (
    <>
      <PageHeader title="Auditoría" description="Registro de acciones administrativas." />
      <Card>
        <CardContent>
          {isLoading ? (
            <p className="muted text-sm">Cargando…</p>
          ) : rows.length ? (
            <Table>
              <thead>
                <tr className="border-b text-xs uppercase muted">
                  <th className="pb-3">Acción</th>
                  <th>Entidad</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a: any) => (
                  <tr key={a.id} className="border-b last:border-0">
                    <td className="py-4 font-medium">{a.action}</td>
                    <td className="text-sm">
                      {a.entityType} · {String(a.entityId).slice(0, 8)}…
                    </td>
                    <td className="text-sm muted">{String(a.createdAt).slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState title="Sin registros" />
          )}
        </CardContent>
      </Card>
    </>
  );
}

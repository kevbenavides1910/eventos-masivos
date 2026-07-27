'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Bell, CalendarDays, ChevronLeft, ClipboardList, LayoutDashboard, LogOut, Menu, Moon, Settings, ShieldCheck, Sun, Users } from 'lucide-react';
import { useTheme } from 'next-themes';
import { APPLICATION_STATUS_LABELS, ApplicationStatus, Permission, type PermissionCode } from '@eventos-alfa/shared';
import { useAuth, useCan } from '@/hooks/use-auth';
import { useUIStore } from '@/stores/ui-store';
import { Badge, Button, Card, CardContent } from '@/components/ui';
import { cn } from '@/lib/utils';

const statusClass: Record<string, string> = {
  APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CONFIRMED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  CONFIRMED_BACKUP: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  PENDING: 'border-amber-200 bg-amber-50 text-amber-700',
  UNDER_REVIEW: 'border-blue-200 bg-blue-50 text-blue-700',
  WAITLISTED: 'border-violet-200 bg-violet-50 text-violet-700',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-700',
  CANCELLED: 'border-slate-200 bg-slate-100 text-slate-600',
  ACTIVE: 'border-indigo-200 bg-indigo-50 text-indigo-700',
};
const statusLabel = (status: string) =>
  APPLICATION_STATUS_LABELS[status as ApplicationStatus] ?? status.replaceAll('_', ' ');
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge className={cn(statusClass[status] ?? 'bg-slate-50 text-slate-600', 'border')}>
    {statusLabel(status)}
  </Badge>
);
export function ThemeToggle() { const { theme, setTheme } = useTheme(); return <Button variant="ghost" size="sm" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Cambiar tema">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</Button>; }
export function PermissionGate({ permission, children }: { permission: PermissionCode; children: React.ReactNode }) { return useCan(permission) ? <>{children}</> : null; }
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) { return <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">{title}</h1>{description && <p className="mt-1 muted">{description}</p>}</div>{actions}</header>; }
export function EmptyState({ title = 'No hay resultados', description = 'Cuando haya información disponible aparecerá aquí.' }: { title?: string; description?: string }) { return <Card><CardContent className="py-14 text-center"><p className="font-medium">{title}</p><p className="mt-1 text-sm muted">{description}</p></CardContent></Card>; }
export function KPIStat({ label, value, trend }: { label: string; value: string | number; trend?: string }) { return <Card><CardContent><p className="text-sm muted">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>{trend && <p className="mt-2 text-xs text-emerald-600">{trend}</p>}</CardContent></Card>; }
export function EventCard({ event, onApply }: { event: any; onApply?: () => void }) {
  const required = Number(event.requiredOfficers ?? event.slots ?? 0);
  const confirmed = Number(event.confirmedCount ?? 0);
  const left = Number(
    event.slotsLeft ?? Math.max(0, required - confirmed),
  );
  const dateLabel = event.date
    ? String(event.date).slice(0, 10)
    : 'Fecha por confirmar';
  const timeLabel = event.startTime
    ? new Date(event.startTime).toLocaleTimeString('es-CR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Horario por confirmar';
  const payment = event.paymentAmount ?? event.payment;
  return (
    <Card className="overflow-hidden">
      <div className="h-28 bg-[linear-gradient(135deg,#0f172a_0%,#1e3a8a_55%,#334155_100%)]" />
      <CardContent className="-mt-2">
        <div className="flex justify-between gap-2">
          <div>
            <h3 className="font-semibold">{event.name}</h3>
            <p className="mt-1 text-sm muted">
              {event.placeName ?? event.place ?? 'Ubicación por confirmar'}
            </p>
          </div>
          <StatusBadge status={event.status ?? 'ACTIVE'} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <span>{dateLabel}</span>
          <span>{timeLabel}</span>
          <span className="font-medium text-brand-700 dark:text-brand-300">
            {confirmed}/{required} confirmados
          </span>
          <span>{left} cupos libres</span>
          <span className="col-span-2 font-medium">
            ₡{payment != null ? Number(payment).toLocaleString('es-CR') : '—'}
          </span>
        </div>
        {onApply && (
          <Button className="mt-5 w-full" onClick={onApply} disabled={Boolean(event.myApplicationStatus)}>
            {event.myApplicationStatus
              ? `Ya aplicaste (${String(event.myApplicationStatus).replaceAll('_', ' ')})`
              : 'Aplicar'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function DocumentUploader({
  onFile,
  label = 'Sube un documento',
  hint = 'PDF, JPG o PNG · máximo 15 MB',
}: {
  onFile?: (file: File) => void;
  label?: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed p-7 text-center transition hover:bg-slate-50 dark:hover:bg-slate-900">
      <ShieldCheck className="mb-2 text-brand-600" />
      <span className="text-sm font-medium">{label}</span>
      <span className="mt-1 text-xs muted">{hint}</span>
      <input
        className="hidden"
        type="file"
        accept=".pdf,image/*"
        onChange={(e) => e.target.files?.[0] && onFile?.(e.target.files[0])}
      />
    </label>
  );
}
export function AppShell({
  role,
  children,
}: {
  role: 'officer' | 'staff';
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { sidebarCollapsed, toggleSidebar } = useUIStore();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
    else if (user) {
      const isStaff = user.roles.some((r) =>
        ['ADMIN', 'RECRUITER', 'SUPERVISOR'].includes(r),
      );
      if (role === 'officer' && isStaff && !user.roles.includes('OFFICER')) {
        router.replace('/dashboard');
      }
      if (role === 'staff' && !isStaff) router.replace('/officer/events');
    }
  }, [loading, role, router, user]);

  const items: Array<[string, string, typeof LayoutDashboard]> =
    role === 'staff'
      ? [
          ['/dashboard', 'Inicio', LayoutDashboard],
          ['/officers', 'Oficiales', Users],
          ['/events', 'Eventos', CalendarDays],
          ['/applications', 'Solicitudes', ClipboardList],
          ['/users', 'Usuarios', Users],
          ['/reports', 'Reportes', ClipboardList],
          ['/notifications', 'Avisos', Bell],
          ['/audit', 'Auditoría', ShieldCheck],
          ['/settings', 'Correo y mensajes', Settings],
        ]
      : [
          ['/officer/events', 'Eventos', CalendarDays],
          ['/officer/applications', 'Mis solicitudes', ClipboardList],
          ['/officer/profile', 'Mi expediente', Users],
          ['/officer/notifications', 'Avisos', Bell],
        ];

  const mobileItems =
    role === 'staff'
      ? items.filter(([href]) =>
          ['/dashboard', '/events', '/applications', '/notifications'].includes(href),
        )
      : items;

  const navActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  return (
    <div className="min-h-screen md:flex">
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r bg-[rgb(var(--card))] p-3 transition-all duration-200 md:flex md:flex-col',
          sidebarCollapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="flex h-11 items-center justify-between px-2">
          <Link
            href={role === 'staff' ? '/dashboard' : '/officer/events'}
            className="font-semibold tracking-tight"
          >
            {sidebarCollapsed ? 'EA' : 'Eventos Alfa'}
          </Link>
          <Button variant="ghost" size="sm" onClick={toggleSidebar}>
            {sidebarCollapsed ? <Menu size={16} /> : <ChevronLeft size={16} />}
          </Button>
        </div>
        <nav className="mt-6 space-y-1">
          {items.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-800',
                navActive(href) &&
                  'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-200',
              )}
            >
              <Icon size={17} />
              {!sidebarCollapsed && label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-2 border-t pt-3">
          <ThemeToggle />
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={logout}>
            <LogOut size={16} />
            {!sidebarCollapsed && 'Salir'}
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 pb-20 md:pb-0">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b bg-[rgb(var(--card))]/95 px-4 py-3 backdrop-blur md:hidden">
          <Link
            href={role === 'staff' ? '/dashboard' : '/officer/events'}
            className="font-semibold tracking-tight"
          >
            Eventos Alfa
          </Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={logout} aria-label="Salir">
              <LogOut size={16} />
            </Button>
          </div>
        </div>
        <div className="mx-auto max-w-7xl p-5 md:p-9">{children}</div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-[rgb(var(--card))] px-2 py-2 md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
          {mobileItems.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-[11px] transition',
                navActive(href)
                  ? 'text-brand-700 dark:text-brand-200'
                  : 'muted hover:text-slate-900 dark:hover:text-slate-100',
              )}
            >
              <Icon size={18} />
              <span className="truncate">{label.replace('Mis ', '')}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
export const ConfirmDialog = ({ open, title, onConfirm, onCancel }: { open: boolean; title: string; onConfirm: () => void; onCancel: () => void }) =>
  !open ? null : (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4">
      <Card className="w-full max-w-sm">
        <CardContent>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-2 text-sm muted">Esta acción se registrará en el historial.</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" onClick={onCancel}>Cancelar</Button>
            <Button onClick={onConfirm}>Confirmar</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

export function DataTable({ columns, rows }: { columns: string[]; rows: React.ReactNode[][] }) {
  return (
    <Card>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase muted">
                {columns.map((column) => (
                  <th key={column} className="pb-3">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-b last:border-0">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="py-3">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

export function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent>
        <h2 className="font-semibold">{title}</h2>
        <div className="mt-5 h-72">{children}</div>
      </CardContent>
    </Card>
  );
}

export function OfficerStatusTimeline({
  entries,
}: {
  entries: Array<{ status: string; date: string; note?: string }>;
}) {
  return (
    <ol className="space-y-5 border-l pl-5">
      {entries.map((entry) => (
        <li key={`${entry.status}-${entry.date}`} className="relative">
          <span className="absolute -left-[1.65rem] top-1 size-2 rounded-full bg-brand-600" />
          <StatusBadge status={entry.status} />
          <p className="mt-1 text-xs muted">
            {entry.date}
            {entry.note ? ` · ${entry.note}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}

export const permissions = Permission;

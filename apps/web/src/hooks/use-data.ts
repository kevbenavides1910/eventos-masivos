'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { DocumentType, OfficerStatus } from '@eventos-alfa/shared';
import { api } from '@/lib/api/client';
import { keys } from '@/lib/api/query-keys';

export const useOfficers = (query = '') =>
  useQuery({
    queryKey: keys.officers(query),
    queryFn: () => api<any>(`/officers?q=${encodeURIComponent(query)}`),
  });

export const useOfficerDossier = (id: string) =>
  useQuery({
    queryKey: keys.officer(id),
    queryFn: () => api<any>(`/officers/${id}/dossier`),
    enabled: Boolean(id),
  });

export const useMyOfficerProfile = () =>
  useQuery({
    queryKey: [...keys.me, 'officer-profile'] as const,
    queryFn: () => api<any>('/officers/me'),
  });

export const useEvents = () =>
  useQuery({ queryKey: keys.events, queryFn: () => api<any>('/events') });

export const useEvent = (id: string) =>
  useQuery({
    queryKey: keys.event(id),
    queryFn: () => api<any>(`/events/${id}`),
    enabled: Boolean(id),
  });

export const useAvailableEvents = () =>
  useQuery({
    queryKey: keys.availableEvents,
    queryFn: () => api<any>('/events/available'),
  });

export const useApplications = () =>
  useQuery({
    queryKey: keys.applications,
    queryFn: () => api<any>('/applications'),
  });

export const useNotifications = () =>
  useQuery({
    queryKey: keys.notifications,
    queryFn: () => api<any>('/notifications'),
  });

export const useDashboardKPIs = () =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api<any>('/reports/dashboard'),
  });

export function useApplyToEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, notes }: { eventId: string; notes?: string }) =>
      api(`/events/${eventId}/applications`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
      void qc.invalidateQueries({ queryKey: keys.applications });
      void qc.invalidateQueries({ queryKey: keys.events });
    },
  });
}

export function useConfirmApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      api(`/applications/${id}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.applications });
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
      void qc.invalidateQueries({ queryKey: keys.dashboard });
    },
  });
}

export function useConfirmBackupApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      api(`/applications/${id}/confirm-backup`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.applications });
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
    },
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<any>('/events', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
    },
  });
}

export function useUpdateEvent(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<any>(`/events/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.event(id) });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
    },
  });
}

export function useMarkAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'ATTENDED' | 'NO_SHOW';
    }) =>
      api(`/applications/${id}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.applications });
    },
  });
}

export const useUsers = (params?: { q?: string; role?: string }) => {
  const q = params?.q?.trim() ?? '';
  const role = params?.role?.trim() ?? '';
  const search = new URLSearchParams();
  search.set('limit', '100');
  if (q) search.set('q', q);
  if (role) search.set('role', role);
  return useQuery({
    queryKey: ['users', q, role] as const,
    queryFn: () => api<any>(`/users?${search.toString()}`),
  });
};

export const useRoles = () =>
  useQuery({ queryKey: ['roles'] as const, queryFn: () => api<any>('/roles') });

export const useSupervisors = () =>
  useQuery({
    queryKey: ['supervisors'] as const,
    queryFn: () => api<any>('/supervisors'),
  });

export function useDocumentDownload() {
  return useMutation({
    mutationFn: (documentId: string) =>
      api<{ downloadUrl: string }>(`/files/documents/${documentId}/download`),
  });
}

export function useVerifyDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, verified }: { id: string; verified: boolean }) =>
      api(`/files/documents/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verified }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['officer'] });
      void qc.invalidateQueries({ queryKey: [...keys.me, 'officer-profile'] });
    },
  });
}

export function useAssignUserRoles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, roleCodes }: { id: string; roleCodes: string[] }) =>
      api(`/users/${id}/roles`, {
        method: 'PUT',
        body: JSON.stringify({ roleCodes }),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export const useAuditLogs = () =>
  useQuery({
    queryKey: ['audit-logs'] as const,
    queryFn: () => api<any>('/audit-logs'),
  });

export function useReportExport() {
  return useMutation({
    mutationFn: async ({
      format,
      type,
    }: {
      format: 'csv' | 'excel' | 'pdf';
      type: 'officers' | 'events' | 'applications';
    }) => {
      const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
      const { tokenStore } = await import('@/lib/api/client');
      const response = await fetch(`${API_URL}/reports/export`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(tokenStore.get() ? { Authorization: `Bearer ${tokenStore.get()}` } : {}),
        },
        body: JSON.stringify({ format, type }),
      });
      if (!response.ok) throw new Error('No se pudo exportar');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-${type}.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });
}

export function useAssignOfficerToEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      officerId,
      role,
      notes,
    }: {
      eventId: string;
      officerId: string;
      role: 'TITULAR' | 'BACKUP';
      notes?: string;
    }) =>
      api(`/events/${eventId}/assign`, {
        method: 'POST',
        body: JSON.stringify({ officerId, role, notes }),
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: keys.event(vars.eventId) });
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.applications });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
    },
  });
}

export function useRejectApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      api(`/applications/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.applications });
      void qc.invalidateQueries({ queryKey: keys.events });
      void qc.invalidateQueries({ queryKey: keys.availableEvents });
    },
  });
}

export function useChangeOfficerStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
      reason,
      notes,
    }: {
      id: string;
      status: OfficerStatus;
      reason: string;
      notes?: string;
    }) =>
      api(`/officers/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason, notes }),
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: keys.officer(vars.id) });
      void qc.invalidateQueries({ queryKey: ['officers'] });
      void qc.invalidateQueries({ queryKey: keys.dashboard });
    },
  });
}

export function useSaveOfficerProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api('/officers/me', { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...keys.me, 'officer-profile'] });
      void qc.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export function usePresignedUpload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      file,
      type,
      officerId,
    }: {
      file: File;
      type: DocumentType;
      officerId?: string;
    }) => {
      const signed = await api<{ uploadUrl: string; key: string; r2Key?: string }>(
        '/files/presign',
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            sizeBytes: file.size,
            folder: 'officers',
          }),
        },
      );
      const r2Key = signed.key ?? signed.r2Key;
      if (!r2Key) throw new Error('No se recibió clave de almacenamiento');
      const isMock = signed.uploadUrl.includes('/mock-upload/');
      if (!isMock) {
        const put = await fetch(signed.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        });
        if (!put.ok) {
          throw new Error('Falló la carga del archivo al almacenamiento');
        }
      }
      await api('/files/confirm', {
        method: 'POST',
        body: JSON.stringify({
          type,
          r2Key,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          officerId,
        }),
      });
      return { r2Key, type, mockedStorage: isMock };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: [...keys.me, 'officer-profile'] });
      void qc.invalidateQueries({ queryKey: ['officers'] });
      void qc.invalidateQueries({ queryKey: ['officer'] });
    },
  });
}

export const useEmailSettings = () =>
  useQuery({
    queryKey: ['settings', 'email'] as const,
    queryFn: () => api<any>('/settings/email'),
  });

export const useMessageTemplates = () =>
  useQuery({
    queryKey: ['settings', 'templates'] as const,
    queryFn: () => api<any>('/settings/message-templates'),
  });

export function useSaveEmailSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api('/settings/email', { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['settings', 'email'] }),
  });
}

export function useSaveMessageTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; subject?: string; body?: string; isActive?: boolean }) =>
      api(`/settings/message-templates/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['settings', 'templates'] }),
  });
}

export function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

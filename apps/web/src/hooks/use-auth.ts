'use client';
import { useQuery } from '@tanstack/react-query';
import type { SessionUser } from '@eventos-alfa/shared';
import { api, tokenStore } from '@/lib/api/client';
import { keys } from '@/lib/api/query-keys';
export function useAuth() { const query = useQuery({ queryKey: keys.me, queryFn: () => api<SessionUser>('/auth/me'), enabled: Boolean(tokenStore.get()) }); return { user: query.data, loading: query.isLoading, isAuthenticated: Boolean(query.data), logout: async () => { await api('/auth/logout', { method: 'POST' }).catch(() => undefined); tokenStore.set(null); window.location.assign('/login'); } }; }
export const useCan = (permission: string) => useAuth().user?.permissions.includes(permission) ?? false;
export const usePermission = useCan;


'use client';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
let accessToken: string | null = typeof window === 'undefined' ? null : sessionStorage.getItem('accessToken');
export const tokenStore = { get: () => accessToken, set: (token: string | null) => { accessToken = token; if (typeof window !== 'undefined') token ? sessionStorage.setItem('accessToken', token) : sessionStorage.removeItem('accessToken'); } };

async function refreshToken() {
  const response = await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
  if (!response.ok) return false;
  const body = await response.json();
  tokenStore.set(body.accessToken ?? body.data?.accessToken);
  return Boolean(tokenStore.get());
}
export async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  if (tokenStore.get()) headers.set('Authorization', `Bearer ${tokenStore.get()}`);
  const response = await fetch(`${API_URL}${path}`, { ...init, headers, credentials: 'include' });
  if (response.status === 401 && !retried && await refreshToken()) return api<T>(path, init, true);
  if (response.status === 401 && typeof window !== 'undefined') { tokenStore.set(null); window.location.assign('/login'); }
  if (!response.ok) { const error = await response.json().catch(() => ({})); throw new Error(error.message ?? 'No fue posible completar la solicitud'); }
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  return body.data ?? body;
}


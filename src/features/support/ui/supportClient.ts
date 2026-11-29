import { auth } from '@/lib/firebase';
import type { PublicTicket, SupportMessage, CreateTicketInput } from '../domain/types';

export interface StoredTicket { id: string; token: string; subject: string }
const KEY = 'leoui_support_tickets';

export const loadStored = (): StoredTicket[] => {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
};
export const saveStored = (list: StoredTicket[]) => localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20)));

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}), ...(init?.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) throw new Error(json.error || 'Une erreur est survenue.');
  return json as T;
}

export const supportApi = {
  listMine: () => call<{ tickets: PublicTicket[] }>('/api/support/tickets').then((r) => r.tickets),
  create: (input: Partial<CreateTicketInput>) =>
    call<{ ticket: PublicTicket; token: string }>('/api/support/tickets', { method: 'POST', body: JSON.stringify(input) }),
  thread: (id: string, token?: string) =>
    call<{ ticket: PublicTicket; messages: SupportMessage[] }>(`/api/support/tickets/${id}${token ? `?token=${encodeURIComponent(token)}` : ''}`),
  reply: (id: string, body: string, token?: string) =>
    call<{ message: SupportMessage }>(`/api/support/tickets/${id}`, { method: 'POST', body: JSON.stringify({ body, token }) }),
};

export const adminSupportApi = {
  list: (q: { status?: string; category?: string } = {}) => {
    const sp = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]);
    return call<{ tickets: PublicTicket[] }>(`/api/admin/support/tickets?${sp}`).then((r) => r.tickets);
  },
  thread: (id: string) => call<{ ticket: PublicTicket; messages: SupportMessage[] }>(`/api/admin/support/tickets/${id}`),
  reply: (id: string, body: string) => call(`/api/admin/support/tickets/${id}`, { method: 'POST', body: JSON.stringify({ body }) }),
  patch: (id: string, patch: { category?: string; status?: string; assigned_team?: string | null }) =>
    call(`/api/admin/support/tickets/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
};

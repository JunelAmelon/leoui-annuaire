import { NextResponse } from 'next/server';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { requireAuth } from '@/lib/api-auth';
import { ForbiddenError, MarketError } from '@/lib/market/errors';
import { AdminSupportRepository } from './repositories/admin-support.repository';
import { SupportAccessError, SupportService, type Actor } from './services/support.service';
import type { Requester } from './domain/types';

let service: SupportService | null = null;
export function getSupportService(): SupportService {
  return (service ??= new SupportService({ repo: new AdminSupportRepository() }));
}

export async function optionalAuth(req: Request): Promise<DecodedIdToken | null> {
  if (!(req.headers.get('authorization') || '').startsWith('Bearer ')) return null;
  return requireAuth(req);
}

export async function requireAdmin(req: Request): Promise<DecodedIdToken> {
  const decoded = await requireAuth(req);
  if (decoded.role !== 'admin') throw new ForbiddenError("Accès réservé à l'équipe LeOui.net");
  return decoded;
}

const nameOf = (d: DecodedIdToken) => (d.name as string) || d.email?.split('@')[0] || 'Utilisateur';

export function requesterFrom(decoded: DecodedIdToken | null): Requester {
  if (!decoded) return { id: null, role: 'visitor', name: '', email: '' };
  const role = decoded.role === 'vendor' || decoded.role === 'planner' ? 'vendor' : 'client';
  return { id: decoded.uid, role, name: nameOf(decoded), email: decoded.email || '' };
}

export function actorFrom(decoded: DecodedIdToken | null, token: string | null): Actor {
  if (decoded?.role === 'admin') return { kind: 'staff', name: 'Équipe LeOui.net' };
  if (decoded) return { kind: 'user', id: decoded.uid, name: nameOf(decoded) };
  return { kind: 'token', token: token || '', name: 'Visiteur' };
}

export async function handle(fn: () => Promise<unknown>, status = 200): Promise<NextResponse> {
  try {
    return NextResponse.json({ ok: true, ...((await fn()) as object) }, { status });
  } catch (e) {
    if (e instanceof MarketError) return NextResponse.json({ ok: false, error: e.message }, { status: e.status });
    if (e instanceof SupportAccessError) return NextResponse.json({ ok: false, error: e.message }, { status: 403 });
    const message = e instanceof Error ? e.message : 'Erreur';
    const validation = /objet|message|email|catégorie|statut|trop long/i.test(message);
    return NextResponse.json({ ok: false, error: message }, { status: validation ? 400 : 500 });
  }
}

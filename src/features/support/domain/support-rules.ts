import {
  TICKET_CATEGORIES, TICKET_STATUSES,
  type CreateTicketInput, type PublicTicket, type SupportTicket, type TicketCategory, type TicketStatus,
} from './types';

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  commercial: 'Offres & tarifs',
  technique: 'Question technique',
  facturation: 'Facturation',
  compte: 'Mon compte',
  autre: 'Autre demande',
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Ouvert',
  pending: 'En attente',
  resolved: 'Résolu',
};

/** Équipe qui reçoit d'office un ticket selon sa catégorie (évolutif : un commercial peut être rattaché à « commercial »). */
export const DEFAULT_TEAM_BY_CATEGORY: Record<TicketCategory, string> = {
  commercial: 'commercial',
  technique: 'support',
  facturation: 'support',
  compte: 'support',
  autre: 'support',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_SUBJECT = 120;
export const MAX_BODY = 4000;

export function isCategory(v: unknown): v is TicketCategory {
  return typeof v === 'string' && (TICKET_CATEGORIES as string[]).includes(v);
}

export function isStatus(v: unknown): v is TicketStatus {
  return typeof v === 'string' && (TICKET_STATUSES as string[]).includes(v);
}

export function teamForCategory(category: TicketCategory): string {
  return DEFAULT_TEAM_BY_CATEGORY[category];
}

export function validateMessageBody(body: unknown): string {
  const text = typeof body === 'string' ? body.trim() : '';
  if (text.length < 2) throw new Error('Votre message est vide.');
  if (text.length > MAX_BODY) throw new Error(`Message trop long (${MAX_BODY} caractères maximum).`);
  return text;
}

export function validateCreateInput(input: Partial<CreateTicketInput>, requiresEmail: boolean): CreateTicketInput {
  const subject = (input.subject ?? '').trim();
  if (subject.length < 3) throw new Error('Indiquez un objet pour votre demande.');
  if (subject.length > MAX_SUBJECT) throw new Error(`Objet trop long (${MAX_SUBJECT} caractères maximum).`);
  const category = isCategory(input.category) ? input.category : 'autre';
  const message = validateMessageBody(input.message);
  const email = (input.email ?? '').trim().toLowerCase();
  if (requiresEmail && !EMAIL_RE.test(email)) throw new Error('Une adresse email valide est nécessaire pour vous répondre.');
  return { subject, category, message, name: (input.name ?? '').trim().slice(0, 80), email };
}

export function previewOf(body: string): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  return flat.length > 140 ? `${flat.slice(0, 137)}…` : flat;
}

export function toPublicTicket(t: SupportTicket): PublicTicket {
  const { public_token: _omit, ...rest } = t;
  return rest;
}

export function sortByActivity<T extends { updated_at: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

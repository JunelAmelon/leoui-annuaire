import type {
  CreateTicketInput, PublicTicket, Requester, SupportMessage, SupportTicket, TicketCategory, TicketStatus,
} from '../domain/types';
import {
  isCategory, isStatus, previewOf, sortByActivity, teamForCategory, toPublicTicket, validateCreateInput, validateMessageBody,
} from '../domain/support-rules';
import type { SupportRepository } from '../repositories/support.repository.interface';

export type Actor =
  | { kind: 'staff'; name: string }
  | { kind: 'user'; id: string; name: string }
  | { kind: 'token'; token: string; name: string };

export class SupportAccessError extends Error {}

export interface SupportDeps {
  repo: SupportRepository;
  now?: () => string;
  newToken?: () => string;
}

export class SupportService {
  private repo: SupportRepository;
  private now: () => string;
  private newToken: () => string;

  constructor({ repo, now, newToken }: SupportDeps) {
    this.repo = repo;
    this.now = now ?? (() => new Date().toISOString());
    this.newToken = newToken ?? (() => `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`);
  }

  async createTicket(requester: Requester, input: Partial<CreateTicketInput>): Promise<{ ticket: SupportTicket; staffNotice: string }> {
    const known = requester.role !== 'visitor' && !!requester.email;
    const data = validateCreateInput({ ...input, email: input.email || requester.email }, !known && !requester.email);
    const now = this.now();
    const name = requester.name || data.name || 'Visiteur';
    const ticket = await this.repo.createTicket(
      {
        requester_id: requester.id,
        requester_role: requester.role,
        requester_name: name,
        requester_email: data.email || requester.email,
        subject: data.subject,
        category: data.category,
        status: 'open',
        assigned_team: teamForCategory(data.category),
        public_token: this.newToken(),
        last_message_preview: previewOf(data.message),
        unread_staff: 1,
        unread_requester: 0,
        created_at: now,
        updated_at: now,
      },
      { author: 'requester', author_name: name, body: data.message, created_at: now },
    );
    return { ticket, staffNotice: `${data.subject}, ${name}` };
  }

  async listMine(requesterId: string): Promise<PublicTicket[]> {
    return sortByActivity(await this.repo.listByRequester(requesterId)).map(toPublicTicket);
  }

  async listAll(filter?: { status?: string; category?: string }): Promise<PublicTicket[]> {
    const list = await this.repo.listAll({
      status: isStatus(filter?.status) ? filter?.status : undefined,
      category: isCategory(filter?.category) ? filter?.category : undefined,
    });
    return sortByActivity(list).map(toPublicTicket);
  }

  private async authorise(ticketId: string, actor: Actor): Promise<SupportTicket> {
    const t = await this.repo.getTicket(ticketId);
    if (!t) throw new SupportAccessError('Demande introuvable.');
    const ok =
      actor.kind === 'staff' ||
      (actor.kind === 'user' && t.requester_id === actor.id) ||
      (actor.kind === 'token' && !!actor.token && t.public_token === actor.token);
    if (!ok) throw new SupportAccessError('Accès refusé.');
    return t;
  }

  async getThread(ticketId: string, actor: Actor): Promise<{ ticket: PublicTicket; messages: SupportMessage[] }> {
    const t = await this.authorise(ticketId, actor);
    const unreadKey = actor.kind === 'staff' ? 'unread_staff' : 'unread_requester';
    if (t[unreadKey] > 0) await this.repo.updateTicket(t.id, { [unreadKey]: 0 } as Partial<SupportTicket>);
    const messages = await this.repo.listMessages(t.id);
    return { ticket: toPublicTicket({ ...t, [unreadKey]: 0 }), messages };
  }

  async reply(ticketId: string, actor: Actor, body: unknown): Promise<SupportMessage> {
    const t = await this.authorise(ticketId, actor);
    const text = validateMessageBody(body);
    const staff = actor.kind === 'staff';
    const now = this.now();
    const patch: Partial<SupportTicket> = {
      last_message_preview: previewOf(text),
      updated_at: now,
      status: staff ? 'pending' : 'open',
      ...(staff ? { unread_requester: t.unread_requester + 1 } : { unread_staff: t.unread_staff + 1 }),
    };
    return this.repo.addMessage(t.id, { author: staff ? 'staff' : 'requester', author_name: actor.name, body: text, created_at: now }, patch);
  }

  async setCategory(ticketId: string, category: TicketCategory, team?: string | null) {
    if (!isCategory(category)) throw new Error('Catégorie inconnue.');
    await this.repo.updateTicket(ticketId, {
      category,
      assigned_team: team === undefined ? teamForCategory(category) : team,
      updated_at: this.now(),
    });
  }

  async setStatus(ticketId: string, status: TicketStatus) {
    if (!isStatus(status)) throw new Error('Statut inconnu.');
    await this.repo.updateTicket(ticketId, { status, updated_at: this.now() });
  }

  async assignTeam(ticketId: string, team: string | null) {
    await this.repo.updateTicket(ticketId, { assigned_team: team, updated_at: this.now() });
  }
}

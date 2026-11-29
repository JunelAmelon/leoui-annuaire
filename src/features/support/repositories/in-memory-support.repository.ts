import type { SupportMessage, SupportTicket } from '../domain/types';
import type { SupportRepository } from './support.repository.interface';

export class InMemorySupportRepository implements SupportRepository {
  private tickets = new Map<string, SupportTicket>();
  private messages = new Map<string, SupportMessage[]>();
  private seq = 0;

  async createTicket(ticket: Omit<SupportTicket, 'id'>, firstMessage: Omit<SupportMessage, 'id' | 'ticket_id'>) {
    const id = `t${++this.seq}`;
    const full = { ...ticket, id };
    this.tickets.set(id, full);
    this.messages.set(id, [{ ...firstMessage, id: `m${++this.seq}`, ticket_id: id }]);
    return full;
  }

  async getTicket(id: string) {
    return this.tickets.get(id) ?? null;
  }

  async listByRequester(requesterId: string) {
    return [...this.tickets.values()].filter((t) => t.requester_id === requesterId);
  }

  async listAll(filter?: { status?: SupportTicket['status']; category?: SupportTicket['category'] }) {
    return [...this.tickets.values()].filter(
      (t) => (!filter?.status || t.status === filter.status) && (!filter?.category || t.category === filter.category),
    );
  }

  async listMessages(ticketId: string) {
    return [...(this.messages.get(ticketId) ?? [])];
  }

  async addMessage(ticketId: string, message: Omit<SupportMessage, 'id' | 'ticket_id'>, patch: Partial<SupportTicket>) {
    const full = { ...message, id: `m${++this.seq}`, ticket_id: ticketId };
    this.messages.get(ticketId)?.push(full);
    await this.updateTicket(ticketId, patch);
    return full;
  }

  async updateTicket(id: string, patch: Partial<SupportTicket>) {
    const t = this.tickets.get(id);
    if (t) this.tickets.set(id, { ...t, ...patch });
  }
}

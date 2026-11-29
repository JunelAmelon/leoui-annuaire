import type { SupportMessage, SupportTicket } from '../domain/types';

export interface SupportRepository {
  createTicket(ticket: Omit<SupportTicket, 'id'>, firstMessage: Omit<SupportMessage, 'id' | 'ticket_id'>): Promise<SupportTicket>;
  getTicket(id: string): Promise<SupportTicket | null>;
  listByRequester(requesterId: string): Promise<SupportTicket[]>;
  listAll(filter?: { status?: SupportTicket['status']; category?: SupportTicket['category'] }): Promise<SupportTicket[]>;
  listMessages(ticketId: string): Promise<SupportMessage[]>;
  addMessage(ticketId: string, message: Omit<SupportMessage, 'id' | 'ticket_id'>, patch: Partial<SupportTicket>): Promise<SupportMessage>;
  updateTicket(id: string, patch: Partial<SupportTicket>): Promise<void>;
}

export type TicketCategory = 'commercial' | 'technique' | 'facturation' | 'compte' | 'autre';
export type TicketStatus = 'open' | 'pending' | 'resolved';
export type RequesterRole = 'client' | 'vendor' | 'visitor';
export type MessageAuthor = 'requester' | 'staff';

export const TICKET_CATEGORIES: TicketCategory[] = ['commercial', 'technique', 'facturation', 'compte', 'autre'];
export const TICKET_STATUSES: TicketStatus[] = ['open', 'pending', 'resolved'];

export interface SupportTicket {
  id: string;
  requester_id: string | null;
  requester_role: RequesterRole;
  requester_name: string;
  requester_email: string;
  subject: string;
  category: TicketCategory;
  status: TicketStatus;
  assigned_team: string | null;
  public_token: string;
  last_message_preview: string;
  unread_staff: number;
  unread_requester: number;
  created_at: string;
  updated_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  author: MessageAuthor;
  author_name: string;
  body: string;
  created_at: string;
}

export interface Requester {
  id: string | null;
  role: RequesterRole;
  name: string;
  email: string;
}

export interface CreateTicketInput {
  subject: string;
  category: TicketCategory;
  message: string;
  name?: string;
  email?: string;
}

export type PublicTicket = Omit<SupportTicket, 'public_token'>;

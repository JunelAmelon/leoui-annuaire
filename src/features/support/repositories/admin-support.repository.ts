import { adminDb } from '@/lib/firebase-admin';
import type { SupportMessage, SupportTicket } from '../domain/types';
import type { SupportRepository } from './support.repository.interface';

const TICKETS = 'support_tickets';
const MESSAGES = 'messages';

const withId = <T,>(d: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot): T =>
  ({ ...(d.data() as object), id: d.id } as T);

export class AdminSupportRepository implements SupportRepository {
  async createTicket(ticket: Omit<SupportTicket, 'id'>, firstMessage: Omit<SupportMessage, 'id' | 'ticket_id'>): Promise<SupportTicket> {
    const ref = adminDb.collection(TICKETS).doc();
    const batch = adminDb.batch();
    batch.set(ref, ticket);
    batch.set(ref.collection(MESSAGES).doc(), { ...firstMessage, ticket_id: ref.id });
    await batch.commit();
    return { ...ticket, id: ref.id };
  }

  async getTicket(id: string) {
    const snap = await adminDb.collection(TICKETS).doc(id).get();
    return snap.exists ? withId<SupportTicket>(snap) : null;
  }

  async listByRequester(requesterId: string) {
    const snap = await adminDb.collection(TICKETS).where('requester_id', '==', requesterId).get();
    return snap.docs.map((d) => withId<SupportTicket>(d));
  }

  async listAll(filter?: { status?: SupportTicket['status']; category?: SupportTicket['category'] }) {
    let q: FirebaseFirestore.Query = adminDb.collection(TICKETS);
    if (filter?.status) q = q.where('status', '==', filter.status);
    if (filter?.category) q = q.where('category', '==', filter.category);
    const snap = await q.limit(300).get();
    return snap.docs.map((d) => withId<SupportTicket>(d));
  }

  async listMessages(ticketId: string) {
    const snap = await adminDb.collection(TICKETS).doc(ticketId).collection(MESSAGES).orderBy('created_at', 'asc').get();
    return snap.docs.map((d) => withId<SupportMessage>(d));
  }

  async addMessage(ticketId: string, message: Omit<SupportMessage, 'id' | 'ticket_id'>, patch: Partial<SupportTicket>) {
    const ref = adminDb.collection(TICKETS).doc(ticketId);
    const msgRef = ref.collection(MESSAGES).doc();
    const batch = adminDb.batch();
    batch.set(msgRef, { ...message, ticket_id: ticketId });
    batch.update(ref, patch as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>);
    await batch.commit();
    return { ...message, id: msgRef.id, ticket_id: ticketId };
  }

  async updateTicket(id: string, patch: Partial<SupportTicket>) {
    await adminDb.collection(TICKETS).doc(id).update(patch as FirebaseFirestore.UpdateData<FirebaseFirestore.DocumentData>);
  }
}

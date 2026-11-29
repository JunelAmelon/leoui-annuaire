import { NextRequest } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { requireAuth } from '@/lib/api-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { sendEmailServer, getAdminEmail } from '@/lib/email.server';
import { renderSupportReceivedEmail, renderSupportStaffAlertEmail } from '@/lib/email-template';
import { CATEGORY_LABELS } from '@/features/support/domain/support-rules';
import { getSupportService, handle, optionalAuth, requesterFrom } from '@/features/support/server';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return handle(async () => {
    const decoded = await requireAuth(req);
    return { tickets: await getSupportService().listMine(decoded.uid) };
  });
}

export async function POST(req: NextRequest) {
  return handle(async () => {
    const decoded = await optionalAuth(req);
    const ip = (req.headers.get('x-forwarded-for') || 'anon').split(',')[0].trim();
    const key = `support_${decoded?.uid ?? ip}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    if (!(await consumeRateLimit(adminDb, key, Date.now(), { limit: 8, windowMs: 10 * 60_000 }))) {
      throw new Error('Trop de demandes, veuillez patienter quelques minutes.');
    }
    const body = await req.json().catch(() => ({}));
    const { ticket, staffNotice } = await getSupportService().createTicket(requesterFrom(decoded), body);

    const adminEmail = getAdminEmail();
    if (adminEmail) {
      void sendEmailServer({
        to: adminEmail,
        subject: `[Support LeOui.net · ${CATEGORY_LABELS[ticket.category]}] ${staffNotice}`,
        html: renderSupportStaffAlertEmail({
          name: ticket.requester_name,
          role: ticket.requester_role,
          email: ticket.requester_email,
          category: CATEGORY_LABELS[ticket.category],
          subject: ticket.subject,
          message: body?.message ?? ticket.last_message_preview,
        }),
      });
    }
    if (ticket.requester_email) {
      void sendEmailServer({
        to: ticket.requester_email,
        subject: `Votre demande a bien été reçue : ${ticket.subject}`,
        html: renderSupportReceivedEmail({
          name: ticket.requester_name,
          subject: ticket.subject,
          category: CATEGORY_LABELS[ticket.category],
          message: body?.message ?? ticket.last_message_preview,
        }),
      });
    }
    const { public_token, ...pub } = ticket;
    return { ticket: pub, token: public_token };
  }, 201);
}

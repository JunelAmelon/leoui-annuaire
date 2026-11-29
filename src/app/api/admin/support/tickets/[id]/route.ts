import { NextRequest } from 'next/server';
import { sendEmailServer } from '@/lib/email.server';
import { renderSupportReplyEmail } from '@/lib/email-template';
import { getSupportService, handle, requireAdmin } from '@/features/support/server';

export const dynamic = 'force-dynamic';

const staff = { kind: 'staff' as const, name: 'Équipe LeOui.net' };

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireAdmin(req);
    return getSupportService().getThread(params.id, staff);
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireAdmin(req);
    const { body } = await req.json().catch(() => ({}));
    const svc = getSupportService();
    const message = await svc.reply(params.id, staff, body);
    const { ticket } = await svc.getThread(params.id, staff);
    if (ticket.requester_email) {
      void sendEmailServer({
        to: ticket.requester_email,
        subject: `Re: ${ticket.subject}`,
        html: renderSupportReplyEmail({ name: ticket.requester_name, subject: ticket.subject, reply: message.body }),
      });
    }
    return { message };
  }, 201);
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  return handle(async () => {
    await requireAdmin(req);
    const { category, status, assigned_team } = await req.json().catch(() => ({}));
    const svc = getSupportService();
    if (category) await svc.setCategory(params.id, category);
    if (assigned_team !== undefined) await svc.assignTeam(params.id, assigned_team || null);
    if (status) await svc.setStatus(params.id, status);
    return {};
  });
}

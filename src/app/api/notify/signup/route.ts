import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { requireAuth } from '@/lib/api-auth';
import { consumeRateLimit } from '@/lib/rate-limit';
import { sendEmailServer, getAdminEmail } from '@/lib/email.server';
import { esc, renderAdminAlertEmail } from '@/lib/email-template';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const decoded = await requireAuth(req);
    const allowed = await consumeRateLimit(adminDb, `signup_alert_${decoded.uid}`, Date.now(), { limit: 1, windowMs: 24 * 3600_000 });
    const to = getAdminEmail();
    if (allowed && to) {
      void sendEmailServer({
        to,
        subject: `Nouvelle inscription couple : ${decoded.name || decoded.email || decoded.uid}`,
        html: renderAdminAlertEmail({
          title: 'Nouvelle inscription couple',
          ctaLabel: 'Voir les clients',
          ctaPath: '/admin/clients',
          lines: [
            `<strong>Nom</strong> : ${esc(decoded.name || '-')}`,
            `<strong>E-mail</strong> : ${esc(decoded.email || '-')}`,
          ],
        }),
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
}

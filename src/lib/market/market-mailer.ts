// E-mails transactionnels LeOui Market (commande, litige). Server-only, jamais bloquant.

import { adminAuth } from '@/lib/firebase-admin';
import { sendEmailServer, getAdminEmail } from '@/lib/email.server';
import {
  esc, renderAdminAlertEmail, renderMarketDisputeEmail, renderMarketOrderEmail, renderMarketShippedEmail,
} from '@/lib/email-template';
import type { MarketDispute, MarketOrder } from './types';

const euros = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

async function contact(uid: string): Promise<{ email: string; name: string } | null> {
  const u = await adminAuth.getUser(uid).catch(() => null);
  return u?.email ? { email: u.email, name: u.displayName || u.email.split('@')[0] } : null;
}

export async function notifyOrderCreated(order: MarketOrder): Promise<void> {
  try {
    const [buyer, seller] = await Promise.all([contact(order.buyer_id), contact(order.seller_id)]);
    const base = { listing: order.listing_snapshot.title, amount: euros(order.amounts.total), orderId: order.id };
    await Promise.all([
      buyer && sendEmailServer({ to: buyer.email, subject: `Commande confirmée : ${base.listing}`, html: renderMarketOrderEmail({ role: 'buyer', name: buyer.name, ...base }) }),
      seller && sendEmailServer({ to: seller.email, subject: `Nouvelle commande : ${base.listing}`, html: renderMarketOrderEmail({ role: 'seller', name: seller.name, ...base }) }),
      notifyAdmin('Nouvelle commande LeOui Market', [
        `<strong>Article</strong> : ${esc(base.listing)}`,
        `<strong>Montant</strong> : ${esc(base.amount)}`,
        `<strong>Référence</strong> : ${esc(order.id)}`,
      ], '/admin/litiges'),
    ]);
  } catch (e) {
    console.error('[market-mailer] order', e);
  }
}

export async function notifyOrderShipped(order: MarketOrder): Promise<void> {
  try {
    const buyer = await contact(order.buyer_id);
    if (!buyer) return;
    await sendEmailServer({
      to: buyer.email,
      subject: `Votre commande est expédiée : ${order.listing_snapshot.title}`,
      html: renderMarketShippedEmail({
        name: buyer.name,
        listing: order.listing_snapshot.title,
        carrier: order.tracking?.carrier || '-',
        tracking: order.tracking?.number || '-',
        orderId: order.id,
      }),
    });
  } catch (e) {
    console.error('[market-mailer] shipped', e);
  }
}

export async function notifyDisputeOpened(d: MarketDispute): Promise<void> {
  try {
    const [buyer, seller] = await Promise.all([contact(d.buyer_id), contact(d.seller_id)]);
    const base = { listing: d.listing_title || 'Commande', reason: d.description || d.reason, orderId: d.order_id };
    await Promise.all([
      buyer && sendEmailServer({ to: buyer.email, subject: `Litige ouvert : ${base.listing}`, html: renderMarketDisputeEmail({ name: buyer.name, ...base }) }),
      seller && sendEmailServer({ to: seller.email, subject: `Litige ouvert sur votre vente : ${base.listing}`, html: renderMarketDisputeEmail({ name: seller.name, ...base }) }),
      notifyAdmin('Nouveau litige LeOui Market', [
        `<strong>Article</strong> : ${esc(base.listing)}`,
        `<strong>Motif</strong> : ${esc(d.reason)}`,
        `<strong>Détail</strong> : ${esc(d.description)}`,
        `<strong>Commande</strong> : ${esc(d.order_id)}`,
      ], '/admin/litiges'),
    ]);
  } catch (e) {
    console.error('[market-mailer] dispute', e);
  }
}

async function notifyAdmin(title: string, lines: string[], ctaPath: string) {
  const to = getAdminEmail();
  if (!to) return;
  await sendEmailServer({ to, subject: title, html: renderAdminAlertEmail({ title, lines, ctaLabel: 'Ouvrir dans l’administration', ctaPath }) });
}

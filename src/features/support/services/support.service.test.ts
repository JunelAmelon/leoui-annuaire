import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SupportService, SupportAccessError } from './support.service';
import { InMemorySupportRepository } from '../repositories/in-memory-support.repository';

const make = () => {
  let n = 0;
  const repo = new InMemorySupportRepository();
  const svc = new SupportService({
    repo,
    now: () => new Date(Date.UTC(2026, 10, 29, 10, 0, n++)).toISOString(),
    newToken: () => `tok${n}`,
  });
  return { svc };
};

const vendor = { id: 'v1', role: 'vendor' as const, name: 'Studio Lumière', email: 'v@x.fr' };
const visitor = { id: null, role: 'visitor' as const, name: '', email: '' };

describe('SupportService - Tickets', () => {
  test('1. crée un ticket ouvert, routé selon la catégorie', async () => {
    const { svc } = make();
    const { ticket } = await svc.createTicket(vendor, { subject: 'Vos offres', category: 'commercial', message: 'Quel plan choisir ?' });
    assert.equal(ticket.status, 'open');
    assert.equal(ticket.assigned_team, 'commercial');
    assert.equal(ticket.unread_staff, 1);
    const tech = await svc.createTicket(vendor, { subject: 'Bug photo', category: 'technique', message: 'Impossible d’ajouter' });
    assert.equal(tech.ticket.assigned_team, 'support');
  });

  test('2. un visiteur doit fournir un email valide ; les entrées invalides sont refusées', async () => {
    const { svc } = make();
    await assert.rejects(() => svc.createTicket(visitor, { subject: 'Bonjour', message: 'Question' }), /email/i);
    await assert.rejects(() => svc.createTicket(vendor, { subject: 'a', message: 'Question' }), /objet/i);
    await assert.rejects(() => svc.createTicket(vendor, { subject: 'Objet', message: ' ' }), /vide/i);
    const ok = await svc.createTicket(visitor, { subject: 'Bonjour', message: 'Question', email: 'Moi@Mail.fr', name: 'Léa' });
    assert.equal(ok.ticket.requester_email, 'moi@mail.fr');
  });

  test('3. isolation : un utilisateur ne voit que ses tickets, le jeton ne fuit pas', async () => {
    const { svc } = make();
    const { ticket } = await svc.createTicket(vendor, { subject: 'Vos offres', message: 'Bonjour' });
    const other = { kind: 'user' as const, id: 'v2', name: 'Autre' };
    await assert.rejects(() => svc.getThread(ticket.id, other), SupportAccessError);
    const mine = await svc.listMine('v1');
    assert.equal(mine.length, 1);
    assert.equal((mine[0] as any).public_token, undefined);
    assert.equal((await svc.listMine('v2')).length, 0);
  });

  test('4. accès par jeton pour un visiteur', async () => {
    const { svc } = make();
    const { ticket } = await svc.createTicket(visitor, { subject: 'Bonjour', message: 'Question', email: 'a@b.fr' });
    await assert.rejects(() => svc.getThread(ticket.id, { kind: 'token', token: 'faux', name: 'x' }), SupportAccessError);
    const t = await svc.getThread(ticket.id, { kind: 'token', token: ticket.public_token, name: 'x' });
    assert.equal(t.messages.length, 1);
  });

  test('5. réponse équipe : statut en attente, non-lu côté demandeur ; lecture remet à zéro', async () => {
    const { svc } = make();
    const { ticket } = await svc.createTicket(vendor, { subject: 'Vos offres', message: 'Bonjour' });
    const staff = { kind: 'staff' as const, name: 'LeOui' };
    await svc.reply(ticket.id, staff, 'Avec plaisir, voici les détails.');
    let thread = await svc.getThread(ticket.id, { kind: 'user', id: 'v1', name: 'V' });
    assert.equal(thread.ticket.status, 'pending');
    assert.equal(thread.messages.length, 2);
    thread = await svc.getThread(ticket.id, { kind: 'user', id: 'v1', name: 'V' });
    assert.equal(thread.ticket.unread_requester, 0);
    await svc.reply(ticket.id, { kind: 'user', id: 'v1', name: 'V' }, 'Merci !');
    const after = await svc.getThread(ticket.id, staff);
    assert.equal(after.ticket.status, 'open');
  });

  test('6. étiquetage : changer la catégorie réachemine vers la bonne équipe', async () => {
    const { svc } = make();
    const { ticket } = await svc.createTicket(vendor, { subject: 'Question', category: 'autre', message: 'Un tarif ?' });
    await svc.setCategory(ticket.id, 'commercial');
    const list = await svc.listAll({ category: 'commercial' });
    assert.equal(list.length, 1);
    assert.equal(list[0].assigned_team, 'commercial');
    await svc.setStatus(ticket.id, 'resolved');
    assert.equal((await svc.listAll({ status: 'resolved' })).length, 1);
    await assert.rejects(() => svc.setStatus(ticket.id, 'nope' as any));
  });
});

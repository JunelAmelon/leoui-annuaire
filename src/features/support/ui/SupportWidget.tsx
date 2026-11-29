'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowLeft, ChevronRight, ChevronsRight, Send, X } from 'lucide-react';
import BubbleSpinner from '@/components/loaders/BubbleSpinner';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { CATEGORY_LABELS, STATUS_LABELS } from '../domain/support-rules';
import type { PublicTicket, SupportMessage, TicketCategory } from '../domain/types';
import { loadStored, saveStored, supportApi, type StoredTicket } from './supportClient';

const HIDDEN_ON = ['/admin', '/playlist/', '/livre-or/', '/espace-client/plan-de-table', '/app/'];

const CATEGORY_HINTS: Record<TicketCategory, string> = {
  commercial: 'Plans, abonnements, démonstration',
  technique: 'Une fonctionnalité ne répond pas',
  facturation: 'Paiements, factures, remboursements',
  compte: 'Profil, accès, mot de passe',
  autre: 'Toute autre question',
};

type View = { name: 'home' } | { name: 'new'; category: TicketCategory } | { name: 'thread'; id: string; token?: string };

const fmt = (iso: string) => {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}, ${time}`;
};

export default function SupportWidget() {
  const pathname = usePathname() || '';
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ name: 'home' });
  const [tickets, setTickets] = useState<PublicTicket[]>([]);
  const [stored, setStored] = useState<StoredTicket[]>([]);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => { setCollapsed(localStorage.getItem('leoui_support_collapsed') === '1'); }, []);
  const setHidden = (v: boolean) => { setCollapsed(v); localStorage.setItem('leoui_support_collapsed', v ? '1' : '0'); };

  const refresh = useCallback(async () => {
    try {
      if (user) setTickets(await supportApi.listMine());
      else {
        const s = loadStored();
        setStored(s);
        const threads = await Promise.all(s.map((t) => supportApi.thread(t.id, t.token).then((r) => r.ticket).catch(() => null)));
        setTickets(threads.filter(Boolean) as PublicTicket[]);
      }
    } catch { /* silencieux */ }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    refresh();
    const t = setInterval(refresh, 20000);
    return () => clearInterval(t);
  }, [open, refresh]);

  useEffect(() => { if (user) refresh(); }, [user, refresh]);

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;
  const unread = tickets.reduce((n, t) => n + (t.unread_requester || 0), 0);
  const tokenOf = (id: string) => stored.find((s) => s.id === id)?.token;

  return (
    <>
      {open && (
        <div className="fixed z-[60] bottom-24 right-4 sm:right-6 w-[calc(100vw-2rem)] sm:w-[390px] h-[min(620px,calc(100vh-8rem))] bg-white shadow-[0_18px_60px_rgba(30,20,25,0.22)] flex flex-col overflow-hidden rounded-2xl">
          <Header view={view} onBack={() => setView({ name: 'home' })} onClose={() => setOpen(false)} />
          <div className="flex-1 min-h-0 flex flex-col bg-white">
            {view.name === 'home' && (
              <Home tickets={tickets} onPick={(category) => setView({ name: 'new', category })} onOpen={(id) => setView({ name: 'thread', id, token: tokenOf(id) })} />
            )}
            {view.name === 'new' && (
              <NewTicket
                category={view.category}
                loggedIn={!!user}
                onCreated={(t, token) => {
                  if (!user) { const s = [{ id: t.id, token, subject: t.subject }, ...loadStored()]; saveStored(s); setStored(s); }
                  toast.success('Votre demande a bien été envoyée');
                  refresh();
                  setView({ name: 'thread', id: t.id, token });
                }}
              />
            )}
            {view.name === 'thread' && <Thread id={view.id} token={view.token} onChange={refresh} />}
          </div>
        </div>
      )}

      <div className="fixed z-[60] bottom-6 right-4 sm:right-6 group/launcher">
        {!open && !collapsed && (
          <button
            onClick={() => setHidden(true)}
            aria-label="Réduire l’assistance"
            title="Réduire"
            className="absolute -top-2 -left-2 z-10 w-6 h-6 rounded-full bg-white text-charcoal-500 hover:text-rose-600 shadow-md flex items-center justify-center opacity-0 group-hover/launcher:opacity-100 focus:opacity-100 transition-opacity"
          >
            <ChevronsRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          onClick={() => (open || !collapsed ? setOpen((o) => !o) : setOpen(true))}
          aria-label={open ? 'Fermer l’assistance' : 'Ouvrir l’assistance'}
          className={`flex items-center gap-3 h-14 bg-white text-charcoal-900 shadow-[0_8px_30px_rgba(30,20,25,0.2)] rounded-full hover:shadow-[0_10px_36px_rgba(30,20,25,0.28)] transition-all ${collapsed && !open ? 'w-14 justify-center p-0' : 'pl-2 pr-5'}`}
        >
          <span className="relative">
            {!open && <span className="absolute -inset-1 rounded-full bg-rose-400/40 animate-ping" style={{ animationDuration: '2.6s' }} />}
            <span className="absolute -inset-[3px] rounded-full ring-2 ring-rose-500" />
            {open ? (
              <span className="w-10 h-10 rounded-full bg-charcoal-900 flex items-center justify-center"><X className="w-4 h-4 text-white" /></span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/support-agent.jpg" alt="" className="w-10 h-10 rounded-full object-cover" style={{ objectPosition: '50% 35%' }} />
            )}
            {!open && unread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white text-[10px] font-semibold rounded-full flex items-center justify-center">{unread}</span>
            )}
          </span>
          {(!collapsed || open) && <span className="hidden sm:block text-[13px] font-medium">{open ? 'Fermer' : 'Une question ?'}</span>}
        </button>
        {collapsed && !open && (
          <button
            onClick={() => setHidden(false)}
            aria-label="Afficher le libellé"
            title="Afficher"
            className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-white text-charcoal-500 hover:text-rose-600 shadow-md flex items-center justify-center opacity-0 group-hover/launcher:opacity-100 focus:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-3.5 h-3.5 rotate-180" />
          </button>
        )}
      </div>
    </>
  );
}

function Header({ view, onBack, onClose }: { view: View; onBack: () => void; onClose: () => void }) {
  return (
    <div className="flex-shrink-0 bg-charcoal-900 px-4 py-3.5 flex items-center gap-3">
      {view.name !== 'home' && (
        <button onClick={onBack} aria-label="Retour" className="text-white/70 hover:text-white -ml-1"><ArrowLeft className="w-5 h-5" /></button>
      )}
      <span className="relative flex-shrink-0 rounded-full ring-2 ring-rose-400 ring-offset-2 ring-offset-charcoal-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/support-agent.jpg" alt="" className="w-10 h-10 rounded-full object-cover" style={{ objectPosition: '50% 35%' }} />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-white text-[15px] font-medium leading-tight">Équipe LeOui.net</p>
        <p className="text-[12px] text-white/60 mt-0.5">Répond sous 24h ouvrées</p>
      </div>
      <button onClick={onClose} aria-label="Fermer" className="text-white/60 hover:text-white"><X className="w-5 h-5" /></button>
    </div>
  );
}

function Home({ tickets, onPick, onOpen }: { tickets: PublicTicket[]; onPick: (c: TicketCategory) => void; onOpen: (id: string) => void }) {
  const cats = Object.keys(CATEGORY_LABELS) as TicketCategory[];
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="px-5 pt-5 pb-4">
        <p className="font-serif text-charcoal-900 text-[26px] leading-tight">Bonjour,<br />comment pouvons-nous vous aider&nbsp;?</p>
      </div>
      <div className="px-3 pb-2">
        {cats.map((c) => (
          <button key={c} onClick={() => onPick(c)} className="group w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl hover:bg-stone-100 transition-colors">
            <span className="flex-1 min-w-0">
              <span className="block text-[14px] font-medium text-charcoal-900">{CATEGORY_LABELS[c]}</span>
              <span className="block text-[12px] text-charcoal-400 truncate">{CATEGORY_HINTS[c]}</span>
            </span>
            <ChevronRight className="w-4 h-4 text-charcoal-300 group-hover:text-charcoal-700 transition-colors" />
          </button>
        ))}
      </div>
      {tickets.length > 0 && (
        <div className="px-5 pt-4 pb-5">
          <p className="text-[11px] font-medium text-charcoal-400 mb-1">Vos conversations</p>
          <ul>
            {tickets.map((t) => (
              <li key={t.id}>
                <button onClick={() => onOpen(t.id)} className="w-full text-left py-2.5 flex items-center gap-3 group">
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] text-charcoal-900 truncate group-hover:underline">{t.subject}</p>
                    <p className="text-[12px] text-charcoal-400 truncate">{t.last_message_preview}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[11px] text-charcoal-400">{STATUS_LABELS[t.status]}</p>
                    {t.unread_requester > 0 && <span className="inline-block min-w-[16px] h-4 px-1 mt-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold leading-4 text-center">{t.unread_requester}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const field = 'w-full bg-stone-100 border border-transparent focus:bg-white focus:border-charcoal-300 focus:ring-0 rounded-xl px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 outline-none transition-colors';

function NewTicket({ category, loggedIn, onCreated }: { category: TicketCategory; loggedIn: boolean; onCreated: (t: PublicTicket, token: string) => void }) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await supportApi.create({ subject, message, category, name, email });
      onCreated(r.ticket, r.token);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Envoi impossible');
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="flex-1 overflow-y-auto p-5 space-y-3.5">
      <div>
        <p className="text-[12px] text-charcoal-400">{CATEGORY_LABELS[category]}</p>
        <p className="font-serif text-charcoal-900 text-2xl leading-tight">Dites-nous tout</p>
      </div>
      {!loggedIn && (
        <div className="grid grid-cols-2 gap-4">
          <input className={field} placeholder="Votre prénom" value={name} onChange={(e) => setName(e.target.value)} />
          <input className={field} type="email" placeholder="Votre email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
      )}
      <input className={field} placeholder="Objet de votre demande" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} required />
      <textarea className={`${field} resize-none`} rows={6} placeholder="Votre message…" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} required />
      <button disabled={busy} className="relative overflow-hidden w-full h-11 bg-rose-600 hover:bg-rose-700 disabled:bg-[#5B1A2E] text-white text-[14px] font-medium rounded-xl flex items-center justify-center gap-2 transition-colors">
        {busy ? <><BubbleSpinner />Envoi de votre demande…</> : <><Send className="w-4 h-4" /> Envoyer ma demande</>}
      </button>
    </form>
  );
}

function Thread({ id, token, onChange }: { id: string; token?: string; onChange: () => void }) {
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await supportApi.thread(id, token);
      setTicket(r.ticket);
      setMessages(r.messages);
    } catch { /* silencieux */ }
  }, [id, token]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await supportApi.reply(id, text, token);
      setText('');
      await load();
      onChange();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Envoi impossible');
    } finally { setBusy(false); }
  };

  const sameAuthorAsPrev = (i: number) => i > 0 && messages[i - 1].author === messages[i].author;

  return (
    <>
      <div className="px-5 py-2.5 bg-white border-b border-stone-100 flex-shrink-0">
        <p className="text-[14px] font-medium text-charcoal-900 truncate">{ticket?.subject ?? '…'}</p>
        {ticket && <p className="text-[11px] text-charcoal-400 mt-0.5">{CATEGORY_LABELS[ticket.category]} · {STATUS_LABELS[ticket.status]}</p>}
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 bg-[#F4F1EF]">
        {messages.map((m, i) => {
          const mine = m.author === 'requester';
          const grouped = sameAuthorAsPrev(i);
          const lastOfGroup = i === messages.length - 1 || messages[i + 1].author !== m.author;
          return (
            <div key={m.id} className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${grouped ? 'mt-1' : 'mt-3.5'}`}>
              {!mine && (
                <span className="w-7 h-7 flex-shrink-0">
                  {lastOfGroup && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src="/support-agent.jpg" alt="" className="w-7 h-7 rounded-full object-cover" style={{ objectPosition: '50% 35%' }} />
                  )}
                </span>
              )}
              <div className={`max-w-[78%] flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div className={`px-3.5 py-2 text-[14px] leading-[1.4] whitespace-pre-wrap break-words ${
                  mine
                    ? `bg-rose-600 text-white rounded-[18px] ${lastOfGroup ? 'rounded-br-[4px]' : ''}`
                    : `bg-white text-charcoal-900 rounded-[18px] shadow-[0_1px_1px_rgba(0,0,0,0.06)] ${lastOfGroup ? 'rounded-bl-[4px]' : ''}`
                }`}>
                  {m.body}
                </div>
                {lastOfGroup && <p className="text-[10.5px] text-charcoal-400 mt-1 px-1">{fmt(m.created_at)}</p>}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex items-end gap-2 p-3 bg-white border-t border-stone-100 flex-shrink-0">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
          rows={1}
          placeholder="Écrire un message…"
          className="flex-1 resize-none bg-stone-100 rounded-2xl border-0 focus:ring-0 outline-none text-[14px] py-2.5 px-4 max-h-28"
        />
        <button disabled={busy || !text.trim()} aria-label="Envoyer" className="w-10 h-10 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-full flex items-center justify-center transition-colors flex-shrink-0">
          <Send className="w-4 h-4 -ml-px" />
        </button>
      </form>
    </>
  );
}

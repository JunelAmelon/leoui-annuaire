'use client';

import ChampagneSpinner from '@/components/loaders/ChampagneSpinner';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Inbox, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORY_LABELS, STATUS_LABELS } from '@/features/support/domain/support-rules';
import { TICKET_CATEGORIES, TICKET_STATUSES, type PublicTicket, type SupportMessage } from '@/features/support/domain/types';
import { adminSupportApi } from '@/features/support/ui/supportClient';

const ROLE_LABELS = { client: 'Couple', vendor: 'Prestataire', visitor: 'Visiteur' } as const;
const STATUS_DOT: Record<string, string> = { open: 'bg-rose-500', pending: 'bg-amber-400', resolved: 'bg-emerald-500' };
const TEAMS = ['support', 'commercial'];
const fmt = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const sel = 'bg-transparent border-0 border-b border-stone-300 focus:border-rose-600 focus:ring-0 text-sm py-1.5 pr-6 outline-none';

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<PublicTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setTickets(await adminSupportApi.list({ status, category })); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Chargement impossible'); }
    finally { setLoading(false); }
  }, [status, category]);

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  const openCount = tickets.filter((t) => t.status === 'open').length;

  return (
    <div>
      <div className="mb-6">
        <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-rose-600">Centre d&rsquo;assistance</p>
        <h1 className="font-serif text-charcoal-900 text-3xl mt-1" style={{ fontWeight: 400 }}>Support &amp; demandes</h1>
        <p className="text-sm text-charcoal-500 mt-1">{openCount} demande{openCount > 1 ? 's' : ''} à traiter · étiquetez, répondez et réorientez vers la bonne équipe.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6 items-start">
        <section className="bg-white shadow-sm">
          <div className="flex gap-4 px-5 pt-4 pb-3 border-b border-stone-100">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={sel} aria-label="Statut">
              <option value="">Tous les statuts</option>
              {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={sel} aria-label="Type">
              <option value="">Tous les types</option>
              {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
          </div>
          {loading ? (
            <div className="p-10 flex justify-center"><ChampagneSpinner className="w-5 h-5 text-rose-400" /></div>
          ) : tickets.length === 0 ? (
            <div className="p-10 text-center">
              <Inbox className="w-7 h-7 mx-auto text-charcoal-300 mb-3" />
              <p className="font-serif italic text-charcoal-500">Aucune demande pour le moment.</p>
            </div>
          ) : (
            <ul className="divide-y divide-stone-100 max-h-[70vh] overflow-y-auto">
              {tickets.map((t) => (
                <li key={t.id}>
                  <button onClick={() => setSelected(t.id)} className={`w-full text-left px-5 py-4 transition-colors ${selected === t.id ? 'bg-rose-50/70' : 'hover:bg-stone-50'}`}>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[t.status]}`} />
                      <p className={`font-serif text-base truncate flex-1 ${t.unread_staff > 0 ? 'text-charcoal-900 font-semibold' : 'text-charcoal-700'}`}>{t.subject}</p>
                      {t.unread_staff > 0 && <span className="text-[10px] font-bold bg-rose-600 text-white rounded-full px-1.5">{t.unread_staff}</span>}
                    </div>
                    <p className="text-xs text-charcoal-400 italic truncate mt-1">{t.last_message_preview}</p>
                    <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-charcoal-400 mt-2">
                      {CATEGORY_LABELS[t.category]} · {ROLE_LABELS[t.requester_role]} · {fmt(t.updated_at)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white shadow-sm min-h-[420px]">
          {selected ? (
            <TicketThread key={selected} id={selected} onChange={load} />
          ) : (
            <div className="h-[420px] flex items-center justify-center text-center p-10">
              <p className="font-serif italic text-charcoal-400 text-lg">Sélectionnez une demande pour lire l&rsquo;échange.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function TicketThread({ id, onChange }: { id: string; onChange: () => void }) {
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await adminSupportApi.thread(id);
      setTicket(r.ticket);
      setMessages(r.messages);
    } catch { /* silencieux */ }
  }, [id]);

  useEffect(() => {
    load().then(onChange);
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const patch = async (p: Parameters<typeof adminSupportApi.patch>[1]) => {
    try { await adminSupportApi.patch(id, p); toast.success('Demande mise à jour'); await load(); onChange(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Mise à jour impossible'); }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try { await adminSupportApi.reply(id, text); setText(''); await load(); onChange(); toast.success('Réponse envoyée'); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Envoi impossible'); }
    finally { setBusy(false); }
  };

  if (!ticket) return <div className="p-10 flex justify-center"><ChampagneSpinner className="w-5 h-5 text-rose-400" /></div>;

  return (
    <div className="flex flex-col h-[70vh] min-h-[420px]">
      <div className="px-6 py-4 border-b border-stone-100 flex-shrink-0">
        <p className="font-serif text-charcoal-900 text-2xl leading-tight">{ticket.subject}</p>
        <p className="text-xs text-charcoal-400 mt-1">
          {ticket.requester_name} · {ROLE_LABELS[ticket.requester_role]}{ticket.requester_email ? ` · ${ticket.requester_email}` : ''}
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4">
          <label className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-400">Type
            <select value={ticket.category} onChange={(e) => patch({ category: e.target.value })} className={`${sel} block normal-case tracking-normal text-charcoal-800 font-normal`}>
              {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
            </select>
          </label>
          <label className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-400">Équipe
            <select value={ticket.assigned_team ?? ''} onChange={(e) => patch({ assigned_team: e.target.value || null })} className={`${sel} block normal-case tracking-normal text-charcoal-800 font-normal`}>
              <option value="">Non assignée</option>
              {TEAMS.map((t) => <option key={t} value={t}>{t === 'commercial' ? 'Commercial' : 'Support'}</option>)}
            </select>
          </label>
          <label className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-400">Statut
            <select value={ticket.status} onChange={(e) => patch({ status: e.target.value })} className={`${sel} block normal-case tracking-normal text-charcoal-800 font-normal`}>
              {TICKET_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 bg-[#FBF8F6]">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.author === 'staff' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] px-4 py-3 text-sm leading-relaxed ${m.author === 'staff' ? 'bg-rose-600 text-white' : 'bg-white shadow-sm text-charcoal-800'}`}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`text-[10px] mt-1.5 ${m.author === 'staff' ? 'text-white/60' : 'text-charcoal-400'}`}>{m.author_name} · {fmt(m.created_at)}</p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-end gap-3 p-4 border-t border-stone-100 flex-shrink-0">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Votre réponse au demandeur…"
          className="flex-1 resize-none border-0 border-b border-stone-300 focus:border-rose-600 focus:ring-0 outline-none text-sm py-2 px-0" />
        <button disabled={busy || !text.trim()} className="h-11 px-6 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-[13px] font-medium rounded-sm flex items-center gap-2 transition-colors">
          {busy ? <ChampagneSpinner className="w-4 h-4" /> : <Send className="w-4 h-4" />} Répondre
        </button>
      </form>
    </div>
  );
}

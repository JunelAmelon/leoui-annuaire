'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import PrestataireDashboardLayout from '../PrestataireDashboardLayout';
import { deleteDocument, updateDocument } from '@/lib/db';
import { Bell, MessageSquare, FileText, Euro, Calendar, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  created_at?: any;
}

const typeConfig: Record<string, { icon: React.ElementType; cls: string }> = {
  message:  { icon: MessageSquare, cls: 'text-rose-600 bg-rose-50' },
  document: { icon: FileText,      cls: 'text-charcoal-600 bg-charcoal-50' },
  payment:  { icon: Euro,          cls: 'text-green-600 bg-green-50' },
  planning: { icon: Calendar,      cls: 'text-champagne-700 bg-champagne-50' },
  review:   { icon: Star,          cls: 'text-amber-600 bg-amber-50' },
  contrat:  { icon: FileText,      cls: 'text-charcoal-600 bg-charcoal-50' },
};

export default function PrestaNotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, 'notifications'), where('recipient_id', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ ...(d.data() as any), id: d.id }));
        const sorted = items.sort((a, b) => {
          const da = a?.created_at?.toDate?.()?.getTime?.() || new Date(a?.created_at || 0).getTime();
          const dbv = b?.created_at?.toDate?.()?.getTime?.() || new Date(b?.created_at || 0).getTime();
          return dbv - da;
        });
        setNotifications(sorted as Notification[]);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [user?.uid]);

  const markRead = async (id: string) => {
    try {
      await updateDocument('notifications', id, { read: true });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch {
      toast.error('Erreur');
    }
  };

  const markAllRead = async () => {
    try {
      const unread = notifications.filter((n) => !n.read);
      await Promise.all(unread.map((n) => updateDocument('notifications', n.id, { read: true })));
      toast.success('Toutes les notifications marquées comme lues');
    } catch {
      toast.error('Impossible de tout marquer comme lu');
    }
  };

  const removeNotification = async (id: string) => {
    try {
      await deleteDocument('notifications', id);
      toast.success('Notification supprimée');
    } catch {
      toast.error('Suppression impossible');
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <PrestataireDashboardLayout>
      <div className="max-w-4xl mx-auto flex items-end justify-between gap-6 pb-6 mb-2 border-b border-stone-200">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.26em] uppercase text-rose-600">Espace prestataire</p>
          <h1 className="font-serif text-charcoal-900 mt-2" style={{ fontSize: 'clamp(2rem, 3.4vw, 3rem)', fontWeight: 400, letterSpacing: '-0.01em' }}>Notifications</h1>
          <p className="font-serif italic text-charcoal-500 mt-1">
            {unreadCount > 0 ? `${unreadCount} à consulter` : 'Tout est à jour'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="text-[10px] font-semibold tracking-[0.18em] uppercase text-rose-600 hover:text-rose-700 pb-2">
            Tout marquer comme lu
          </button>
        )}
      </div>

      <div className="max-w-4xl mx-auto">
        {loading ? (
          <div className="space-y-3 animate-pulse">{[1, 2, 3, 4].map((i) => <div key={i} className="h-20 bg-stone-100" />)}</div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-16">
            <Bell className="w-8 h-8 mx-auto mb-4 text-charcoal-300" />
            <p className="font-serif text-charcoal-800 text-2xl">Aucune notification</p>
            <p className="font-serif italic text-charcoal-400 mt-2">Vos nouvelles demandes, avis et paiements apparaîtront ici.</p>
          </div>
        ) : (
          <ul className="space-y-3 mt-6">
            {notifications.map((notif) => {
              const cfg = typeConfig[notif.type] || { icon: Bell, cls: 'text-charcoal-500 bg-charcoal-50' };
              const Icon = cfg.icon;
              const d = notif.created_at?.toDate?.() || (notif.created_at ? new Date(notif.created_at) : null);
              const day = d && !isNaN(d.getTime()) ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) : '';
              const hour = d && !isNaN(d.getTime()) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '';
              return (
                <li key={notif.id} className="group grid grid-cols-[64px_1fr] sm:grid-cols-[96px_1fr] gap-4 p-5 bg-white shadow-sm rounded-xl">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-500">{day}</p>
                    <p className="text-xs text-charcoal-400 italic mt-0.5">{hour}</p>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-start gap-3">
                      <span className={`mt-0.5 flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${cfg.cls}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`font-serif text-lg leading-snug ${!notif.read ? 'text-charcoal-900 font-semibold' : 'text-charcoal-500'}`}>
                          {notif.title}
                        </p>
                        <p className="text-sm text-charcoal-500 mt-1 leading-relaxed">{notif.message}</p>
                        <div className="flex items-center gap-5 mt-3 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          {notif.link && (
                            <Link
                              href={notif.link}
                              onClick={() => { if (!notif.read) markRead(notif.id); }}
                              className="text-[10px] font-semibold tracking-[0.18em] uppercase text-rose-600 hover:text-rose-700"
                            >
                              Voir
                            </Link>
                          )}
                          {!notif.read && (
                            <button onClick={() => markRead(notif.id)} className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-500 hover:text-charcoal-800">
                              Marquer lu
                            </button>
                          )}
                          <button onClick={() => removeNotification(notif.id)} className="text-[10px] font-semibold tracking-[0.18em] uppercase text-charcoal-400 hover:text-red-600">
                            Supprimer
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PrestataireDashboardLayout>
  );
}

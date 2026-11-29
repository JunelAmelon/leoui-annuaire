'use client';

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Megaphone, MessageSquare,
  CalendarDays, Settings, FileCheck2, Tag, Star, Bell, Crown,
} from 'lucide-react';
import DashboardSidebar from '@/components/layout/DashboardSidebar';
import { useAuth } from '@/contexts/AuthContext';
import { getDocument } from '@/lib/db';
import { TIER_BADGE } from '@/lib/subscription-plans';
import type { SubscriptionTier } from '@/lib/subscription-plans';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const NAV = [
  { href: '/espace-prestataire',                    label: 'Tableau de bord',  icon: LayoutDashboard, exact: true },
  { href: '/espace-prestataire/mon-annonce',        label: 'Mon profil',       icon: Megaphone },
  { href: '/espace-prestataire/contacts',           label: 'Messages',         icon: MessageSquare },
  { href: '/espace-prestataire/documents',           label: 'Documents',        icon: FileCheck2 },
  { href: '/espace-prestataire/planning',           label: 'Planning',         icon: CalendarDays },
  { href: '/espace-prestataire/promotions',         label: 'Promotions',       icon: Tag },
  { href: '/espace-prestataire/avis',               label: 'Avis clients',     icon: Star },
  { href: '/espace-prestataire/notifications',      label: 'Notifications',    icon: Bell },
  { href: '/espace-prestataire/abonnement',         label: 'Mon abonnement',   icon: Crown },
];

const AVATAR_TIER_STYLE: Record<SubscriptionTier, { ring: string; glow: string; badge: string }> = {
  free: {
    ring: 'ring-1 ring-stone-200',
    glow: '',
    badge: 'bg-stone-100 text-stone-600 border-stone-200',
  },
  starter: {
    ring: 'ring-2 ring-stone-300',
    glow: 'shadow-[0_0_0_3px_rgba(120,113,108,0.12)]',
    badge: 'bg-stone-100 text-stone-700 border-stone-300',
  },
  pro: {
    ring: 'ring-2 ring-blue-400',
    glow: 'shadow-[0_0_0_3px_rgba(96,165,250,0.18)]',
    badge: 'bg-blue-100 text-blue-700 border-blue-300',
  },
  elite: {
    ring: 'ring-2 ring-amber-400',
    glow: 'shadow-[0_0_0_4px_rgba(251,191,36,0.22)]',
    badge: 'bg-amber-100 text-amber-700 border-amber-300',
  },
};

export default function PrestataireDashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);

  useEffect(() => {
    if (!user?.uid) {
      setUnreadNotifCount(0);
      return;
    }
    const q = query(collection(db, 'notifications'), where('recipient_id', '==', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const unread = snapshot.docs.reduce((acc, d) => {
        const data = d.data() as any;
        return acc + (data?.read === false ? 1 : 0);
      }, 0);
      setUnreadNotifCount(unread);
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!user?.uid) {
      setUnreadMsgCount(0);
      return;
    }
    const q = query(collection(db, 'conversations'), where('vendor_id', '==', user.uid));
    const unsub = onSnapshot(q, (snapshot) => {
      const unread = snapshot.docs.reduce((acc, d) => {
        const data = d.data() as any;
        return acc + ((data?.unread_count_vendor ?? data?.unread_vendor ?? 0) as number);
      }, 0);
      setUnreadMsgCount(unread);
    });
    return () => unsub();
  }, [user?.uid]);
  const [profilePhoto, setProfilePhoto] = useState('');
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>('free');

  useEffect(() => {
    if (!user?.uid) return;
    getDocument('vendors', user.uid).then(v => {
      if (v) {
        const photo = (v as any).profilePhoto || (v as any).images?.[0] || '';
        if (photo) setProfilePhoto(photo);
        const tier = (v as any).subscriptionTier as SubscriptionTier || 'free';
        const status = (v as any).subscriptionStatus || 'inactive';
        setSubscriptionTier(status === 'active' ? tier : 'free');
      }
    }).catch(() => {});
  }, [user?.uid]);

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Mon espace';
  const initials = displayName.split(' ').filter(Boolean).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  const avatarStyle = AVATAR_TIER_STYLE[subscriptionTier] || AVATAR_TIER_STYLE.free;

  const items = NAV.map((item) => ({
    ...item,
    badge: item.href.includes('notifications') ? unreadNotifCount : item.href.includes('contacts') ? unreadMsgCount : 0,
  }));

  return (
    <DashboardSidebar
      items={items}
      footerItems={[{ href: '/espace-prestataire/parametres', label: 'Paramètres', icon: Settings }]}
      onSignOut={() => signOut()}
      identity={{
        name: displayName,
        initials,
        photo: profilePhoto,
        avatarClassName: `${avatarStyle.ring} ${avatarStyle.glow}`,
        avatarOverlay: subscriptionTier !== 'free' ? (
          <span className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border flex items-center justify-center ${avatarStyle.badge}`}>
            <Crown className="w-2.5 h-2.5" />
          </span>
        ) : null,
        extra: TIER_BADGE[subscriptionTier] ? (
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-semibold inline-block mt-0.5 ${TIER_BADGE[subscriptionTier]!.classes}`}>
            {TIER_BADGE[subscriptionTier]!.label}
          </span>
        ) : null,
      }}
    >
      {children}
    </DashboardSidebar>
  );
}

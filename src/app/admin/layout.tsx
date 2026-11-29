'use client';
export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import {
  Heart, LayoutDashboard, Users, Store, MapPin, Database,
  Settings, BookOpen, Scale, MessageSquare, LifeBuoy,
} from 'lucide-react';
import DashboardSidebar from '@/components/layout/DashboardSidebar';

const NAV: { href: string; icon: React.ComponentType<{ className?: string }>; label: string; exact?: boolean; danger?: boolean }[] = [
  { href: '/admin',               icon: LayoutDashboard, label: 'Tableau de bord', exact: true },
  { href: '/admin/clients',       icon: Users,            label: 'Clients' },
  { href: '/admin/prestataires',  icon: Store,            label: 'Prestataires' },
  { href: '/admin/messages',      icon: MessageSquare,    label: 'Messages' },
  { href: '/admin/support',       icon: LifeBuoy,         label: 'Support' },
  { href: '/admin/articles',      icon: BookOpen,         label: 'Articles' },
  { href: '/admin/litiges',       icon: Scale,            label: 'Litiges Market' },
  { href: '/admin/cities',        icon: MapPin,           label: 'Villes' },
  { href: '/admin/seed',          icon: Database,         label: 'Seed (dev)', danger: true },
];

function AdminLoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAF6F8' }}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 bg-rose-600 rounded-2xl flex items-center justify-center shadow-md">
          <Heart className="w-4 h-4 text-white fill-white" />
        </div>
        <div className="w-5 h-5 border-2 border-rose-400 border-t-transparent rounded-full animate-spin" />
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router      = useRouter();
  const { user, loading, signOut } = useAuth();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'admin')) router.push('/login');
  }, [user, loading, router]);

  if (loading) return <AdminLoadingScreen />;
  if (!user || user.role !== 'admin') return null;

  const photoURL    = (user as any)?.photoURL as string | undefined;
  const displayName = (user as any)?.displayName || user.email?.split('@')[0] || 'Admin';
  const initials    = displayName.slice(0, 2).toUpperCase();

  return (
    <DashboardSidebar
      items={NAV}
      footerItems={[{ href: '/admin/parametres', label: 'Paramètres', icon: Settings }]}
      onSignOut={() => signOut()}
      subtitle="Admin"
      mainClassName="p-5 sm:p-7 lg:p-8"
      identity={{ name: displayName, initials, photo: photoURL }}
    >
      {children}
    </DashboardSidebar>
  );
}

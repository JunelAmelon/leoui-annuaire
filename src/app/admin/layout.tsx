'use client';
export const dynamic = 'force-dynamic';

import PageLoader from '@/components/loaders/PageLoader';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard, Users, Store, MapPin, Database,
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
      <PageLoader variant="rings" />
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

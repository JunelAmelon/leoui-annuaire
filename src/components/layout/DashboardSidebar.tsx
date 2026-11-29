'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, LogOut, Menu, X, ChevronLeft, ChevronRight } from 'lucide-react';

export interface SidebarItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  badge?: number;
  danger?: boolean;
}

interface SidebarIdentity {
  name: string;
  initials: string;
  photo?: string;
  avatarClassName?: string;
  avatarOverlay?: React.ReactNode;
  extra?: React.ReactNode;
}

interface Props {
  items: SidebarItem[];
  footerItems: SidebarItem[];
  identity: SidebarIdentity;
  onSignOut: () => void;
  subtitle?: string;
  defaultCollapsed?: boolean;
  mainClassName?: string;
  background?: string;
  children: React.ReactNode;
}

const TOOLTIP = 'absolute left-full top-1/2 -translate-y-1/2 ml-3 px-2.5 py-1.5 bg-rose-700 text-white text-xs font-medium rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg';
const ARROW = 'absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-y-[5px] border-y-transparent border-r-[5px] border-r-rose-700';

function Badge({ count }: { count?: number }) {
  if (!count || count <= 0) return null;
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] px-1 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center leading-none">
      {count > 9 ? '9+' : count}
    </span>
  );
}

export default function DashboardSidebar({
  items, footerItems, identity, onSignOut, subtitle, defaultCollapsed = false,
  mainClassName = 'p-5 sm:p-6 lg:p-8', background = '#FAF6F8', children,
}: Props) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const SW = collapsed ? 84 : 244;

  const isActive = (i: SidebarItem) => (i.exact ? pathname === i.href : pathname.startsWith(i.href));

  const Avatar = ({ size }: { size: string }) => (
    <div className={`relative ${size} rounded-full flex-shrink-0 ${identity.avatarClassName ?? ''}`}>
      <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-champagne-400 to-rose-400 flex items-center justify-center">
        {identity.photo
          ? <img src={identity.photo} alt={identity.name} className="w-full h-full object-cover" />
          : <span className="text-white text-[11px] font-bold leading-none">{identity.initials}</span>}
      </div>
      {identity.avatarOverlay}
    </div>
  );

  const DesktopLink = ({ item }: { item: SidebarItem }) => {
    const active = isActive(item);
    const tone = item.danger ? 'text-amber-500' : 'text-charcoal-400';
    return (
      <div className="relative group">
        <Link
          href={item.href}
          aria-current={active ? 'page' : undefined}
          className={`flex items-center gap-3 rounded-xl transition-all duration-150 ${
            collapsed ? 'w-10 h-10 mx-auto justify-center' : 'px-3 py-2.5'
          } ${active ? (item.danger ? 'bg-amber-500' : 'bg-rose-600') : 'hover:bg-rose-50'}`}
        >
          <div className="relative flex-shrink-0">
            <item.icon className={`w-[17px] h-[17px] ${active ? 'text-white' : `${tone} group-hover:text-rose-600`}`} />
            <Badge count={item.badge} />
          </div>
          {!collapsed && (
            <span className={`text-sm font-medium truncate flex-1 ${active ? 'text-white' : 'text-charcoal-600 group-hover:text-rose-700'}`}>
              {item.label}
            </span>
          )}
        </Link>
        {collapsed && (
          <div className={TOOLTIP}>
            {item.label}
            <div className={ARROW} />
          </div>
        )}
      </div>
    );
  };

  const MobileLink = ({ item }: { item: SidebarItem }) => {
    const active = isActive(item);
    return (
      <Link
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
          active ? 'bg-rose-600 text-white' : 'text-charcoal-600 hover:text-rose-700 hover:bg-rose-50'
        }`}
      >
        <span className="relative flex-shrink-0">
          <item.icon className={`w-4 h-4 ${active ? 'text-white' : 'text-charcoal-400'}`} />
          <Badge count={item.badge} />
        </span>
        {item.label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: background }}>
      {/* ── DESKTOP FLOATING SIDEBAR ── */}
      <div
        className="hidden lg:flex flex-col flex-shrink-0 sticky top-0 h-screen z-30 p-2.5"
        style={{ width: SW, transition: 'width 0.2s ease' }}
      >
        <div className="flex flex-col h-full bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className={`flex items-center flex-shrink-0 ${collapsed ? 'flex-col gap-2 pt-4 pb-3 px-2' : 'pt-4 pb-3 pl-4 pr-2.5 gap-2.5'}`}>
            <Link href="/" aria-label="LeOui.net, accueil"
              className="w-9 h-9 flex-shrink-0 border border-rose-600 rounded-xl flex items-center justify-center hover:bg-rose-600 transition-colors group">
              <Heart className="w-4 h-4 text-rose-600 fill-rose-600 group-hover:text-white group-hover:fill-white transition-colors" />
            </Link>
            {!collapsed && (
              <Link href="/" className="flex-1 min-w-0 whitespace-nowrap">
                <span className="font-serif text-charcoal-900 text-[1.2rem] leading-none block">
                  LeOui<span className="text-rose-600">.</span>net
                </span>
                {subtitle && (
                  <span className="text-[9px] text-charcoal-400 font-semibold uppercase tracking-widest block mt-1">{subtitle}</span>
                )}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
              aria-label={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-charcoal-400 hover:text-rose-600 hover:bg-rose-50 transition-colors flex-shrink-0"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <div className="mx-3 h-px bg-stone-100 flex-shrink-0" />

          <nav className="flex-1 flex flex-col gap-0.5 py-3 px-2 overflow-y-auto overflow-x-hidden subtle-scroll" aria-label="Navigation">
            {items.map((item, idx) => (
              <React.Fragment key={item.href}>
                {item.danger && idx > 0 && <div className="my-1.5 mx-2 h-px bg-stone-100" />}
                <DesktopLink item={item} />
              </React.Fragment>
            ))}
          </nav>

          <div className="mx-3 h-px bg-stone-100 flex-shrink-0" />

          <div className="flex flex-col gap-0.5 py-3 px-2 flex-shrink-0">
            {footerItems.map((item) => <DesktopLink key={item.href} item={item} />)}

            <div className={`flex items-center gap-2.5 mt-1 ${collapsed ? 'justify-center' : 'px-3 py-1'}`}>
              <Avatar size="w-8 h-8" />
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <span className="text-xs text-charcoal-500 truncate block">{identity.name}</span>
                  {identity.extra}
                </div>
              )}
            </div>

            <div className="relative group">
              <button
                onClick={onSignOut}
                className={`flex items-center gap-3 rounded-xl hover:bg-rose-50 transition-colors w-full ${
                  collapsed ? 'w-10 h-10 mx-auto justify-center' : 'px-3 py-2.5'
                }`}
              >
                <LogOut className="flex-shrink-0 w-[17px] h-[17px] text-charcoal-400 group-hover:text-rose-600" />
                {!collapsed && <span className="text-sm font-medium text-charcoal-600 group-hover:text-rose-700">Déconnexion</span>}
              </button>
              {collapsed && (
                <div className={TOOLTIP}>
                  Déconnexion
                  <div className={ARROW} />
                </div>
              )}
            </div>

            <button
              onClick={() => setCollapsed((c) => !c)}
              className={`mt-1 flex items-center justify-center gap-2 rounded-xl py-2 hover:bg-rose-50 transition-colors text-charcoal-400 hover:text-rose-600 ${collapsed ? 'w-10 mx-auto' : 'px-3 w-full'}`}
              title={collapsed ? 'Ouvrir le menu' : 'Réduire le menu'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : (
                <>
                  <ChevronLeft className="w-4 h-4 flex-shrink-0" />
                  <span className="text-xs font-medium">Réduire</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── MOBILE SLIDE-OVER ── */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-charcoal-900/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-64 bg-white shadow-2xl flex flex-col z-50">
            <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
                <div className="w-8 h-8 border border-rose-600 rounded-xl flex items-center justify-center">
                  <Heart className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                </div>
                <span className="font-serif text-lg text-charcoal-900">LeOui.net</span>
              </Link>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 text-charcoal-400 hover:text-charcoal-700 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
              <Avatar size="w-10 h-10" />
              <p className="font-serif text-charcoal-900 text-sm font-medium truncate">{identity.name}</p>
            </div>
            <nav className="flex-1 overflow-y-auto py-2 px-2">
              {items.map((item) => <MobileLink key={item.href} item={item} />)}
            </nav>
            <div className="border-t border-stone-100 py-2 px-2">
              {footerItems.map((item) => <MobileLink key={item.href} item={item} />)}
              <button onClick={() => { onSignOut(); setMobileOpen(false); }}
                className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-charcoal-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors w-full">
                <LogOut className="w-4 h-4" /> Déconnexion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN ── */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-stone-200 px-4 h-14 flex items-center justify-between shadow-sm">
          <button onClick={() => setMobileOpen(true)} className="p-2 text-charcoal-600 rounded-xl hover:bg-stone-100" aria-label="Ouvrir le menu">
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 border border-rose-600 rounded-lg flex items-center justify-center">
              <Heart className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
            </div>
            <span className="font-serif text-lg text-charcoal-900">LeOui.net</span>
          </Link>
          <Avatar size="w-9 h-9" />
        </header>
        <main className={`flex-1 ${mainClassName}`}>{children}</main>
      </div>
    </div>
  );
}

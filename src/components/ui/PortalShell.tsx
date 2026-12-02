'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LogOut,
  Menu,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
  Home,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { cacheInvalidateAll } from '@/lib/cache/memory-cache';

export interface NavTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface PortalShellProps {
  title: string;
  subtitle: string;
  roleLabel: string;
  userName: string;
  tabs: NavTabItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  showQrisLink?: boolean;
  children: React.ReactNode;
}

export function PortalShell({
  title,
  subtitle,
  roleLabel,
  userName,
  tabs,
  activeTab,
  onTabChange,
  onRefresh,
  isRefreshing,
  showQrisLink = false,
  children,
}: PortalShellProps) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Show primary tabs in top bar; rest go into right "Lainnya" drawer for mobile-friendly UX
  const primaryTabs = tabs.slice(0, 4);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      cacheInvalidateAll();
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Emerald Brand Header */}
      <header className="no-print sticky top-0 z-40 border-b border-emerald-900/15 bg-[#0f3d2e] text-white shadow-sm">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-white/10 border border-amber-400/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif font-bold tracking-wide text-base sm:text-lg truncate">
                  {title}
                </span>
                <span className="rounded-full bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-semibold text-amber-300 uppercase tracking-wider shrink-0">
                  {roleLabel}
                </span>
              </div>
              <p className="text-[11px] text-emerald-100/80 truncate">{userName} • {subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium text-white transition"
                title="Refresh Data dari Database"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            ) : null}

            {showQrisLink ? (
              <Link
                href="/qris"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition"
              >
                <QrCode className="h-3.5 w-3.5" />
                Layar QRIS
              </Link>
            ) : null}

            <Link
              href="/"
              className="hidden md:inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium transition"
            >
              <Home className="h-3.5 w-3.5" />
              Beranda
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-500 px-2.5 py-1.5 text-xs font-medium text-white transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>

            {/* Overflow Menu Button ("Lainnya" / Hamburger on Right) */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white transition"
              aria-label="Menu Lainnya"
            >
              <Menu className="h-4 w-4" />
              <span className="hidden xs:inline">Menu</span>
            </button>
          </div>
        </div>

        {/* Essential Top Navigation Strip */}
        <nav className="bg-white text-slate-700 border-b border-slate-200">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1 py-2">
              {primaryTabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-all ${
                      active
                        ? 'bg-[#0f3d2e] text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {tab.badge && tab.badge > 0 ? (
                      <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            {tabs.length > 4 ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Lainnya ({tabs.length - 4})
              </button>
            ) : null}
          </div>
        </nav>
      </header>

      {/* Right Slide-Over Drawer for All Menus + Mobile Actions */}
      {drawerOpen ? (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <div className="w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0f3d2e] px-4 py-4 text-white">
              <div>
                <p className="text-sm font-bold">Navigasi Modul {roleLabel}</p>
                <p className="text-xs text-emerald-100/80">{userName}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 hover:bg-white/15 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onTabChange(tab.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      active
                        ? 'bg-[#0f3d2e] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {tab.icon}
                      {tab.label}
                    </span>
                    {tab.badge && tab.badge > 0 ? (
                      <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-950">
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}

              <div className="pt-3 mt-3 border-t border-slate-200 space-y-1.5">
                {showQrisLink ? (
                  <Link
                    href="/qris"
                    onClick={() => setDrawerOpen(false)}
                    className="w-full flex items-center gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 transition"
                  >
                    <QrCode className="h-4 w-4" />
                    Buka Layar QRIS (Host)
                  </Link>
                ) : null}
                <Link
                  href="/"
                  onClick={() => setDrawerOpen(false)}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
                >
                  <Home className="h-4 w-4" />
                  Halaman Publik Pesantren
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="w-full flex items-center gap-2.5 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition"
                >
                  <LogOut className="h-4 w-4" />
                  {loggingOut ? 'Sedang keluar...' : 'Keluar dari Akun'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 sm:px-6 py-5">
        {children}
      </main>
    </div>
  );
}

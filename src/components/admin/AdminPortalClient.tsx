'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  FileCheck2,
  FileSpreadsheet,
  GraduationCap,
  LayoutDashboard,
  MessageCircle,
  PlaneLanding,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import { PortalShell, type NavTabItem } from '@/components/ui/PortalShell';
import { useToast } from '@/components/ui/ToastProvider';
import { AdminOperationsTabs } from '@/components/admin/AdminOperationsTabs';
import { AdminRekapMasterTabs } from '@/components/admin/AdminRekapMasterTabs';
import { cacheGet, cacheInvalidate, cacheSet } from '@/lib/cache/memory-cache';
import { buildWhatsAppReminderUrl, formatRupiah, formatTanggalJamIndo } from '@/lib/utils';
import type { KunjunganWali, PengaturanPesantren, Profile } from '@/types/database';

interface AdminOverviewPayload {
  stats: {
    totalAktif: number;
    totalMukim: number;
    totalAlumni: number;
    perJenjang: { TK: number; TPA: number; SMP: number; SMA: number };
    hadirStats: { HADIR: number; SAKIT: number; IZIN: number; ALPA: number };
    pemasukanSpp: number;
    piutangSpp: number;
    psbMenunggu: number;
    izinAktif: number;
  };
  alumniSummary: Array<{ label: string; jumlah: number }>;
  pemasukanPerBulan: Array<{ bulan: string; total: number }>;
  kunjunganAktif: KunjunganWali[];
  kedatanganTerlambat: Array<{
    id: string;
    waktu_datang: string;
    selisih_menit: number;
    santri?: { nis: string; nama_lengkap: string; jenjang: string };
  }>;
}

export function AdminPortalClient({ user }: { user: Profile }) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [pengaturan, setPengaturan] = useState<PengaturanPesantren | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(
    async (force = false) => {
      const cacheKey = 'admin:overview';
      if (!force) {
        const cached = cacheGet<AdminOverviewPayload>(cacheKey);
        if (cached) {
          setOverview(cached);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const [ovRes, masterRes] = await Promise.all([
          fetch('/api/admin/overview'),
          fetch('/api/admin/master'),
        ]);
        const ovJson = await ovRes.json();
        if (!ovRes.ok) throw new Error(ovJson.error || 'Gagal memuat dashboard admin');
        cacheSet(cacheKey, ovJson);
        setOverview(ovJson);
        if (masterRes.ok) {
          const mJson = await masterRes.json();
          setPengaturan(mJson.pengaturan || null);
        }
      } catch (err) {
        showToast({
          title: 'Gagal memuat statistik admin',
          description: err instanceof Error ? err.message : 'Coba refresh halaman.',
          variant: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleMutated = () => {
    cacheInvalidate('admin:');
    loadOverview(true);
  };

  const overdueVisits = (overview?.kunjunganAktif || []).filter(
    (k) => k.status === 'LEWAT_BATAS' || k.status === 'MENJELANG_BATAS'
  );

  const tabs: NavTabItem[] = [
    {
      id: 'overview',
      label: 'Statistik',
      icon: <LayoutDashboard className="h-4 w-4" />,
      badge: overdueVisits.length,
    },
    { id: 'santri', label: 'Master Santri', icon: <Users className="h-4 w-4" /> },
    { id: 'alumni', label: 'Alumni', icon: <GraduationCap className="h-4 w-4" /> },
    {
      id: 'psb',
      label: 'Verifikasi PSB',
      icon: <FileCheck2 className="h-4 w-4" />,
      badge: overview?.stats.psbMenunggu || 0,
    },
    { id: 'keuangan', label: 'Keuangan & SPP', icon: <Wallet className="h-4 w-4" /> },
    {
      id: 'izin_pulang',
      label: 'Izin Pulang',
      icon: <PlaneLanding className="h-4 w-4" />,
      badge: overview?.stats.izinAktif || 0,
    },
    { id: 'rekap', label: 'Pusat Rekap', icon: <FileSpreadsheet className="h-4 w-4" /> },
    { id: 'master', label: 'Master & Setting', icon: <Settings className="h-4 w-4" /> },
  ];

  const maxPemasukan = Math.max(
    1,
    ...(overview?.pemasukanPerBulan || []).map((m) => m.total)
  );

  return (
    <PortalShell
      title="SIMA'HAD Admin"
      subtitle="Panel Tata Usaha, Bendahara & Pimpinan"
      roleLabel="ADMIN"
      userName={user.nama_lengkap}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadOverview(true)}
      isRefreshing={loading}
      showQrisLink
    >
      {activeTab === 'overview' ? (
        <div className="space-y-6">
          {/* 2-3 Column Metric Grid (Anti-Vertical Stack) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Santri Aktif (TK–SMA)</p>
              <p className="mt-1 text-2xl font-extrabold text-[#0f3d2e]">
                {overview?.stats.totalAktif ?? '-'}
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                TK: {overview?.stats.perJenjang.TK ?? 0} • TPA: {overview?.stats.perJenjang.TPA ?? 0} • SMP:{' '}
                {overview?.stats.perJenjang.SMP ?? 0} • SMA: {overview?.stats.perJenjang.SMA ?? 0}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Kehadiran Hari Ini</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                {overview?.stats.hadirStats.HADIR ?? 0} Hadir
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                Sakit: {overview?.stats.hadirStats.SAKIT ?? 0} • Izin:{' '}
                {overview?.stats.hadirStats.IZIN ?? 0} • Alpa: {overview?.stats.hadirStats.ALPA ?? 0}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Pemasukan SPP Lunas</p>
              <p className="mt-1 text-xl sm:text-2xl font-extrabold text-[#0f3d2e]">
                {formatRupiah(overview?.stats.pemasukanSpp)}
              </p>
              <p className="mt-1 text-[11px] text-amber-700 font-medium">
                Piutang berjalan: {formatRupiah(overview?.stats.piutangSpp)}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Total Alumni Tercatat</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {overview?.stats.totalAlumni ?? 0}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Lintas TK, TPA, SMP & SMA</p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Antrean PSB Baru</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {overview?.stats.psbMenunggu ?? 0} Pendaftar
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Menunggu verifikasi panitia</p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Kunjungan Lewat Batas 1 Jam</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">
                {overdueVisits.length} Kunjungan
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Terlambat libur: {overview?.kedatanganTerlambat.length ?? 0} santri
              </p>
            </div>
          </div>

          {/* Pemasukan Chart + Ringkasan Alumni */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#0f3d2e]" />
                Grafik Pemasukan SPP Bulanan
              </h3>
              <div className="space-y-3">
                {(overview?.pemasukanPerBulan || []).map((item) => (
                  <div key={item.bulan} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-700">Periode {item.bulan}</span>
                      <span className="font-bold text-[#0f3d2e]">{formatRupiah(item.total)}</span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0f3d2e]"
                        style={{ width: `${Math.max(8, Math.round((item.total / maxPemasukan) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
                {(overview?.pemasukanPerBulan.length || 0) === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada pemasukan SPP tercatat.</p>
                ) : null}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#0f3d2e]" />
                Ringkasan Alumni per Jenjang & Tahun
              </h3>
              <div className="space-y-2">
                {(overview?.alumniSummary || []).map((a) => (
                  <div
                    key={a.label}
                    className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-700">{a.label}</span>
                    <span className="rounded-full bg-[#0f3d2e] px-2.5 py-0.5 font-bold text-amber-300">
                      {a.jumlah} Alumni
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pemantauan Kunjungan QRIS > 1 Jam & Kedatangan Libur Terlambat */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                Pemantauan Kunjungan QRIS Aktif / Lewat 1 Jam
              </h3>
              <div className="space-y-2.5">
                {(overview?.kunjunganAktif || []).map((k) => {
                  const waHref = k.santri?.no_hp_wali
                    ? buildWhatsAppReminderUrl(
                        k.santri.no_hp_wali,
                        `Assalamu'alaikum ${k.nama_pengunjung}, waktu kunjungan santri ${k.santri.nama_lengkap} telah melewati batas 1 jam. Mohon segera melakukan scan QRIS pulang.`
                      )
                    : '#';
                  return (
                    <div
                      key={k.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {k.santri?.nama_lengkap} • {k.nama_pengunjung}
                        </p>
                        <p className="text-rose-700 font-semibold">
                          {k.status} • Pengingat ke-{k.reminder_count}
                        </p>
                        <p className="text-slate-500">Batas: {formatTanggalJamIndo(k.batas_waktu)}</p>
                      </div>
                      {k.santri?.no_hp_wali ? (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 font-bold text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WA Pengingat
                        </a>
                      ) : null}
                    </div>
                  );
                })}
                {(overview?.kunjunganAktif.length || 0) === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada kunjungan aktif saat ini.</p>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">
                Kedatangan Libur Terlambat (QRIS Mode 2)
              </h3>
              <div className="space-y-2">
                {(overview?.kedatanganTerlambat || []).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{d.santri?.nama_lengkap}</p>
                      <p className="text-slate-600">{formatTanggalJamIndo(d.waktu_datang)}</p>
                    </div>
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 font-bold text-white">
                      Terlambat {d.selisih_menit} mnt
                    </span>
                  </div>
                ))}
                {(overview?.kedatanganTerlambat.length || 0) === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada keterlambatan kedatangan libur.</p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'rekap' || activeTab === 'master' ? (
        <AdminRekapMasterTabs tab={activeTab} onMutated={handleMutated} />
      ) : (
        <AdminOperationsTabs
          tab={activeTab as 'santri' | 'alumni' | 'psb' | 'keuangan' | 'izin_pulang'}
          pengaturan={pengaturan}
          onMutated={handleMutated}
        />
      )}
    </PortalShell>
  );
}

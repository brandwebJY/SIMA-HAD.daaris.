'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  HeartPulse,
  LayoutDashboard,
  Moon,
  QrCode,
  ShieldAlert,
  Wallet,
} from 'lucide-react';
import { PortalShell, type NavTabItem } from '@/components/ui/PortalShell';
import { useToast } from '@/components/ui/ToastProvider';
import { ERaporA4Modal } from '@/components/shared/ERaporA4Modal';
import { cacheGet, cacheInvalidate, cacheSet } from '@/lib/cache/memory-cache';
import { downloadKuitansiPdfA4 } from '@/lib/export/exporters';
import { formatRupiah, formatTanggalIndo, formatTanggalJamIndo } from '@/lib/utils';
import type {
  ERapor,
  KunjunganWali,
  PengaturanPesantren,
  Profile,
  Santri,
  TagihanSpp,
} from '@/types/database';

interface WaliDashboardPayload {
  children: Santri[];
  activeChild: Santri | null;
  tagihan: TagihanSpp[];
  presensiSekolah: Array<{
    id: string;
    tanggal: string;
    jenjang: string;
    mata_pelajaran: string;
    status: string;
    keterangan: string | null;
  }>;
  presensiMengaji: Array<{
    id: string;
    tanggal: string;
    kategori: string;
    materi_jilid_kitab: string;
    status: string;
    catatan: string | null;
  }>;
  presensiIbadah: Array<{
    id: string;
    tanggal: string;
    subuh: boolean;
    dzuhur: boolean;
    ashar: boolean;
    maghrib: boolean;
    isya: boolean;
    tahajud: boolean;
    dhuha: boolean;
  }>;
  presensiTidur: Array<{
    id: string;
    tanggal: string;
    kamar: string;
    status: string;
    catatan: string | null;
  }>;
  kasus: Array<{
    id: string;
    kode_kasus: string;
    tanggal: string;
    kategori: string;
    kronologi: string;
    poin: number;
    sanksi: string;
    status_pembinaan: string;
  }>;
  izinPulang: Array<{
    id: string;
    kode_izin: string;
    tanggal_keluar: string;
    batas_kembali: string;
    tanggal_kembali_aktual: string | null;
    alasan: string;
    status: string;
  }>;
  eRapor: ERapor[];
  kunjungan: KunjunganWali[];
  agenda: Array<{
    id: string;
    judul: string;
    deskripsi: string;
    kategori: string;
    jenjang_target: string;
    tanggal_mulai: string;
    lokasi: string;
    lampiran_url?: string | null;
    lampiran_nama?: string | null;
  }>;
  pengaturan: PengaturanPesantren | null;
}

export function WaliPortalClient({ user }: { user: Profile }) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('ringkasan');
  const [selectedSantriId, setSelectedSantriId] = useState<string>('');
  const [data, setData] = useState<WaliDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [payingTagihan, setPayingTagihan] = useState<TagihanSpp | null>(null);
  const [payMethod, setPayMethod] = useState<'QRIS_SIMULASI' | 'VA_BCA_SIMULASI' | 'VA_MANDIRI_SIMULASI' | 'VA_BSI_SIMULASI'>('QRIS_SIMULASI');
  const [payProcessing, setPayProcessing] = useState(false);

  const [previewRapor, setPreviewRapor] = useState<ERapor | null>(null);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      const cacheKey = `wali:dash:${selectedSantriId || 'default'}`;
      if (!forceRefresh) {
        const cached = cacheGet<WaliDashboardPayload>(cacheKey);
        if (cached) {
          setData(cached);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const qs = selectedSantriId ? `?santri_id=${encodeURIComponent(selectedSantriId)}` : '';
        const res = await fetch(`/api/wali/dashboard${qs}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Gagal memuat data');
        cacheSet(cacheKey, json);
        setData(json);
      } catch (err) {
        showToast({
          title: 'Gagal memuat data wali',
          description: err instanceof Error ? err.message : 'Coba refresh halaman.',
          variant: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [selectedSantriId, showToast]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleConfirmPayment() {
    if (!payingTagihan) return;
    setPayProcessing(true);
    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tagihan_id: payingTagihan.id,
          metode_bayar: payMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Pembayaran gagal');
      showToast({
        title: 'Pembayaran LUNAS!',
        description: `Tagihan ${payingTagihan.kode_tagihan} otomatis berstatus LUNAS.`,
        variant: 'success',
      });
      setPayingTagihan(null);
      cacheInvalidate('wali:');
      await loadData(true);
    } catch (err) {
      showToast({
        title: 'Gagal memproses pembayaran',
        description: err instanceof Error ? err.message : 'Silakan coba lagi.',
        variant: 'error',
      });
    } finally {
      setPayProcessing(false);
    }
  }

  const activeChild = data?.activeChild;
  const tagihanBelumBayar = (data?.tagihan || []).filter((t) => t.status !== 'LUNAS');
  const activeVisitAlert = (data?.kunjungan || []).find(
    (k) => !k.jam_pulang && (k.status === 'MENJELANG_BATAS' || k.status === 'LEWAT_BATAS')
  );

  const tabs: NavTabItem[] = [
    { id: 'ringkasan', label: 'Pantauan Anak', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'keuangan',
      label: 'SPP & Keuangan',
      icon: <Wallet className="h-4 w-4" />,
      badge: tagihanBelumBayar.length,
    },
    { id: 'presensi', label: 'Presensi & Ibadah', icon: <HeartPulse className="h-4 w-4" /> },
    { id: 'pembinaan', label: 'Kasus & Izin', icon: <ShieldAlert className="h-4 w-4" /> },
    { id: 'rapor', label: 'E-Rapor (Lihat)', icon: <Award className="h-4 w-4" /> },
    {
      id: 'agenda_kunjungan',
      label: 'Agenda & Kunjungan',
      icon: <CalendarDays className="h-4 w-4" />,
      badge: activeVisitAlert ? 1 : 0,
    },
  ];

  const todaySchool = data?.presensiSekolah?.[0];
  const todayIbadah = data?.presensiIbadah?.[0];
  const lastSleep = data?.presensiTidur?.[0];
  const shalatWajibCount = todayIbadah
    ? [todayIbadah.subuh, todayIbadah.dzuhur, todayIbadah.ashar, todayIbadah.maghrib, todayIbadah.isya].filter(Boolean).length
    : 0;

  return (
    <PortalShell
      title="SIMA'HAD Wali"
      subtitle="Portal Pantauan Santri & Keuangan"
      roleLabel="WALI SANTRI"
      userName={user.nama_lengkap}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadData(true)}
      isRefreshing={loading}
    >
      {/* Child Selector Bar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <GraduationCap className="h-6 w-6 text-[#0f3d2e]" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Santri yang Dipantau:</p>
            <p className="text-sm sm:text-base font-bold text-slate-900">
              {activeChild ? `${activeChild.nama_lengkap} (${activeChild.nis})` : 'Belum ada santri tertaut'}
            </p>
            {activeChild ? (
              <p className="text-[11px] text-emerald-700 font-medium">
                Jenjang {activeChild.jenjang} • {activeChild.status_mukim} • Mengaji: {activeChild.kelas_mengaji}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(data?.children?.length || 0) > 1 ? (
            <select
              value={activeChild?.id || ''}
              onChange={(e) => setSelectedSantriId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#0f3d2e] focus:outline-none"
            >
              {data!.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nama_lengkap} ({c.jenjang})
                </option>
              ))}
            </select>
          ) : null}
          <Link
            href="/qris/scan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <QrCode className="h-3.5 w-3.5 text-amber-400" />
            Scan QRIS Kunjungan
          </Link>
        </div>
      </div>

      {/* Active 1-hour QRIS Visit Reminder Banner */}
      {activeVisitAlert ? (
        <div className="mb-5 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-950">
              <p className="font-bold">
                Pengingat Kunjungan ({activeVisitAlert.status}) — Notifikasi ke-{activeVisitAlert.reminder_count}
              </p>
              <p className="mt-0.5">
                Batas kunjungan 1 jam: <strong>{formatTanggalJamIndo(activeVisitAlert.batas_waktu)}</strong>. Mohon segera scan QRIS Pulang saat meninggalkan pesantren.
              </p>
            </div>
          </div>
          <Link
            href="/qris/scan"
            className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950"
          >
            Scan Pulang Sekarang
          </Link>
        </div>
      ) : null}

      {!activeChild && !loading ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center text-sm text-slate-600">
          Akun Wali Anda belum tertaut ke data santri. Hubungi Admin Tata Usaha untuk menautkan NIS anak Anda.
        </div>
      ) : null}

      {/* TAB 1: RINGKASAN PANTAUAN ANAK (2-3 COL GRID) */}
      {activeTab === 'ringkasan' && activeChild ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Kehadiran Sekolah</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-[#0f3d2e]">
                {todaySchool ? todaySchool.status : 'Belum Dicatat'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {todaySchool ? formatTanggalIndo(todaySchool.tanggal) : 'Update harian oleh guru'}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Mutaba&apos;ah Shalat Wajib</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-[#0f3d2e]">
                {todayIbadah ? `${shalatWajibCount} / 5 Waktu` : '-'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Tahajud: {todayIbadah?.tahajud ? 'Ya' : 'Tidak'} • Dhuha:{' '}
                {todayIbadah?.dhuha ? 'Ya' : 'Tidak'}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Absen Tidur Malam</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-slate-900">
                {activeChild.status_mukim === 'NON_MUKIM'
                  ? 'Non-Mukim'
                  : lastSleep
                    ? lastSleep.status.replace(/_/g, ' ')
                    : 'Belum Dicek'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {activeChild.kamar_asrama || 'Pulang-Pergi'}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Tagihan Belum Lunas</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-amber-600">
                {tagihanBelumBayar.length} Tagihan
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Total: {formatRupiah(tagihanBelumBayar.reduce((s, t) => s + Number(t.nominal), 0))}
              </p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">E-Rapor Terbit</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-[#0f3d2e]">
                {data?.eRapor.length || 0} Semester
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Tersedia untuk dilihat langsung</p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">Catatan Pembinaan</p>
              <p className="mt-1.5 text-lg sm:text-xl font-extrabold text-slate-900">
                {data?.kasus.length || 0} Catatan
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Izin pulang: {data?.izinPulang.length || 0}</p>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: PEMBAYARAN SPP & KUITANSI PDF */}
      {activeTab === 'keuangan' && activeChild ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tagihan SPP & Riwayat Pembayaran</h2>
              <p className="text-xs text-slate-500">
                Pembayaran online otomatis mengubah status menjadi LUNAS dan menerbitkan kuitansi PDF resmi.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2.5 px-3 font-semibold">Kode & Keterangan</th>
                  <th className="py-2.5 px-3 font-semibold">Nominal</th>
                  <th className="py-2.5 px-3 font-semibold">Status & Tanggal Bayar</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.tagihan || []).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{t.judul_tagihan}</p>
                      <p className="text-[11px] font-mono text-slate-500">{t.kode_tagihan}</p>
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {formatRupiah(t.nominal)}
                    </td>
                    <td className="py-3 px-3">
                      {t.status === 'LUNAS' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            LUNAS
                          </span>
                          <p className="text-[11px] text-slate-500 mt-1">
                            {formatTanggalJamIndo(t.tanggal_bayar)} • {t.metode_bayar}
                          </p>
                        </div>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          {t.status.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {t.status === 'LUNAS' ? (
                        <button
                          type="button"
                          onClick={() => downloadKuitansiPdfA4(t, data?.pengaturan || undefined)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#0f3d2e] transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Kuitansi PDF
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPayingTagihan(t)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-3.5 py-1.5 text-xs font-bold text-white transition"
                        >
                          <CreditCard className="h-3.5 w-3.5 text-amber-400" />
                          Bayar Sekarang
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {(data?.tagihan.length || 0) === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                      Belum ada data tagihan untuk santri ini.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 3: PRESENSI SEKOLAH, MENGAJI, IBADAH & TIDUR */}
      {activeTab === 'presensi' && activeChild ? (
        <div className="space-y-5">
          {/* Ibadah Mutabaah */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-3 flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#0f3d2e]" />
              Kedisiplinan Ibadah (5 Waktu, Tahajud & Dhuha)
            </h3>
            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-2.5">Tanggal</th>
                    <th className="py-2 px-2 text-center">Subuh</th>
                    <th className="py-2 px-2 text-center">Dzuhur</th>
                    <th className="py-2 px-2 text-center">Ashar</th>
                    <th className="py-2 px-2 text-center">Maghrib</th>
                    <th className="py-2 px-2 text-center">Isya</th>
                    <th className="py-2 px-2 text-center">Tahajud</th>
                    <th className="py-2 px-2 text-center">Dhuha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.presensiIbadah || []).map((ib) => (
                    <tr key={ib.id}>
                      <td className="py-2 px-2.5 font-medium">{formatTanggalIndo(ib.tanggal)}</td>
                      {[ib.subuh, ib.dzuhur, ib.ashar, ib.maghrib, ib.isya, ib.tahajud, ib.dhuha].map(
                        (v, idx) => (
                          <td key={idx} className="py-2 px-2 text-center">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                v ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {v ? 'Ya' : '-'}
                            </span>
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                  {(data?.presensiIbadah.length || 0) === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-4 text-center text-xs text-slate-500">
                        Belum ada data mutaba&apos;ah ibadah.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sekolah, Mengaji & Tidur */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
              <h3 className="font-bold text-slate-900 text-sm mb-3">
                Riwayat Presensi Sekolah ({activeChild.jenjang})
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {(data?.presensiSekolah || []).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{formatTanggalIndo(p.tanggal)}</p>
                      <p className="text-slate-500">{p.mata_pelajaran}</p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                      {p.status}
                    </span>
                  </div>
                ))}
                {(data?.presensiSekolah.length || 0) === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada catatan absensi sekolah.</p>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-5">
              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-3">Riwayat Absensi Mengaji</h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(data?.presensiMengaji || []).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{m.materi_jilid_kitab}</p>
                        <p className="text-slate-500">{formatTanggalIndo(m.tanggal)} • {m.kategori}</p>
                      </div>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                        {m.status}
                      </span>
                    </div>
                  ))}
                  {(data?.presensiMengaji.length || 0) === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada catatan absensi mengaji.</p>
                  ) : null}
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-1.5">
                  <Moon className="h-4 w-4 text-[#0f3d2e]" />
                  Riwayat Absen Tidur Asrama
                </h3>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(data?.presensiTidur || []).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{formatTanggalIndo(t.tanggal)}</p>
                        <p className="text-slate-500">{t.kamar}</p>
                      </div>
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 font-bold text-slate-800">
                        {t.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                  {(data?.presensiTidur.length || 0) === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada data absen tidur.</p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 4: KASUS & IZIN PULANG */}
      {activeTab === 'pembinaan' && activeChild ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-3">
              Catatan Pembinaan & Kedisiplinan
            </h3>
            <div className="space-y-3">
              {(data?.kasus || []).map((k) => (
                <div key={k.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{k.kategori}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                      Poin {k.poin} • {k.status_pembinaan}
                    </span>
                  </div>
                  <p className="text-slate-600">{k.kronologi}</p>
                  <p className="text-emerald-800 font-medium">Pembinaan: {k.sanksi}</p>
                  <p className="text-[11px] text-slate-400">{formatTanggalIndo(k.tanggal)}</p>
                </div>
              ))}
              {(data?.kasus.length || 0) === 0 ? (
                <p className="text-xs text-slate-500">Alhamdulillah, tidak ada catatan pelanggaran.</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-3">
              Riwayat Perizinan Pulang Santri
            </h3>
            <div className="space-y-3">
              {(data?.izinPulang || []).map((iz) => (
                <div key={iz.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#0f3d2e]">{iz.kode_izin}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                      {iz.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900">{iz.alasan}</p>
                  <p className="text-slate-600">
                    Keluar: {formatTanggalJamIndo(iz.tanggal_keluar)} • Batas:{' '}
                    {formatTanggalJamIndo(iz.batas_kembali)}
                  </p>
                </div>
              ))}
              {(data?.izinPulang.length || 0) === 0 ? (
                <p className="text-xs text-slate-500">Belum ada riwayat izin pulang.</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 5: E-RAPOR DIGITAL */}
      {activeTab === 'rapor' && activeChild ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(data?.eRapor || []).map((r) => (
            <div
              key={r.id}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-700">{r.kode_rapor}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                    Rata-rata: {r.rata_rata} ({r.predikat_akhir})
                  </span>
                </div>
                <h3 className="mt-2 font-bold text-slate-900 text-base">
                  E-Rapor {r.jenjang} — {r.tahun_ajaran} ({r.semester})
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Nilai Mengaji: <strong>{r.nilai_mengaji}</strong> ({r.predikat_mengaji}) • Sikap:{' '}
                  <strong>{r.nilai_sikap}</strong>
                </p>
                <p className="mt-2 text-xs text-slate-500 line-clamp-2">{r.catatan_wali_kelas}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRapor(r)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] py-2.5 text-xs font-bold text-white transition"
              >
                <FileText className="h-4 w-4 text-amber-400" />
                Lihat E-Rapor (Hanya Lihat)
              </button>
            </div>
          ))}
          {(data?.eRapor.length || 0) === 0 ? (
            <div className="md:col-span-2 rounded-2xl bg-white border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              Belum ada E-Rapor yang diterbitkan oleh Wali Kelas.
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 6: AGENDA TAHUNAN & RIWAYAT KUNJUNGAN */}
      {activeTab === 'agenda_kunjungan' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-3">
              Riwayat Kunjungan QRIS & Timer 1 Jam
            </h3>
            <div className="space-y-3">
              {(data?.kunjungan || []).map((k) => (
                <div key={k.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{k.nama_pengunjung}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        k.status === 'LEWAT_BATAS'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {k.status}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    Masuk: {formatTanggalJamIndo(k.jam_masuk)} • Batas:{' '}
                    {formatTanggalJamIndo(k.batas_waktu)}
                  </p>
                  <p className="text-slate-500">
                    Pulang: {k.jam_pulang ? formatTanggalJamIndo(k.jam_pulang) : 'Belum absen pulang'}
                    {k.durasi_menit ? ` (${k.durasi_menit} menit)` : ''}
                  </p>
                </div>
              ))}
              {(data?.kunjungan.length || 0) === 0 ? (
                <p className="text-xs text-slate-500">Belum ada riwayat kunjungan.</p>
              ) : null}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-3">
              Kalender Agenda Kegiatan Tahunan
            </h3>
            <div className="space-y-3">
              {(data?.agenda || []).map((ag) => (
                <div key={ag.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#0f3d2e]">
                      {ag.kategori}
                    </span>
                    <span className="text-amber-700 font-semibold">{ag.jenjang_target}</span>
                  </div>
                  <p className="font-bold text-slate-900 text-sm">{ag.judul}</p>
                  <p className="text-slate-600">{ag.deskripsi}</p>
                  <p className="text-slate-500">
                    {formatTanggalJamIndo(ag.tanggal_mulai)} • {ag.lokasi}
                  </p>
                  {ag.lampiran_url ? (
                    <a
                      href={ag.lampiran_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3d2e] hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      Unduh Lampiran: {ag.lampiran_nama || 'Dokumen'}
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Payment Simulation Modal */}
      {payingTagihan ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="font-serif text-lg font-bold text-[#0f3d2e]">
              Pembayaran Otomatis SIMA&apos;HAD
            </h3>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
              <p className="font-bold text-slate-900">{payingTagihan.judul_tagihan}</p>
              <p className="text-slate-500">{payingTagihan.kode_tagihan}</p>
              <p className="text-lg font-extrabold text-[#0f3d2e] pt-1">
                {formatRupiah(payingTagihan.nominal)}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pilih Metode Pembayaran (Siap Midtrans / Xendit)
              </label>
              <select
                value={payMethod}
                onChange={(e) =>
                  setPayMethod(
                    e.target.value as
                      | 'QRIS_SIMULASI'
                      | 'VA_BCA_SIMULASI'
                      | 'VA_MANDIRI_SIMULASI'
                      | 'VA_BSI_SIMULASI'
                  )
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
              >
                <option value="QRIS_SIMULASI">QRIS Instan (Otomatis Lunas)</option>
                <option value="VA_BSI_SIMULASI">Virtual Account BSI</option>
                <option value="VA_BCA_SIMULASI">Virtual Account BCA</option>
                <option value="VA_MANDIRI_SIMULASI">Virtual Account Mandiri</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={payProcessing}
                onClick={() => setPayingTagihan(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={payProcessing}
                onClick={handleConfirmPayment}
                className="rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-5 py-2 text-xs font-bold text-white transition"
              >
                {payProcessing ? 'Memverifikasi Webhook...' : 'Konfirmasi & Bayar Sekarang'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ERaporA4Modal
        rapor={previewRapor}
        profil={data?.pengaturan}
        allowDownload={false}
        onClose={() => setPreviewRapor(null)}
      />
    </PortalShell>
  );
}

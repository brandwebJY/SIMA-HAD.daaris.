'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Clock,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { buildWhatsAppReminderUrl, formatTanggalJamIndo } from '@/lib/utils';
import type { KunjunganWali, Profile, QrisMode } from '@/types/database';

interface KedatanganItem {
  id: string;
  kode_kedatangan: string;
  waktu_datang: string;
  status: 'TEPAT_WAKTU' | 'TERLAMBAT';
  selisih_menit: number;
  metode_scan: string;
  santri?: { nis: string; nama_lengkap: string; jenjang: string } | null;
  periode?: { nama_libur: string; batas_kembali: string } | null;
}

interface PeriodeLibur {
  id: string;
  nama_libur: string;
  batas_kembali: string;
}

export function QrisHostClient({ user }: { user: Profile }) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<QrisMode>('KUNJUNGAN_WALI');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [scanUrl, setScanUrl] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [generating, setGenerating] = useState(false);

  const [kunjungan, setKunjungan] = useState<KunjunganWali[]>([]);
  const [kedatangan, setKedatangan] = useState<KedatanganItem[]>([]);
  const [periodeLibur, setPeriodeLibur] = useState<PeriodeLibur | null>(null);

  // Emergency Guru/Admin manual NIS input
  const [nisManual, setNisManual] = useState('');
  const [namaPengunjungManual, setNamaPengunjungManual] = useState('');
  const [catatanManual, setCatatanManual] = useState('');
  const [submittingManual, setSubmittingManual] = useState(false);

  const lastAlertSignatureRef = useRef<string>('');

  const playAlertBeep = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Ignore audio block
    }
  }, []);

  const generateQr = useCallback(
    async (targetMode: QrisMode) => {
      setGenerating(true);
      try {
        const res = await fetch('/api/qris', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: targetMode }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Gagal membuat QRIS');
        setQrDataUrl(json.qrDataUrl);
        setScanUrl(json.scanUrl);
        setExpiresAt(new Date(json.session.expires_at).getTime());
      } catch (err) {
        showToast({
          title: 'Gagal memuat QRIS',
          description: err instanceof Error ? err.message : 'Periksa QRIS_SIGNING_SECRET di server.',
          variant: 'error',
        });
      } finally {
        setGenerating(false);
      }
    },
    [showToast]
  );

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch('/api/qris');
      if (!res.ok) return;
      const json = await res.json();
      const list = (json.kunjungan || []) as KunjunganWali[];
      setKunjungan(list);
      setKedatangan(json.kedatangan || []);
      setPeriodeLibur(json.periodeLiburAktif || null);

      const alerts = list.filter(
        (v) => v.status === 'MENJELANG_BATAS' || v.status === 'LEWAT_BATAS'
      );
      const sig = alerts.map((a) => `${a.id}:${a.status}:${a.reminder_count}`).join('|');
      if (alerts.length > 0 && sig !== lastAlertSignatureRef.current) {
        lastAlertSignatureRef.current = sig;
        playAlertBeep();
        showToast({
          title: `${alerts.length} Kunjungan Memerlukan Perhatian`,
          description: 'Ada kunjungan mendekati atau melewati batas waktu 1 jam (pengingat tiap 10 menit).',
          variant: 'warning',
        });
      }
    } catch {
      // Silent background poll retry
    }
  }, [playAlertBeep, showToast]);

  useEffect(() => {
    generateQr(mode);
  }, [mode, generateQr]);

  useEffect(() => {
    fetchLogs();
    const pollId = setInterval(fetchLogs, 15_000);
    return () => clearInterval(pollId);
  }, [fetchLogs]);

  // Countdown + auto-rotate QRIS every 90s
  useEffect(() => {
    const tick = setInterval(() => {
      if (!expiresAt) return;
      const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0 && !generating) {
        generateQr(mode);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [expiresAt, generating, generateQr, mode]);

  async function handleEmergencySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nisManual.trim()) return;
    setSubmittingManual(true);
    try {
      const res = await fetch('/api/qris/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          nis: nisManual.trim(),
          nama_pengunjung: namaPengunjungManual.trim() || undefined,
          aksi_darurat_guru: true,
          catatan_darurat: catatanManual.trim() || 'Input cepat petugas gerbang',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mencatat presensi darurat');
      showToast({
        title: 'Presensi Darurat Tercatat',
        description: json.message,
        variant: 'success',
      });
      setNisManual('');
      setNamaPengunjungManual('');
      setCatatanManual('');
      fetchLogs();
    } catch (err) {
      showToast({
        title: 'Gagal mencatat presensi',
        description: err instanceof Error ? err.message : 'Periksa NIS santri.',
        variant: 'error',
      });
    } finally {
      setSubmittingManual(false);
    }
  }

  const activeAlerts = kunjungan.filter(
    (k) => !k.jam_pulang && (k.status === 'MENJELANG_BATAS' || k.status === 'LEWAT_BATAS')
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#0f3d2e] text-white border-b border-emerald-950/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={user.role === 'ADMIN' ? '/admin' : '/guru'}
              className="rounded-lg bg-white/10 hover:bg-white/20 p-2 transition"
              title="Kembali ke Dasbor"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-base sm:text-lg font-bold">
                Layar Presensi QRIS Gerbang Pesantren
              </h1>
              <p className="text-[11px] text-emerald-100/80">
                Host: {user.nama_lengkap} ({user.role}) • Token HMAC Berotasi Tiap 90 Detik
              </p>
            </div>
          </div>
          <Link
            href="/qris/scan"
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition"
          >
            <QrCode className="h-3.5 w-3.5" />
            Buka Scanner Kamera
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Live Alert Banner for Overdue / Warning Visits */}
        {activeAlerts.length > 0 ? (
          <div className="rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
              <BellRing className="h-5 w-5 text-rose-600 animate-bounce" />
              Peringatan Kunjungan Wali ({activeAlerts.length} aktif mendekati/lewat batas 1 jam)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeAlerts.map((item) => {
                const waText = `Assalamu'alaikum ${item.nama_pengunjung}, kami menginformasikan bahwa waktu kunjungan untuk santri ${item.santri?.nama_lengkap} telah ${item.status === 'LEWAT_BATAS' ? 'melewati batas 1 jam' : 'hampir berakhir'}. Mohon segera melakukan scan QRIS pulang di pos gerbang. Terima kasih.`;
                const waHref = item.santri?.no_hp_wali
                  ? buildWhatsAppReminderUrl(item.santri.no_hp_wali, waText)
                  : '#';
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white border border-rose-200 p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">
                        {item.santri?.nama_lengkap} • Pengunjung: {item.nama_pengunjung}
                      </p>
                      <p className="text-rose-700 font-semibold mt-0.5">
                        Status: {item.status} • Notifikasi ke-{item.reminder_count} (tiap 10 menit)
                      </p>
                      <p className="text-slate-500">
                        Masuk: {formatTanggalJamIndo(item.jam_masuk)} | Batas:{' '}
                        {formatTanggalJamIndo(item.batas_waktu)}
                      </p>
                    </div>
                    {item.santri?.no_hp_wali ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Kirim Pengingat WA
                      </a>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Mode Switcher — Strictly Separated Modes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode('KUNJUNGAN_WALI')}
            className={`rounded-2xl border p-4 text-left transition ${
              mode === 'KUNJUNGAN_WALI'
                ? 'border-[#0f3d2e] bg-[#0f3d2e] text-white shadow-md'
                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                MODE 1 (TERPISAH)
              </span>
              <Clock className="h-5 w-5 text-amber-400" />
            </div>
            <h2 className="mt-1 text-base sm:text-lg font-bold">
              Presensi Kunjungan Wali Santri
            </h2>
            <p className="mt-1 text-xs opacity-85">
              Scan Masuk & Pulang otomatis • Batas kunjungan 1 jam + pengingat tiap 10 menit.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode('KEDATANGAN_LIBUR')}
            className={`rounded-2xl border p-4 text-left transition ${
              mode === 'KEDATANGAN_LIBUR'
                ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                MODE 2 (TERPISAH)
              </span>
              <UserCheck className="h-5 w-5 text-amber-400" />
            </div>
            <h2 className="mt-1 text-base sm:text-lg font-bold">
              Presensi Kedatangan Santri Setelah Libur
            </h2>
            <p className="mt-1 text-xs opacity-85">
              Otomatis menilai Tepat Waktu atau Terlambat berdasarkan batas libur aktif.
            </p>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Rotating QRIS Display */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 shadow-xs flex flex-col items-center text-center">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                mode === 'KUNJUNGAN_WALI'
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-slate-200 text-slate-900'
              }`}
            >
              {mode === 'KUNJUNGAN_WALI'
                ? 'QRIS MODE KUNJUNGAN WALI (MASUK / PULANG)'
                : 'QRIS MODE KEDATANGAN SETELAH LIBUR'}
            </span>

            {mode === 'KEDATANGAN_LIBUR' && periodeLibur ? (
              <p className="mt-2 text-xs text-slate-600">
                Periode: <strong>{periodeLibur.nama_libur}</strong> • Batas:{' '}
                <strong>{formatTanggalJamIndo(periodeLibur.batas_kembali)}</strong>
              </p>
            ) : null}

            <div className="mt-4 rounded-2xl border-4 border-[#0f3d2e]/15 bg-white p-4 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QRIS Presensi SIMA'HAD"
                  className="h-60 w-60 sm:h-64 sm:w-64 object-contain"
                />
              ) : (
                <div className="h-60 w-60 flex items-center justify-center text-xs text-slate-400">
                  Membuat QRIS Aman...
                </div>
              )}
            </div>

            <div className="mt-4 w-full space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Rotasi token keamanan otomatis</span>
                <strong className="font-mono text-[#0f3d2e]">{secondsLeft} detik</strong>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#0f3d2e] transition-all duration-1000"
                  style={{ width: `${Math.min(100, Math.round((secondsLeft / 90) * 100))}%` }}
                />
              </div>
              <button
                type="button"
                onClick={() => generateQr(mode)}
                disabled={generating}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
                Putar Token QRIS Sekarang
              </button>
              {scanUrl ? (
                <a
                  href={scanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[11px] text-emerald-700 hover:underline truncate"
                >
                  Tautan Simulasi Scan: {scanUrl}
                </a>
              ) : null}
            </div>

            {/* Emergency Quick NIS Entry by Guru/Admin */}
            <form
              onSubmit={handleEmergencySubmit}
              className="mt-6 w-full border-t border-slate-200 pt-5 text-left space-y-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                Input Cepat Darurat Petugas (Jika HP Wali/Santri Kendala)
              </div>
              <input
                required
                type="text"
                value={nisManual}
                onChange={(e) => setNisManual(e.target.value)}
                placeholder="NIS Santri (cth: NIS-202607-001)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase focus:border-[#0f3d2e] focus:outline-none"
              />
              {mode === 'KUNJUNGAN_WALI' ? (
                <input
                  type="text"
                  value={namaPengunjungManual}
                  onChange={(e) => setNamaPengunjungManual(e.target.value)}
                  placeholder="Nama Pengunjung (opsional, default nama wali)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0f3d2e] focus:outline-none"
                />
              ) : null}
              <input
                type="text"
                value={catatanManual}
                onChange={(e) => setCatatanManual(e.target.value)}
                placeholder="Catatan darurat (opsional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0f3d2e] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingManual}
                className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 py-2 text-xs font-bold text-slate-950 transition"
              >
                {submittingManual
                  ? 'Mencatat...'
                  : mode === 'KUNJUNGAN_WALI'
                    ? 'Catat Masuk / Pulang Kunjungan (Darurat)'
                    : 'Catat Kedatangan Libur (Darurat)'}
              </button>
            </form>
          </div>

          {/* Right: Real-time Monitor Table */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                {mode === 'KUNJUNGAN_WALI'
                  ? 'Log Kunjungan Wali Real-Time (Batas 1 Jam)'
                  : 'Log Kedatangan Santri Setelah Libur'}
              </h3>
              <button
                type="button"
                onClick={fetchLogs}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {mode === 'KUNJUNGAN_WALI' ? (
              <div className="overflow-x-auto">
                <table className="fluid-table w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2 px-2.5 font-semibold">Santri & Pengunjung</th>
                      <th className="py-2 px-2.5 font-semibold">Masuk / Batas</th>
                      <th className="py-2 px-2.5 font-semibold">Pulang / Durasi</th>
                      <th className="py-2 px-2.5 font-semibold">Status & Notif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {kunjungan.map((k) => (
                      <tr key={k.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-2.5">
                          <p className="font-bold text-slate-900">{k.santri?.nama_lengkap}</p>
                          <p className="text-[11px] text-slate-500">
                            {k.nama_pengunjung} ({k.metode_scan})
                          </p>
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-slate-700">
                          <p>{formatTanggalJamIndo(k.jam_masuk)}</p>
                          <p className="text-[11px] text-slate-500">
                            Batas: {formatTanggalJamIndo(k.batas_waktu)}
                          </p>
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-slate-700">
                          {k.jam_pulang ? (
                            <>
                              <p>{formatTanggalJamIndo(k.jam_pulang)}</p>
                              <p className="text-[11px] font-semibold text-emerald-700">
                                {k.durasi_menit} menit
                              </p>
                            </>
                          ) : (
                            <span className="text-amber-700 font-medium">Belum pulang</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              k.status === 'LEWAT_BATAS'
                                ? 'bg-rose-100 text-rose-800'
                                : k.status === 'MENJELANG_BATAS'
                                  ? 'bg-amber-100 text-amber-900'
                                  : k.status === 'SELESAI'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {k.status === 'LEWAT_BATAS' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            {k.status}
                          </span>
                          {k.reminder_count > 0 ? (
                            <p className="text-[10px] text-rose-700 font-semibold mt-1">
                              Pengingat ke-{k.reminder_count}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {kunjungan.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          Belum ada data kunjungan tercatat.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="fluid-table w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2 px-2.5 font-semibold">Santri</th>
                      <th className="py-2 px-2.5 font-semibold">Periode Libur</th>
                      <th className="py-2 px-2.5 font-semibold">Waktu Datang</th>
                      <th className="py-2 px-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {kedatangan.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-2.5">
                          <p className="font-bold text-slate-900">{d.santri?.nama_lengkap}</p>
                          <p className="text-[11px] text-slate-500">
                            {d.santri?.nis} • {d.santri?.jenjang}
                          </p>
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-slate-700">
                          {d.periode?.nama_libur || '-'}
                        </td>
                        <td className="py-2.5 px-2.5 text-xs text-slate-700">
                          {formatTanggalJamIndo(d.waktu_datang)}
                        </td>
                        <td className="py-2.5 px-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              d.status === 'TEPAT_WAKTU'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {d.status === 'TEPAT_WAKTU'
                              ? 'TEPAT WAKTU'
                              : `TERLAMBAT (${d.selisih_menit} mnt)`}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {kedatangan.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                          Belum ada presensi kedatangan libur tercatat.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

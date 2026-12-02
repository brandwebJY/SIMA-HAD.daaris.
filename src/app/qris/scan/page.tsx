'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import type { QrisMode } from '@/types/database';

function QrisScannerInner() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const [mode, setMode] = useState<QrisMode>(
    searchParams.get('mode') === 'KEDATANGAN_LIBUR' ? 'KEDATANGAN_LIBUR' : 'KUNJUNGAN_WALI'
  );
  const [sessionToken, setSessionToken] = useState(searchParams.get('token') || '');
  const [nis, setNis] = useState('');
  const [namaPengunjung, setNamaPengunjung] = useState('');
  const [pinHp, setPinHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [loggedInUser, setLoggedInUser] = useState<{ nama_lengkap: string; role: string } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.user) setLoggedInUser(j.user);
      })
      .catch(() => null);
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const parseScannedUrl = (rawText: string) => {
    try {
      const url = new URL(rawText);
      const t = url.searchParams.get('token');
      const m = url.searchParams.get('mode');
      if (t) setSessionToken(t);
      if (m === 'KUNJUNGAN_WALI' || m === 'KEDATANGAN_LIBUR') setMode(m);
      showToast({
        title: 'QRIS Terbaca!',
        description: `Token sesi mode ${m || mode} berhasil dimuat.`,
        variant: 'success',
      });
      stopCamera();
    } catch {
      setSessionToken(rawText);
      showToast({ title: 'Token QR terbaca', variant: 'info' });
      stopCamera();
    }
  };

  async function startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const scanFrame = () => {
        if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              parseScannedUrl(code.data);
              return;
            }
          }
        }
        requestAnimationFrame(scanFrame);
      };
      requestAnimationFrame(scanFrame);
    } catch {
      showToast({
        title: 'Kamera tidak tersedia',
        description: 'Gunakan upload foto QR atau buka tautan langsung dari layar Guru/Admin.',
        variant: 'warning',
      });
    }
  }

  function handleQrImageUpload(file: File | undefined) {
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(data.data, data.width, data.height);
      if (code?.data) {
        parseScannedUrl(code.data);
      } else {
        showToast({ title: 'QR tidak terdeteksi pada gambar', variant: 'error' });
      }
    };
    img.src = URL.createObjectURL(file);
  }

  async function handleSubmitScan(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setResultMessage(null);
    try {
      const res = await fetch('/api/qris/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_token: sessionToken.trim(),
          mode,
          nis: nis.trim(),
          nama_pengunjung: namaPengunjung.trim() || undefined,
          pin_hp: pinHp.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memproses scan QRIS');
      setResultMessage(json.message);
      showToast({ title: 'Presensi QRIS Berhasil', description: json.message, variant: 'success' });
    } catch (err) {
      showToast({
        title: 'Verifikasi QRIS Ditolak',
        description: err instanceof Error ? err.message : 'Pastikan QR masih aktif (< 90 detik).',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="mx-auto max-w-lg rounded-2xl bg-white border border-slate-200 shadow-lg overflow-hidden">
        <div className="bg-[#0f3d2e] px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <div>
              <h1 className="font-serif text-base font-bold">Scanner QRIS SIMA&apos;HAD</h1>
              <p className="text-[11px] text-emerald-100/80">
                {loggedInUser
                  ? `Login: ${loggedInUser.nama_lengkap} (${loggedInUser.role})`
                  : 'Mode Gerbang (Verifikasi 4 Digit Akhir HP Wali)'}
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Beranda
          </Link>
        </div>

        <div className="p-5 space-y-5">
          {/* Camera / Upload Scanner */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center space-y-3">
            {cameraActive ? (
              <div className="space-y-2">
                <video ref={videoRef} className="w-full rounded-lg bg-black max-h-64 object-cover" />
                <canvas ref={canvasRef} className="hidden" />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-bold text-white"
                >
                  Matikan Kamera
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] px-4 py-2.5 text-xs font-bold text-white transition"
                >
                  <Camera className="h-4 w-4 text-amber-400" />
                  Buka Kamera Scan QRIS
                </button>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-700 transition">
                  <Upload className="h-4 w-4 text-emerald-700" />
                  Scan dari Gambar
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleQrImageUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
            )}
          </div>

          {resultMessage ? (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 flex items-start gap-3 text-emerald-950">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold">{resultMessage}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmitScan} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mode Presensi QRIS
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as QrisMode)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
              >
                <option value="KUNJUNGAN_WALI">Kunjungan Wali Santri (Masuk / Pulang)</option>
                <option value="KEDATANGAN_LIBUR">Kedatangan Santri Setelah Libur</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Token Sesi QRIS (Otomatis Terisi Saat Scan) *
              </label>
              <input
                required
                type="text"
                value={sessionToken}
                onChange={(e) => setSessionToken(e.target.value)}
                placeholder="Pindai QR di layar Guru/Admin"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-xs font-mono focus:border-[#0f3d2e] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nomor Induk Santri (NIS) *
              </label>
              <input
                required
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Contoh: NIS-202607-001"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm uppercase focus:border-[#0f3d2e] focus:outline-none"
              />
            </div>

            {mode === 'KUNJUNGAN_WALI' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Pengunjung (Opsional)
                </label>
                <input
                  type="text"
                  value={namaPengunjung}
                  onChange={(e) => setNamaPengunjung(e.target.value)}
                  placeholder="Contoh: Bapak Hendra Wijaya"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
            ) : null}

            {!loggedInUser ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  4 Digit Terakhir Nomor HP Wali (PIN Verifikasi) *
                </label>
                <input
                  required
                  type="password"
                  maxLength={4}
                  value={pinHp}
                  onChange={(e) => setPinHp(e.target.value)}
                  placeholder="Contoh: 2222"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-3 text-sm font-bold text-white transition"
            >
              <QrCode className="h-4 w-4 text-amber-400" />
              {submitting ? 'Memverifikasi di Server...' : 'Kirim Presensi QRIS'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function QrisScanPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Memuat Scanner QRIS...</div>}>
      <QrisScannerInner />
    </Suspense>
  );
}

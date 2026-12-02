'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/ToastProvider';

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const supabase = createClient();

      if (mode === 'REGISTER') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { nama_lengkap: namaLengkap },
          },
        });
        if (error) throw error;
        showToast({
          title: 'Akun Wali berhasil didaftarkan',
          description: 'Role default ditetapkan sebagai WALI. Silakan cek email atau langsung login.',
          variant: 'success',
        });
        setMode('LOGIN');
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const meRes = await fetch('/api/auth/me');
      const meJson = await meRes.json();
      const role = meJson?.user?.role || 'WALI';

      showToast({
        title: 'Login berhasil',
        description: `Selamat datang kembali (${role}).`,
        variant: 'success',
      });

      const target = role === 'ADMIN' ? '/admin' : role === 'GURU' ? '/guru' : '/wali';
      router.push(target);
      router.refresh();
    } catch (err) {
      showToast({
        title: mode === 'LOGIN' ? 'Login gagal' : 'Registrasi gagal',
        description: err instanceof Error ? err.message : 'Periksa email dan password Anda.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#07241a] via-[#0f3d2e] to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#0f3d2e] px-6 py-6 text-white">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-emerald-200 hover:text-white mb-4 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Beranda
          </Link>
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-white/10 border border-amber-400/40 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold">Portal Terpadu SIMA&apos;HAD</h1>
              <p className="text-xs text-emerald-100/80">
                Admin TU • Guru / Ustadz / Musyrif • Wali Santri
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 mb-5">
            <button
              type="button"
              onClick={() => setMode('LOGIN')}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === 'LOGIN' ? 'bg-[#0f3d2e] text-white shadow' : 'text-slate-600'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => setMode('REGISTER')}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                mode === 'REGISTER' ? 'bg-[#0f3d2e] text-white shadow' : 'text-slate-600'
              }`}
            >
              Daftar Wali Baru
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'REGISTER' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Wali
                </label>
                <input
                  required
                  type="text"
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  placeholder="Contoh: Bapak Ahmad"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@pesantren.com"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-3 text-sm font-bold text-white shadow transition"
            >
              {mode === 'LOGIN' ? (
                <>
                  <KeyRound className="h-4 w-4 text-amber-400" />
                  {loading ? 'Memverifikasi Sesi...' : 'Masuk ke Dasbor'}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4 text-amber-400" />
                  {loading ? 'Mendaftarkan...' : 'Daftar Akun Wali'}
                </>
              )}
            </button>
          </form>

          {/* Info akun demo untuk pengujian */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1.5">
            <p className="font-bold text-slate-800">Akun Demo Uji Coba (Seeder):</p>
            <div className="grid grid-cols-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setEmail('admin@pesantren.com');
                  setPassword('SimahadAdmin2026!');
                }}
                className="text-left rounded-lg px-2 py-1 hover:bg-emerald-50 hover:text-[#0f3d2e] transition"
              >
                • <strong>ADMIN:</strong> admin@pesantren.com
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setEmail('guru@pesantren.com');
                  setPassword('SimahadGuru2026!');
                }}
                className="text-left rounded-lg px-2 py-1 hover:bg-emerald-50 hover:text-[#0f3d2e] transition"
              >
                • <strong>GURU:</strong> guru@pesantren.com
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setEmail('wali@pesantren.com');
                  setPassword('SimahadWali2026!');
                }}
                className="text-left rounded-lg px-2 py-1 hover:bg-emerald-50 hover:text-[#0f3d2e] transition"
              >
                • <strong>WALI:</strong> wali@pesantren.com
              </button>
            </div>
            <p className="text-[11px] text-slate-500 pt-1">
              Pendaftaran baru otomatis memiliki role <strong>WALI</strong> demi keamanan anti-privilege escalation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

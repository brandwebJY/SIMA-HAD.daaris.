'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  HeartHandshake,
  Home,
  Laptop,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { DataPagination } from '@/components/ui/DataPagination';
import { formatTanggalIndo, formatTanggalJamIndo } from '@/lib/utils';
import type { Jenjang, PengaturanPesantren, StatusMukim } from '@/types/database';

interface GaleriItem {
  id: string;
  judul: string;
  ringkasan: string;
  konten: string;
  gambar_url: string;
  kategori: string;
  tanggal_kegiatan: string;
}

interface AgendaItem {
  id: string;
  judul: string;
  deskripsi: string;
  kategori: string;
  jenjang_target: string;
  tanggal_mulai: string;
  lokasi: string;
  lampiran_url?: string | null;
  lampiran_nama?: string | null;
}

interface AlumniItem {
  id: string;
  nama_lengkap: string;
  jenis_kelamin: string;
  jenjang_asal_alumni: Jenjang;
  tahun_keluar_lulus: number | null;
}

interface LandingData {
  profil: PengaturanPesantren | null;
  galeri: GaleriItem[];
  agenda: AgendaItem[];
  alumni: {
    data: AlumniItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  counts: {
    aktif: { TK: number; TPA: number; SMP: number; SMA: number; total: number };
    alumni: { TK: number; TPA: number; SMP: number; SMA: number; total: number };
  };
}

const HERO_SLIDES = [
  {
    titlePrefix: 'Mencetak Generasi Qur’ani,',
    titleGold: 'Berprestasi',
    subtitle:
      'Pondok Pesantren Terpadu Multi-Jenjang (TK, TPA, SMP, SMA & Asrama) yang memadukan kurikulum nasional, tahfidz bersanad, dan pengawasan digital terintegrasi.',
    image:
      'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1600&q=80',
  },
  {
    titlePrefix: 'Tarbiyah Modern &',
    titleGold: 'Berakhlak Mulia',
    subtitle:
      'Didukung pembinaan asrama 24 jam, mutaba’ah ibadah harian, E-Rapor A4 resmi, serta gerbang kunjungan berbasis QRIS aman untuk ketenangan wali santri.',
    image:
      'https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?auto=format&fit=crop&w=1600&q=80',
  },
  {
    titlePrefix: 'Sinergi Pesantren &',
    titleGold: 'Wali Santri',
    subtitle:
      'Pantau kehadiran sekolah, setoran mengaji, shalat berjamaah, hingga pembayaran SPP otomatis dalam satu portal terpadu yang ramah di HP maupun laptop.',
    image:
      'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&q=80',
  },
];

export function LandingClient() {
  const { showToast } = useToast();
  const [slideIdx, setSlideIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [typingIndex, setTypingIndex] = useState(0);
  const [typingChar, setTypingChar] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [landing, setLanding] = useState<LandingData | null>(null);
  const [loadingLanding, setLoadingLanding] = useState(true);

  // Alumni Filter & Pagination (Server-Side)
  const [alumniSearch, setAlumniSearch] = useState('');
  const [alumniJenjang, setAlumniJenjang] = useState('');
  const [alumniTahun, setAlumniTahun] = useState('');
  const [alumniPage, setAlumniPage] = useState(1);

  // PSB State
  const [psbTab, setPsbTab] = useState<'DAFTAR' | 'CEK_STATUS'>('DAFTAR');
  const [psbSubmitting, setPsbSubmitting] = useState(false);
  const [psbSuccessReg, setPsbSuccessReg] = useState<string | null>(null);
  const [psbForm, setPsbForm] = useState({
    nama_calon: '',
    jenis_kelamin: 'L' as 'L' | 'P',
    tanggal_lahir: '',
    jenjang_tujuan: 'SMP' as Jenjang,
    pilihan_mukim: 'MUKIM' as StatusMukim,
    nama_wali: '',
    no_hp_wali: '',
    email_wali: '',
    alamat: '',
    asal_sekolah: '',
    berkas_kk_url: '',
    berkas_akta_url: '',
    berkas_ijazah_url: '',
  });
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  // Cek Status PSB
  const [cekNoReg, setCekNoReg] = useState('');
  const [cekLoading, setCekLoading] = useState(false);
  const [cekResult, setCekResult] = useState<{
    no_registrasi: string;
    nama_calon: string;
    jenjang_tujuan: string;
    pilihan_mukim: string;
    status_verifikasi: string;
    catatan_admin: string | null;
    created_at: string;
  } | null>(null);

  const fetchLandingData = useCallback(async () => {
    setLoadingLanding(true);
    try {
      const qs = new URLSearchParams({
        page: String(alumniPage),
        limit: '8',
      });
      if (alumniSearch.trim()) qs.set('search', alumniSearch.trim());
      if (alumniJenjang) qs.set('jenjang', alumniJenjang);
      if (alumniTahun.trim()) qs.set('tahun', alumniTahun.trim());

      const res = await fetch(`/api/public/landing?${qs.toString()}`);
      if (!res.ok) throw new Error('Gagal memuat data pesantren');
      const json = (await res.json()) as LandingData;
      setLanding(json);
    } catch {
      // Graceful handling when DB not seeded yet
    } finally {
      setLoadingLanding(false);
    }
  }, [alumniJenjang, alumniPage, alumniSearch, alumniTahun]);

  useEffect(() => {
    fetchLandingData();
  }, [fetchLandingData]);

  async function handleFileUpload(
    field: 'berkas_kk_url' | 'berkas_akta_url' | 'berkas_ijazah_url',
    docType: string,
    file: File | undefined
  ) {
    if (!file) return;
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('docType', docType);
      const res = await fetch('/api/psb/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Upload berkas gagal');
      }
      setPsbForm((prev) => ({ ...prev, [field]: json.path }));
      showToast({
        title: 'Berkas terunggah',
        description: `${file.name} berhasil divalidasi dan disimpan aman.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal mengunggah berkas',
        description: err instanceof Error ? err.message : 'Periksa tipe file (PDF/JPG/PNG, maks 2MB).',
        variant: 'error',
      });
    } finally {
      setUploadingField(null);
    }
  }

  async function handlePsbSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPsbSubmitting(true);
    try {
      const res = await fetch('/api/psb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(psbForm),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Pendaftaran gagal dikirim');
      }
      setPsbSuccessReg(json.data.no_registrasi);
      showToast({
        title: 'Pendaftaran PSB Berhasil!',
        description: `Nomor Registrasi Anda: ${json.data.no_registrasi}`,
        variant: 'success',
      });
      setPsbForm({
        nama_calon: '',
        jenis_kelamin: 'L',
        tanggal_lahir: '',
        jenjang_tujuan: 'SMP',
        pilihan_mukim: 'MUKIM',
        nama_wali: '',
        no_hp_wali: '',
        email_wali: '',
        alamat: '',
        asal_sekolah: '',
        berkas_kk_url: '',
        berkas_akta_url: '',
        berkas_ijazah_url: '',
      });
    } catch (err) {
      showToast({
        title: 'Gagal mengirim PSB',
        description: err instanceof Error ? err.message : 'Periksa kembali isian formulir.',
        variant: 'error',
      });
    } finally {
      setPsbSubmitting(false);
    }
  }

  async function handleCekStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!cekNoReg.trim()) return;
    setCekLoading(true);
    setCekResult(null);
    try {
      const res = await fetch(`/api/psb?no_registrasi=${encodeURIComponent(cekNoReg.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Nomor registrasi tidak ditemukan.');
      setCekResult(json.data);
    } catch (err) {
      showToast({
        title: 'Status tidak ditemukan',
        description: err instanceof Error ? err.message : 'Pastikan nomor registrasi benar.',
        variant: 'warning',
      });
    } finally {
      setCekLoading(false);
    }
  }

  const profil = landing?.profil;
  const namaPesantren = profil?.nama_pesantren || "Pondok Pesantren Terpadu SIMA'HAD";
  const slides =
    profil?.hero_slides && profil.hero_slides.length > 0 ? profil.hero_slides : HERO_SLIDES;
  const safeSlideIdx = slideIdx % slides.length;
  const currentSlide = slides[safeSlideIdx];
  const typingPhrases =
    profil?.hero_typing_texts && profil.hero_typing_texts.length > 0
      ? profil.hero_typing_texts
      : [
          "Mencetak Generasi Qur'ani & Berakhlak Mulia",
          'Unggul dalam Sains, Tahfidz & Kitab Kuning',
          'Sistem Terpadu TK, TPA, SMP, SMA & Asrama',
        ];
  const sections = profil?.landing_sections || {};
  const yearsCount = profil?.tahun_berdiri ? Math.max(1, new Date().getFullYear() - profil.tahun_berdiri) : 21;

  // Auto-advance Beranda photo slider
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  // Typing text animation on Hero Beranda
  useEffect(() => {
    const currentPhrase = typingPhrases[typingIndex % typingPhrases.length] || '';
    const speed = isDeleting ? 35 : 65;
    const timer = setTimeout(() => {
      if (!isDeleting && typingChar < currentPhrase.length) {
        setTypingChar((c) => c + 1);
      } else if (!isDeleting && typingChar >= currentPhrase.length) {
        setTimeout(() => setIsDeleting(true), 1400);
      } else if (isDeleting && typingChar > 0) {
        setTypingChar((c) => c - 1);
      } else {
        setIsDeleting(false);
        setTypingIndex((idx) => (idx + 1) % typingPhrases.length);
      }
    }, speed);
    return () => clearTimeout(timer);
  }, [isDeleting, typingChar, typingIndex, typingPhrases]);

  const typedText = (typingPhrases[typingIndex % typingPhrases.length] || '').slice(0, typingChar);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 1. TOP UTILITY BAR (MATCHING REFERENCE SCREENSHOT) */}
      <div className="bg-[#0f3d2e] text-emerald-50 text-xs border-b border-emerald-950/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-4 truncate">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>{profil?.telepon || '+62 21-8790-1234'}</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>{profil?.email || 'info@simahad.sch.id'}</span>
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5 truncate max-w-xs">
              <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{profil?.alamat || 'Kompleks Pesantren Terpadu, Bogor'}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <a href="#alumni" className="hidden md:inline hover:text-amber-300 transition">
              Alumni
            </a>
            <a href="#agenda" className="hidden md:inline hover:text-amber-300 transition">
              Agenda & Galeri
            </a>
            <Link href="/login" className="inline-flex items-center gap-1 hover:text-amber-300 font-medium transition">
              <LogIn className="h-3.5 w-3.5" />
              <span>Portal Login</span>
            </Link>
            <a
              href="#psb"
              className="inline-flex items-center rounded bg-amber-500 hover:bg-amber-400 px-3 py-1 font-bold text-slate-950 text-[11px] tracking-wide uppercase transition"
            >
              PSB ONLINE
            </a>
          </div>
        </div>
      </div>

      {/* 2. MAIN STICKY NAVBAR */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            {profil?.logo_url ? (
              <img
                src={profil.logo_url}
                alt={`Logo ${namaPesantren}`}
                className="h-10 w-10 rounded-xl object-cover shadow-sm border border-amber-400/50 bg-white"
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-[#0f3d2e] flex items-center justify-center shadow-sm border border-amber-400/50">
                <ShieldCheck className="h-5 w-5 text-amber-400" />
              </div>
            )}
            <div>
              <span className="block font-serif text-base sm:text-xl font-bold tracking-tight text-[#0f3d2e] leading-none">
                {namaPesantren}
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-0.5">
                Pesantren Multi-Jenjang
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-slate-700">
            <a href="#beranda" className="text-[#0f3d2e] border-b-2 border-amber-500 pb-1">
              Beranda
            </a>
            <a href="#profil" className="hover:text-[#0f3d2e] transition">
              Profil
            </a>
            <a href="#jenjang" className="hover:text-[#0f3d2e] transition">
              Jenjang
            </a>
            <a href="#fasilitas" className="hover:text-[#0f3d2e] transition">
              Fasilitas
            </a>
            <a href="#psb" className="hover:text-[#0f3d2e] transition">
              PSB Online
            </a>
            <a href="#alumni" className="hover:text-[#0f3d2e] transition">
              Alumni
            </a>
            <a href="#galeri" className="hover:text-[#0f3d2e] transition">
              Galeri
            </a>
            <a href="#lokasi" className="hover:text-[#0f3d2e] transition">
              Lokasi
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-3.5 py-2 text-xs font-semibold text-white transition"
            >
              <LogIn className="h-3.5 w-3.5 text-amber-400" />
              Masuk Portal
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
              aria-label="Menu navigasi"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen ? (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2 text-sm font-medium">
            {[
              ['#beranda', 'Beranda'],
              ['#profil', 'Profil Yayasan'],
              ['#jenjang', 'Jenjang TK • TPA • SMP • SMA'],
              ['#fasilitas', 'Fasilitas & Keunggulan'],
              ['#psb', 'PSB Online & Cek Status'],
              ['#alumni', 'Direktori Alumni'],
              ['#galeri', 'Galeri & Agenda'],
              ['#lokasi', 'Peta Lokasi'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-emerald-50 hover:text-[#0f3d2e]"
              >
                {label}
              </a>
            ))}
            <Link
              href="/login"
              className="block rounded-lg bg-[#0f3d2e] px-3 py-2.5 text-center font-semibold text-white"
            >
              Login Admin / Guru / Wali Santri
            </Link>
          </div>
        ) : null}
      </header>

      {/* 3. FULL-WIDTH HERO BANNER (SWIPEABLE PHOTO SLIDER + TYPING TEXT) */}
      <section
        id="beranda"
        onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const diff = touchStartX - (e.changedTouches[0]?.clientX ?? touchStartX);
          if (diff > 40) setSlideIdx((i) => (i + 1) % slides.length);
          else if (diff < -40) setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
          setTouchStartX(null);
        }}
        className="relative h-[490px] sm:h-[540px] overflow-hidden bg-slate-900 select-none"
      >
        <img
          key={currentSlide.image}
          src={currentSlide.image}
          alt={`Foto Beranda ${namaPesantren}`}
          className="absolute inset-0 h-full w-full object-cover opacity-55 transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07241a]/90 via-[#0f3d2e]/70 to-transparent" />

        <div className="relative z-10 mx-auto max-w-7xl h-full px-4 sm:px-6 flex flex-col justify-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-amber-400/40 px-3 py-1 text-xs font-semibold text-amber-300 mb-3 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Tahun Ajaran {profil?.tahun_ajaran_aktif || '2026/2027'} • TK • TPA • SMP • SMA & Asrama
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white leading-tight">
              {currentSlide.titlePrefix}{' '}
              <span className="text-amber-400">{currentSlide.titleGold}</span>
            </h1>
            <div className="mt-3 min-h-[28px] flex items-center">
              <span className="inline-flex items-center rounded-lg bg-slate-950/55 border border-amber-400/35 px-3 py-1 text-xs sm:text-sm font-semibold text-amber-300 backdrop-blur-xs">
                <span>{typedText}</span>
                <span className="ml-1 inline-block h-4 w-0.5 bg-amber-400 animate-pulse" />
              </span>
            </div>
            <p className="mt-3 text-sm sm:text-base text-slate-100/90 leading-relaxed max-w-xl">
              {currentSlide.subtitle}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#psb"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 shadow-md transition"
              >
                PSB ONLINE DIBUKA
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#jenjang"
                className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-slate-950/40 hover:bg-slate-950/60 px-5 py-3 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs transition"
              >
                JELAJAHI PROGRAM
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>

        {/* Hero Carousel Arrows */}
        <button
          type="button"
          onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
          className="flex absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/60 transition z-20"
          aria-label="Slide sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
          className="flex absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white hover:bg-black/60 transition z-20"
          aria-label="Slide berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex gap-2 z-20">
          {slides.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlideIdx(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === safeSlideIdx ? 'w-6 bg-amber-400' : 'w-2 bg-white/50'
              }`}
              aria-label={`Pilih slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* 4. FLOATING 5-COLUMN HIGHLIGHTS CARD (MATCHING REFERENCE) */}
      <section className="relative z-20 mx-auto max-w-6xl px-4 sm:px-6 -mt-10">
        <div className="rounded-2xl bg-white shadow-xl border border-slate-100 p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[
            {
              icon: <GraduationCap className="h-5 w-5 text-[#0f3d2e]" />,
              title: 'Multi-Jenjang',
              sub: 'TK, TPA, SMP & SMA Terpadu',
            },
            {
              icon: <BookOpen className="h-5 w-5 text-[#0f3d2e]" />,
              title: 'Tahfidz & Kitab',
              sub: 'Setoran harian & kajian turats',
            },
            {
              icon: <Home className="h-5 w-5 text-[#0f3d2e]" />,
              title: 'Asrama Terpantau',
              sub: 'Kontrol ibadah & absen tidur',
            },
            {
              icon: <Laptop className="h-5 w-5 text-[#0f3d2e]" />,
              title: 'E-Rapor A4 Digital',
              sub: 'Nilai akademik & akhlak real-time',
            },
            {
              icon: <QrCode className="h-5 w-5 text-[#0f3d2e]" />,
              title: 'QRIS & SPP Otomatis',
              sub: 'Kunjungan 1 jam & lunas instan',
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">{item.title}</h3>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. WELCOME / PROFIL YAYASAN (2-COLUMN LAYOUT MATCHING REFERENCE) */}
      <section id="profil" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl shadow-lg border border-slate-200">
              <img
                src={
                  sections.welcome_image_url ||
                  'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1000&q=80'
                }
                alt={`Aktivitas belajar santri ${namaPesantren}`}
                className="w-full h-72 sm:h-96 object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
              {sections.welcome_label || 'SELAMAT DATANG DI'}
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-4xl font-bold text-[#0f3d2e]">
              {namaPesantren}
            </h2>
            <p className="mt-2 text-xs font-semibold text-slate-500">
              {profil?.nama_yayasan || 'Yayasan Pendidikan Islam Al-Hikmah Terpadu'}
            </p>
            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              {profil?.tagline ||
                'Kami berkomitmen membentuk santri berakidah kokoh, berakhlak karimah, hafal Al-Qur’an, serta unggul dalam sains dan teknologi di seluruh jenjang pendidikan.'}
            </p>
            <p className="mt-3 text-xs sm:text-sm text-slate-500 leading-relaxed">
              Dipimpin oleh <strong>{profil?.pimpinan_pesantren || 'Ustadz H. Muhammad Ridwan, M.Pd.I'}</strong> di bawah naungan{' '}
              <strong>{profil?.ketua_yayasan || 'KH. Ahmad Fauzan, Lc., M.A.'}</strong>.
            </p>

            {/* 4 Key Stats Grid */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-slate-200 py-4">
              <div>
                <p className="text-xl font-extrabold text-[#0f3d2e]">
                  {landing?.counts.aktif.total ?? '-'}
                </p>
                <p className="text-[11px] font-medium text-slate-500">Santri Aktif</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-[#0f3d2e]">4 Jenjang</p>
                <p className="text-[11px] font-medium text-slate-500">TK • TPA • SMP • SMA</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-[#0f3d2e]">{yearsCount}+ Thn</p>
                <p className="text-[11px] font-medium text-slate-500">Dedikasi Tarbiyah</p>
              </div>
              <div>
                <p className="text-xl font-extrabold text-[#0f3d2e]">
                  {landing?.counts.alumni.total ?? '-'}
                </p>
                <p className="text-[11px] font-medium text-slate-500">Alumni Tercatat</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#psb"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition"
              >
                Daftar Santri Baru
                <ArrowRight className="h-4 w-4 text-amber-400" />
              </a>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 transition"
              >
                Portal Wali & Guru
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. ACADEMICS / MULTI-JENJANG ("Explore. Learn. Excel." + Circular Photo Collage) */}
      <section id="jenjang" className="bg-slate-50 py-16 border-y border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
            {sections.academics_subtitle || 'PROGRAM PENDIDIKAN TERPADU'}
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-4xl font-bold text-[#0f3d2e]">
            {sections.academics_title || 'Ilmu. Iman. Akhlak.'}
          </h2>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  jenjang: 'TK Islam Terpadu',
                  count: landing?.counts.aktif.TK ?? 0,
                  icon: <Sparkles className="h-6 w-6 text-[#0f3d2e]" />,
                  desc: 'Pembentukan karakter Islami sejak dini, hafalan doa harian, Iqro ceria, dan motorik kreatif.',
                },
                {
                  jenjang: 'TPA Al-Qur’an',
                  count: landing?.counts.aktif.TPA ?? 0,
                  icon: <BookOpen className="h-6 w-6 text-[#0f3d2e]" />,
                  desc: 'Tahsin, tajwid berjenjang (Tilawati/Iqro), adab majelis ilmu, dan target hafalan Juz Amma.',
                },
                {
                  jenjang: 'SMP Terpadu & Asrama',
                  count: landing?.counts.aktif.SMP ?? 0,
                  icon: <GraduationCap className="h-6 w-6 text-[#0f3d2e]" />,
                  desc: 'Kurikulum nasional terakreditasi dipadukan program tahfidz Al-Qur’an, fiqih, dan pembiasaan bahasa.',
                },
                {
                  jenjang: 'SMA Pesantren Unggulan',
                  count: landing?.counts.aktif.SMA ?? 0,
                  icon: <Award className="h-6 w-6 text-[#0f3d2e]" />,
                  desc: 'Pendalaman sains, kajian kitab kuning turats, kepemimpinan, serta persiapan PTN & Timur Tengah.',
                },
              ].map((card) => (
                <div
                  key={card.jenjang}
                  className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 flex items-center justify-center">
                      {card.icon}
                    </div>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      {card.count} Santri Aktif
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{card.jenjang}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Right Circular Collage + Emerald Holistic Badge (Reference Match) */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="relative w-72 h-72 sm:w-80 sm:h-80">
                <div className="w-full h-full rounded-full overflow-hidden border-8 border-white shadow-2xl">
                  <img
                    src="https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=80"
                    alt="Pembinaan Holistik Santri"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[90%] rounded-xl bg-[#0f3d2e] px-5 py-3 text-center text-white shadow-xl border border-amber-400/40">
                  <p className="font-serif text-base font-bold text-white">
                    {sections.holistic_title || 'Tarbiyah Holistik'}
                  </p>
                  <p className="text-[11px] font-semibold tracking-wide text-amber-300">
                    {sections.holistic_subtitle || 'Akal • Qalbu • Akhlak Karimah'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. WORLD-CLASS INFRASTRUCTURE / FASILITAS (4 PHOTO CARDS WITH BADGE) */}
      <section id="fasilitas" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
              FASILITAS & EKOSISTEM DIGITAL
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-4xl font-bold text-[#0f3d2e]">
              {sections.facilities_title || 'Sarana Nyaman & Sistem Terpadu'}
            </h2>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              title: 'Masjid & Halaqah Tahfidz',
              desc: 'Pusat ibadah berjamaah 5 waktu, shalat dhuha, tahajud, dan setoran Al-Qur’an.',
              icon: <BookOpen className="h-4 w-4 text-white" />,
              img: 'https://images.unsplash.com/photo-1564769625905-50e93615e769?auto=format&fit=crop&w=800&q=80',
            },
            {
              title: 'Ruang Belajar Modern',
              desc: 'Kelas representatif untuk TK, TPA, SMP & SMA dengan laboratorium sains & komputer.',
              icon: <Building2 className="h-4 w-4 text-white" />,
              img: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=80',
            },
            {
              title: 'Asrama & Kontrol Musyrif',
              desc: 'Kamar asrama terawat, layanan UKS, izin pulang terpantau, serta absensi tidur malam.',
              icon: <HeartHandshake className="h-4 w-4 text-white" />,
              img: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
            },
            {
              title: 'Gerbang QRIS & Portal Wali',
              desc: 'Presensi kunjungan 1 jam, kedatangan libur, E-Rapor A4 & pembayaran SPP otomatis.',
              icon: <QrCode className="h-4 w-4 text-white" />,
              img: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80',
            },
          ].map((fac) => (
            <div
              key={fac.title}
              className="group rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg transition-all"
            >
              <div className="relative h-44 overflow-hidden">
                <img
                  src={fac.img}
                  alt={fac.title}
                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute -bottom-4 left-4 h-9 w-9 rounded-lg bg-[#0f3d2e] border-2 border-white flex items-center justify-center shadow">
                  {fac.icon}
                </div>
              </div>
              <div className="p-4 pt-6">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">{fac.title}</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{fac.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. DOKUMENTASI KEGIATAN (5-COLUMN STRIP) & AGENDA PUBLIK */}
      <section id="galeri" className="bg-slate-50 py-16 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
                KEHIDUPAN SANTRI
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#0f3d2e]">
                Dokumentasi Kegiatan Pesantren
              </h2>
            </div>
          </div>

          {loadingLanding && !landing ? (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-44 rounded-xl bg-slate-200 animate-pulse" />
              ))}
            </div>
          ) : (landing?.galeri?.length || 0) === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Belum ada dokumentasi kegiatan yang dipublikasikan. Admin dapat menambahkannya melalui Panel Admin.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {landing!.galeri.slice(0, 5).map((item) => (
                <article
                  key={item.id}
                  className="group rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition"
                >
                  <div className="h-36 overflow-hidden">
                    <img
                      src={item.gambar_url}
                      alt={item.judul}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                      {item.kategori} • {formatTanggalIndo(item.tanggal_kegiatan)}
                    </span>
                    <h3 className="mt-1 text-xs font-bold text-slate-900 line-clamp-2">
                      {item.judul}
                    </h3>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Agenda Kegiatan Publik */}
          <div id="agenda" className="mt-14">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-[#0f3d2e]" />
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                Agenda Kegiatan Besar Pesantren
              </h3>
            </div>
            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              {(landing?.agenda || []).slice(0, 6).map((ag) => (
                <div
                  key={ag.id}
                  className="rounded-xl bg-white border border-slate-200 p-4 shadow-xs hover:border-emerald-300 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      {ag.kategori}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-700">
                      {ag.jenjang_target}
                    </span>
                  </div>
                  <h4 className="mt-2.5 text-sm font-bold text-slate-900">{ag.judul}</h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{ag.deskripsi}</p>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col gap-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-emerald-700" />
                      {formatTanggalJamIndo(ag.tanggal_mulai)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-amber-600" />
                      {ag.lokasi}
                    </span>
                    {ag.lampiran_url ? (
                      <a
                        href={ag.lampiran_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-[#0f3d2e] transition w-fit"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Unduh Lampiran: {ag.lampiran_nama || 'Dokumen Agenda'}
                        <Download className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
              {!loadingLanding && (landing?.agenda?.length || 0) === 0 ? (
                <div className="md:col-span-3 rounded-xl bg-white border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  Belum ada agenda publik terjadwal.
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* 9. PSB ONLINE & CEK STATUS PENDAFTARAN */}
      <section id="psb" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden">
          <div className="bg-[#0f3d2e] px-6 py-6 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
                PENERIMAAN SANTRI BARU (PSB ONLINE)
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold">
                Formulir Pendaftaran & Cek Status
              </h2>
            </div>
            <div className="flex rounded-xl bg-white/10 p-1">
              <button
                type="button"
                onClick={() => setPsbTab('DAFTAR')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  psbTab === 'DAFTAR' ? 'bg-amber-500 text-slate-950' : 'text-white hover:bg-white/10'
                }`}
              >
                Daftar Baru
              </button>
              <button
                type="button"
                onClick={() => setPsbTab('CEK_STATUS')}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  psbTab === 'CEK_STATUS' ? 'bg-amber-500 text-slate-950' : 'text-white hover:bg-white/10'
                }`}
              >
                Cek Status Registrasi
              </button>
            </div>
          </div>

          <div className="p-6">
            {psbTab === 'DAFTAR' ? (
              <div>
                {psbSuccessReg ? (
                  <div className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-emerald-950">
                          Pendaftaran Berhasil! Simpan Nomor Registrasi Anda:
                        </p>
                        <p className="mt-1 text-lg font-mono font-extrabold text-[#0f3d2e]">
                          {psbSuccessReg}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCekNoReg(psbSuccessReg);
                        setPsbTab('CEK_STATUS');
                      }}
                      className="rounded-lg bg-[#0f3d2e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14533e]"
                    >
                      Cek Status Sekarang
                    </button>
                  </div>
                ) : null}

                <form onSubmit={handlePsbSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Lengkap Calon Santri *
                    </label>
                    <input
                      required
                      type="text"
                      value={psbForm.nama_calon}
                      onChange={(e) => setPsbForm({ ...psbForm, nama_calon: e.target.value })}
                      placeholder="Contoh: Muhammad Fatih"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jenis Kelamin *
                    </label>
                    <select
                      value={psbForm.jenis_kelamin}
                      onChange={(e) => setPsbForm({ ...psbForm, jenis_kelamin: e.target.value as 'L' | 'P' })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    >
                      <option value="L">Laki-laki (Putra)</option>
                      <option value="P">Perempuan (Putri)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tanggal Lahir *
                    </label>
                    <input
                      required
                      type="date"
                      value={psbForm.tanggal_lahir}
                      onChange={(e) => setPsbForm({ ...psbForm, tanggal_lahir: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Jenjang Tujuan *
                    </label>
                    <select
                      value={psbForm.jenjang_tujuan}
                      onChange={(e) => setPsbForm({ ...psbForm, jenjang_tujuan: e.target.value as Jenjang })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    >
                      <option value="TK">TK Islam Terpadu</option>
                      <option value="TPA">TPA Al-Qur&apos;an</option>
                      <option value="SMP">SMP Terpadu</option>
                      <option value="SMA">SMA Pesantren</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pilihan Program Asrama *
                    </label>
                    <select
                      value={psbForm.pilihan_mukim}
                      onChange={(e) => setPsbForm({ ...psbForm, pilihan_mukim: e.target.value as StatusMukim })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    >
                      <option value="MUKIM">Mukim Asrama (Tinggal di Pondok)</option>
                      <option value="NON_MUKIM">Non-Mukim (Pulang-Pergi)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Asal Sekolah / TK Sebelumnya
                    </label>
                    <input
                      type="text"
                      value={psbForm.asal_sekolah}
                      onChange={(e) => setPsbForm({ ...psbForm, asal_sekolah: e.target.value })}
                      placeholder="Contoh: SDIT Al-Ikhlas"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Orang Tua / Wali *
                    </label>
                    <input
                      required
                      type="text"
                      value={psbForm.nama_wali}
                      onChange={(e) => setPsbForm({ ...psbForm, nama_wali: e.target.value })}
                      placeholder="Nama Wali Santri"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nomor WhatsApp Wali *
                    </label>
                    <input
                      required
                      type="tel"
                      value={psbForm.no_hp_wali}
                      onChange={(e) => setPsbForm({ ...psbForm, no_hp_wali: e.target.value })}
                      placeholder="0812xxxxxxxx"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Wali *
                    </label>
                    <input
                      required
                      type="email"
                      value={psbForm.email_wali}
                      onChange={(e) => setPsbForm({ ...psbForm, email_wali: e.target.value })}
                      placeholder="wali@email.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Alamat Lengkap *
                    </label>
                    <input
                      required
                      type="text"
                      value={psbForm.alamat}
                      onChange={(e) => setPsbForm({ ...psbForm, alamat: e.target.value })}
                      placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                    />
                  </div>

                  {/* Secure File Uploads (PDF, JPG, PNG max 2MB) */}
                  {(
                    [
                      ['berkas_kk_url', 'kk', 'Kartu Keluarga (PDF/JPG/PNG)'],
                      ['berkas_akta_url', 'akta', 'Akta Kelahiran (PDF/JPG/PNG)'],
                      ['berkas_ijazah_url', 'ijazah', 'Ijazah / Rapor Terakhir'],
                    ] as const
                  ).map(([field, docType, label]) => (
                    <div key={field} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {label}
                      </label>
                      <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600 hover:border-emerald-500 transition">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <Upload className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                          {uploadingField === field
                            ? 'Mengunggah...'
                            : psbForm[field]
                              ? 'Berkas siap (Terverifikasi)'
                              : 'Pilih file (Maks 2MB)'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => handleFileUpload(field, docType, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  ))}

                  <div className="md:col-span-2 lg:col-span-3 flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={psbSubmitting || uploadingField !== null}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-6 py-3 text-sm font-bold text-white shadow transition"
                    >
                      <FileCheck2 className="h-4 w-4 text-amber-400" />
                      {psbSubmitting ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran Santri Baru'}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="max-w-xl mx-auto py-4">
                <form onSubmit={handleCekStatus} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={cekNoReg}
                    onChange={(e) => setCekNoReg(e.target.value)}
                    placeholder="Masukkan Nomor Registrasi (cth: PSB-202612-001)"
                    className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm uppercase focus:border-[#0f3d2e] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={cekLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-5 py-2.5 text-sm font-bold text-white transition"
                  >
                    <Search className="h-4 w-4 text-amber-400" />
                    {cekLoading ? 'Mencari...' : 'Cek Status'}
                  </button>
                </form>

                {cekResult ? (
                  <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#0f3d2e]">
                        {cekResult.no_registrasi}
                      </span>
                      <span className="rounded-full bg-[#0f3d2e] px-3 py-0.5 text-xs font-bold text-amber-300">
                        {cekResult.status_verifikasi}
                      </span>
                    </div>
                    <p className="font-bold text-slate-900">{cekResult.nama_calon}</p>
                    <p className="text-xs text-slate-600">
                      Jenjang: <strong>{cekResult.jenjang_tujuan}</strong> • Program:{' '}
                      <strong>{cekResult.pilihan_mukim}</strong>
                    </p>
                    {cekResult.catatan_admin ? (
                      <p className="text-xs text-slate-700 bg-white rounded-lg p-2.5 border border-slate-200">
                        Catatan Panitia: {cekResult.catatan_admin}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 10. DIREKTORI / REKAP ALUMNI PUBLIK LINTAS JENJANG */}
      <section id="alumni" className="bg-slate-50 py-16 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
                JEJAK ALUMNI PESANTREN
              </p>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold text-[#0f3d2e]">
                Direktori & Rekap Alumni Lintas Jenjang
              </h2>
            </div>

            {/* Summary badges per jenjang */}
            <div className="flex flex-wrap gap-2">
              {(['TK', 'TPA', 'SMP', 'SMA'] as const).map((j) => (
                <span
                  key={j}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Alumni {j}:{' '}
                  <strong className="text-[#0f3d2e]">{landing?.counts.alumni[j] ?? 0}</strong>
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
              <div className="sm:col-span-2 relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={alumniSearch}
                  onChange={(e) => {
                    setAlumniSearch(e.target.value);
                    setAlumniPage(1);
                  }}
                  placeholder="Cari nama alumni..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
                />
              </div>
              <select
                value={alumniJenjang}
                onChange={(e) => {
                  setAlumniJenjang(e.target.value);
                  setAlumniPage(1);
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
              >
                <option value="">Semua Jenjang (TK–SMA)</option>
                <option value="TK">TK</option>
                <option value="TPA">TPA</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
              </select>
              <input
                type="number"
                value={alumniTahun}
                onChange={(e) => {
                  setAlumniTahun(e.target.value);
                  setAlumniPage(1);
                }}
                placeholder="Filter Tahun Lulus (cth: 2025)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3 font-semibold">Nama Alumni</th>
                    <th className="py-2.5 px-3 font-semibold">L/P</th>
                    <th className="py-2.5 px-3 font-semibold">Jenjang Asal</th>
                    <th className="py-2.5 px-3 font-semibold">Tahun Lulus / Keluar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(landing?.alumni.data || []).map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{a.nama_lengkap}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {a.jenis_kelamin === 'L' ? 'Putra' : 'Putri'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-bold text-[#0f3d2e]">
                          {a.jenjang_asal_alumni}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">
                        {a.tahun_keluar_lulus || '-'}
                      </td>
                    </tr>
                  ))}
                  {!loadingLanding && (landing?.alumni.data.length || 0) === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-sm text-slate-500">
                        Tidak ada data alumni yang sesuai filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            {landing?.alumni ? (
              <DataPagination
                page={landing.alumni.page}
                totalPages={landing.alumni.totalPages}
                total={landing.alumni.total}
                onPageChange={(p) => setAlumniPage(p)}
              />
            ) : null}
          </div>
        </div>
      </section>

      {/* 11. LOKASI SPESIFIK (GOOGLE MAPS EMBED + PETUNJUK ARAH) */}
      <section id="lokasi" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
              LOKASI KAMPUS PESANTREN
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#0f3d2e]">
              Kunjungi {namaPesantren}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {profil?.alamat || 'Jl. Pesantren Terpadu No. 99, Kec. Sukamaju, Kab. Bogor, Jawa Barat 16810'}
            </p>
            <div className="space-y-2 text-sm text-slate-700">
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-emerald-700" />
                <span>{profil?.telepon || '+62 21-8790-1234'}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-700" />
                <span>{profil?.email || 'info@simahad.sch.id'}</span>
              </p>
            </div>
            <a
              href={
                profil?.maps_direct_url ||
                'https://www.google.com/maps/search/?api=1&query=-6.597147,106.806039'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] px-5 py-3 text-xs sm:text-sm font-bold text-white shadow transition"
            >
              <MapPin className="h-4 w-4 text-amber-400" />
              Buka di Google Maps / Petunjuk Arah
            </a>
          </div>
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-md h-72 sm:h-80 bg-slate-100">
              <iframe
                title="Peta Lokasi Pondok Pesantren Terpadu SIMA'HAD"
                src={
                  profil?.maps_embed_url ||
                  'https://www.google.com/maps?q=-6.597147,106.806039&z=15&output=embed'
                }
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 12. BOTTOM EMERALD CTA BANNER (MATCHING REFERENCE) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pb-12">
        <div className="rounded-2xl bg-[#0f3d2e] px-6 py-8 sm:px-10 flex flex-wrap items-center justify-between gap-6 shadow-xl">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-white/10 border border-amber-400/40 flex items-center justify-center shrink-0">
              <GraduationCap className="h-6 w-6 text-amber-400" />
            </div>
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-white">
                {sections.cta_title || 'Pendaftaran Santri Baru Dibuka'} — TA{' '}
                {profil?.tahun_ajaran_aktif || '2026/2027'}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/85 mt-0.5">
                {sections.cta_subtitle ||
                  "Berikan pendidikan terbaik yang memadukan Al-Qur'an, akhlak, dan prestasi akademik."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="#psb"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 transition"
            >
              DAFTAR SEKARANG
              <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 hover:bg-white/20 px-5 py-3 text-xs sm:text-sm font-semibold text-white transition"
            >
              <Users className="h-4 w-4 text-amber-300" />
              Portal Wali / Guru
            </Link>
          </div>
        </div>
      </section>

      {/* 13. DEEP FOREST GREEN 4-COLUMN FOOTER (MATCHING REFERENCE) */}
      <footer className="bg-[#07241a] text-emerald-100/80 border-t border-emerald-900">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              {profil?.logo_url ? (
                <img
                  src={profil.logo_url}
                  alt={namaPesantren}
                  className="h-8 w-8 rounded-lg object-cover bg-white border border-amber-400/50"
                />
              ) : (
                <ShieldCheck className="h-6 w-6 text-amber-400" />
              )}
              <span className="font-serif text-lg font-bold">{namaPesantren}</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-emerald-100/75">
              Sistem Informasi Manajemen & Akademik Pesantren Terpadu Multi-Jenjang (TK, TPA, SMP, SMA & Asrama).
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3">
              Tautan Cepat
            </h4>
            <ul className="space-y-2 text-xs">
              <li><a href="#beranda" className="hover:text-white transition">Beranda</a></li>
              <li><a href="#profil" className="hover:text-white transition">Profil Pesantren</a></li>
              <li><a href="#jenjang" className="hover:text-white transition">Jenjang TK–SMA</a></li>
              <li><a href="#psb" className="hover:text-white transition">PSB Online</a></li>
              <li><a href="#alumni" className="hover:text-white transition">Direktori Alumni</a></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3">
              Portal Sistem
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/login" className="hover:text-white transition">Login Admin & Bendahara</Link></li>
              <li><Link href="/login" className="hover:text-white transition">Login Guru / Ustadz / Musyrif</Link></li>
              <li><Link href="/login" className="hover:text-white transition">Login Wali Santri</Link></li>
              <li><Link href="/qris/scan" className="hover:text-white transition">Scan Presensi QRIS Gerbang</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-3">
              Kontak Resmi
            </h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{profil?.alamat || 'Jl. Pesantren Terpadu No. 99, Kab. Bogor'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>{profil?.telepon || '+62 21-8790-1234'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>{profil?.email || 'info@simahad.sch.id'}</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-emerald-900/60 py-4 text-center text-[11px] text-emerald-100/60">
          © {new Date().getFullYear()} {namaPesantren}. Dilindungi oleh RBAC Berlapis & Row Level Security.
        </div>
      </footer>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  Download,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  LayoutTemplate,
  Plus,
  Settings,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { DataPagination } from '@/components/ui/DataPagination';
import { useToast } from '@/components/ui/ToastProvider';
import {
  exportRowsToCSV,
  exportRowsToExcel,
  exportTableToPdfA4,
} from '@/lib/export/exporters';
import { formatTanggalJamIndo, NAMA_BULAN } from '@/lib/utils';
import type {
  HeroSlide,
  JadwalMengajar,
  Jenjang,
  Kelas,
  PengaturanPesantren,
  Profile,
} from '@/types/database';

interface AdminRekapMasterProps {
  tab: 'rekap' | 'master';
  onMutated: () => void;
}

const REKAP_MODULS = [
  { id: 'sekolah', label: 'Absensi Sekolah' },
  { id: 'mengaji', label: 'Absensi Mengaji' },
  { id: 'ibadah', label: 'Mutabaah Ibadah' },
  { id: 'tidur', label: 'Absensi Tidur' },
  { id: 'kunjungan', label: 'Kunjungan QRIS' },
  { id: 'kedatangan_libur', label: 'Kedatangan Libur QRIS' },
  { id: 'keuangan', label: 'Keuangan & SPP' },
  { id: 'kasus', label: 'Kasus Santri' },
  { id: 'alumni', label: 'Data Alumni' },
];

export function AdminRekapMasterTabs({ tab, onMutated }: AdminRekapMasterProps) {
  const { showToast } = useToast();

  // Rekapitulasi state
  const [modul, setModul] = useState('sekolah');
  const [jenjang, setJenjang] = useState('');
  const [bulan, setBulan] = useState('');
  const [tahun, setTahun] = useState(String(new Date().getFullYear()));
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rekapRows, setRekapRows] = useState<Record<string, unknown>[]>([]);
  const [rekapTotal, setRekapTotal] = useState(0);
  const [rekapPages, setRekapPages] = useState(1);

  // Master Data state
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [pengguna, setPengguna] = useState<Profile[]>([]);
  const [pengaturan, setPengaturan] = useState<PengaturanPesantren | null>(null);
  const [agenda, setAgenda] = useState<
    Array<{
      id: string;
      judul: string;
      kategori: string;
      tanggal_mulai: string;
      lampiran_url?: string | null;
      lampiran_nama?: string | null;
    }>
  >([]);
  const [galeri, setGaleri] = useState<
    Array<{ id: string; judul: string; kategori: string; gambar_url: string; tanggal_kegiatan: string }>
  >([]);
  const [jadwalList, setJadwalList] = useState<JadwalMengajar[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const [newKelas, setNewKelas] = useState({
    nama_kelas: '',
    jenjang: 'SMP' as Jenjang,
    jenis: 'FORMAL' as 'FORMAL' | 'MENGAJI' | 'ASRAMA',
    kapasitas: 30,
  });
  const [newLibur, setNewLibur] = useState({ nama_libur: '', tanggal_mulai: '', batas_kembali: '' });
  const [newGaleri, setNewGaleri] = useState({
    judul: '',
    ringkasan: '',
    konten: '',
    gambar_url: '',
    kategori: 'Kegiatan Santri',
    tanggal_kegiatan: new Date().toISOString().slice(0, 10),
  });
  const [newAgenda, setNewAgenda] = useState({
    judul: '',
    deskripsi: '',
    kategori: 'PESANTREN' as 'PESANTREN' | 'KELAS' | 'EKSTRAKURIKULER' | 'LIBUR',
    jenjang_target: 'SEMUA',
    tanggal_mulai: '',
    lokasi: "Aula Utama SIMA'HAD",
    is_publik: true,
    lampiran_url: '',
    lampiran_nama: '',
    lampiran_mime: '',
  });
  const [newJadwal, setNewJadwal] = useState({
    guru_id: '',
    kelas_id: '',
    jenjang: 'SMP' as Jenjang,
    hari: 'Senin' as JadwalMengajar['hari'],
    jam_mulai: '07:30',
    jam_selesai: '09:00',
    mata_pelajaran: '',
    ruangan: 'Gedung A - R.01',
    tahun_ajaran: '2026/2027',
  });
  const [newTypingText, setNewTypingText] = useState('');

  const loadRekap = useCallback(async () => {
    const qs = new URLSearchParams({
      modul,
      tahun,
      page: String(page),
      limit: '25',
    });
    if (bulan) qs.set('bulan', bulan);
    if (jenjang) qs.set('jenjang', jenjang);
    if (search.trim()) qs.set('search', search.trim());

    const res = await fetch(`/api/admin/rekap?${qs.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    setRekapRows(json.data || []);
    setRekapTotal(json.total || 0);
    setRekapPages(json.totalPages || 1);
  }, [bulan, jenjang, modul, page, search, tahun]);

  const loadMaster = useCallback(async () => {
    const res = await fetch('/api/admin/master');
    if (!res.ok) return;
    const json = await res.json();
    setKelas(json.kelas || []);
    setPengguna(json.pengguna || []);
    setPengaturan(json.pengaturan || null);
    setAgenda(json.agenda || []);
    setGaleri(json.galeri || []);
    setJadwalList(json.jadwalMengajar || []);

    const guruStaff = (json.pengguna || []).filter(
      (u: Profile) => u.role === 'GURU' || u.role === 'ADMIN'
    );
    if (guruStaff.length > 0 && !newJadwal.guru_id) {
      setNewJadwal((j) => ({ ...j, guru_id: guruStaff[0].id }));
    }
    if (json.kelas?.length > 0 && !newJadwal.kelas_id) {
      setNewJadwal((j) => ({
        ...j,
        kelas_id: json.kelas[0].id,
        jenjang: json.kelas[0].jenjang,
      }));
    }
  }, [newJadwal.guru_id, newJadwal.kelas_id]);

  useEffect(() => {
    if (tab === 'rekap') loadRekap();
    else loadMaster();
  }, [tab, loadRekap, loadMaster]);

  async function uploadMediaFile(
    file: File | undefined,
    folder: string,
    key: string,
    onSuccess: (url: string) => void
  ) {
    if (!file) return;
    setUploadingKey(key);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      const res = await fetch('/api/upload/media', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload gambar gagal');
      onSuccess(json.url);
      showToast({
        title: 'Gambar terunggah',
        description: `${file.name} siap disimpan.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal mengunggah gambar',
        description: err instanceof Error ? err.message : 'Gunakan JPG/PNG/WEBP maks 5MB.',
        variant: 'error',
      });
    } finally {
      setUploadingKey(null);
    }
  }

  async function uploadAgendaAttachment(file: File | undefined) {
    if (!file) return;
    setUploadingKey('agenda_doc');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload/dokumen', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Upload dokumen gagal');
      setNewAgenda((prev) => ({
        ...prev,
        lampiran_url: json.url,
        lampiran_nama: json.fileName,
        lampiran_mime: json.mime,
      }));
      showToast({
        title: 'Lampiran Agenda Terunggah',
        description: `${json.fileName} berhasil disimpan.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal unggah dokumen',
        description: err instanceof Error ? err.message : 'Gunakan PDF, Word, Excel, PPT, atau Gambar.',
        variant: 'error',
      });
    } finally {
      setUploadingKey(null);
    }
  }

  function flattenRekapRows() {
    return rekapRows.map((row) => {
      const flat: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(row)) {
        if (k === 'santri' && v && typeof v === 'object') {
          const s = v as { nis?: string; nama_lengkap?: string; jenjang?: string };
          flat.nis = s.nis || '-';
          flat.nama_santri = s.nama_lengkap || '-';
          flat.jenjang = s.jenjang || '-';
        } else if (v && typeof v === 'object') {
          flat[k] = JSON.stringify(v);
        } else {
          flat[k] = (v as string | number | boolean | null) ?? '-';
        }
      }
      return flat;
    });
  }

  function handleExport(format: 'xlsx' | 'csv' | 'pdf') {
    const rows = flattenRekapRows();
    if (rows.length === 0) {
      showToast({ title: 'Tidak ada data untuk diekspor', variant: 'warning' });
      return;
    }
    const label = REKAP_MODULS.find((m) => m.id === modul)?.label || modul;
    const periodLabel = bulan ? `${NAMA_BULAN[Number(bulan) - 1]}-${tahun}` : `Tahunan-${tahun}`;
    const filename = `Rekap-${modul}-${periodLabel}`;

    if (format === 'xlsx') {
      exportRowsToExcel(filename, label, rows);
    } else if (format === 'csv') {
      exportRowsToCSV(filename, rows);
    } else {
      const cols = Object.keys(rows[0]).slice(0, 6);
      const body = rows.map((r) => cols.map((c) => String(r[c] ?? '-')));
      exportTableToPdfA4(
        `REKAPITULASI ${label.toUpperCase()}`,
        `Periode: ${periodLabel} • Jenjang: ${jenjang || 'Semua'}`,
        cols,
        body,
        filename
      );
    }
    showToast({ title: `Export ${format.toUpperCase()} berhasil`, variant: 'success' });
  }

  async function postMaster(entity: string, data: unknown, msg: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity, data }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan');
      showToast({ title: msg, variant: 'success' });
      loadMaster();
      onMutated();
      return true;
    } catch (err) {
      showToast({
        title: 'Gagal',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function deleteMaster(entity: string, id: string, msg: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/master?entity=${entity}&id=${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menghapus');
      showToast({ title: msg, variant: 'success' });
      loadMaster();
      onMutated();
    } catch (err) {
      showToast({
        title: 'Gagal menghapus',
        description: err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  if (tab === 'rekap') {
    const flatRows = flattenRekapRows();
    const previewCols = flatRows.length > 0 ? Object.keys(flatRows[0]).slice(0, 6) : [];

    return (
      <div className="space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Pusat Rekapitulasi Bulanan & Tahunan
              </h2>
              <p className="text-xs text-slate-500">
                Filter data lintas modul pesantren dan ekspor ke format PDF A4, Excel (.xlsx), atau CSV.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleExport('xlsx')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-2 text-xs font-bold text-white"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => handleExport('csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-3 py-2 text-xs font-bold text-white"
              >
                <FileText className="h-3.5 w-3.5 text-amber-400" />
                Cetak PDF A4
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select
              value={modul}
              onChange={(e) => {
                setModul(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {REKAP_MODULS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={jenjang}
              onChange={(e) => {
                setJenjang(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Semua Jenjang</option>
              <option value="TK">TK</option>
              <option value="TPA">TPA</option>
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
            </select>
            <select
              value={bulan}
              onChange={(e) => {
                setBulan(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="">Tahunan (Semua Bulan)</option>
              {NAMA_BULAN.map((b, i) => (
                <option key={b} value={String(i + 1)}>
                  {b}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={tahun}
              onChange={(e) => {
                setTahun(e.target.value);
                setPage(1);
              }}
              placeholder="Tahun"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama santri..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  {previewCols.map((col) => (
                    <th key={col} className="py-2 px-3 capitalize">
                      {col.replace(/_/g, ' ')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flatRows.map((row, idx) => (
                  <tr key={idx}>
                    {previewCols.map((col) => (
                      <td key={col} className="py-2 px-3 text-xs text-slate-700">
                        {String(row[col] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))}
                {flatRows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, previewCols.length)} className="py-6 text-center text-xs text-slate-500">
                      Tidak ada data rekap untuk filter periode ini.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <DataPagination page={page} totalPages={rekapPages} total={rekapTotal} onPageChange={setPage} />
        </div>
      </div>
    );
  }

  const guruStaff = pengguna.filter((u) => u.role === 'GURU' || u.role === 'ADMIN');
  const heroSlides = pengaturan?.hero_slides || [];
  const typingTexts = pengaturan?.hero_typing_texts || [];
  const sections = pengaturan?.landing_sections || {};

  return (
    <div className="space-y-6">
      {/* 1. Editor Logo, Nama Pesantren, Foto Beranda Slider, Animasi Typing & Konten Landing Page */}
      {pengaturan ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            postMaster('pengaturan', pengaturan, 'Logo, Profil & Landing Page Diperbarui');
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base flex items-center gap-2">
              <LayoutTemplate className="h-5 w-5 text-[#0f3d2e]" />
              Pengaturan Logo, Nama Pesantren & Editor Halaman Depan (Landing Page)
            </h3>
            <button
              type="submit"
              disabled={saving || uploadingKey !== null}
              className="rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-5 py-2 text-xs font-bold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
            </button>
          </div>

          {/* Logo Upload Tanpa URL + Nama & Identitas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800">Logo Resmi Pesantren (Untuk Web & Rapor A4)</p>
              <div className="flex items-center gap-3">
                {pengaturan.logo_url ? (
                  <img
                    src={pengaturan.logo_url}
                    alt="Logo Pesantren"
                    className="h-16 w-16 rounded-xl object-contain bg-white border border-slate-200 p-1"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] text-slate-500">
                    Belum ada logo
                  </div>
                )}
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-3 py-1.5 text-xs font-bold text-white">
                    <ImagePlus className="h-3.5 w-3.5 text-amber-400" />
                    {uploadingKey === 'logo' ? 'Mengunggah...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) =>
                        uploadMediaFile(e.target.files?.[0], 'logo', 'logo', (url) =>
                          setPengaturan({ ...pengaturan, logo_url: url })
                        )
                      }
                    />
                  </label>
                  {pengaturan.logo_url ? (
                    <button
                      type="button"
                      onClick={() => setPengaturan({ ...pengaturan, logo_url: null })}
                      className="block text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Hapus Logo
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Nama Pesantren / Sekolah</label>
                <input
                  required
                  type="text"
                  value={pengaturan.nama_pesantren}
                  onChange={(e) => setPengaturan({ ...pengaturan, nama_pesantren: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Nama Yayasan</label>
                <input
                  required
                  type="text"
                  value={pengaturan.nama_yayasan}
                  onChange={(e) => setPengaturan({ ...pengaturan, nama_yayasan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Pimpinan Pesantren (Rapor)</label>
                <input
                  type="text"
                  value={pengaturan.pimpinan_pesantren || ''}
                  onChange={(e) => setPengaturan({ ...pengaturan, pimpinan_pesantren: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Ketua Yayasan</label>
                <input
                  type="text"
                  value={pengaturan.ketua_yayasan || ''}
                  onChange={(e) => setPengaturan({ ...pengaturan, ketua_yayasan: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Telepon & Email</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={pengaturan.telepon}
                    onChange={(e) => setPengaturan({ ...pengaturan, telepon: e.target.value })}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                  <input
                    type="email"
                    value={pengaturan.email}
                    onChange={(e) => setPengaturan({ ...pengaturan, email: e.target.value })}
                    className="rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  value={pengaturan.alamat}
                  onChange={(e) => setPengaturan({ ...pengaturan, alamat: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
          </div>

          {/* Foto-Foto Geser Khusus BERANDA (Upload Langsung Tanpa Link URL) */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#0f3d2e]">
                  Foto Slider Khusus BERANDA ({heroSlides.length} Slide)
                </p>
                <p className="text-[11px] text-slate-600">
                  Upload beberapa foto langsung dari perangkat tanpa menempel link URL.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950">
                <Plus className="h-3.5 w-3.5" />
                {uploadingKey === 'hero_slide' ? 'Mengunggah...' : 'Upload Foto Slide Baru'}
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) =>
                    uploadMediaFile(e.target.files?.[0], 'hero-slides', 'hero_slide', (url) => {
                      const nextSlide: HeroSlide = {
                        titlePrefix: 'Pendidikan Qur’ani &',
                        titleGold: 'Berprestasi',
                        subtitle: pengaturan.tagline,
                        image: url,
                      };
                      setPengaturan({
                        ...pengaturan,
                        hero_slides: [...heroSlides, nextSlide],
                      });
                    })
                  }
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {heroSlides.map((sl, idx) => (
                <div key={idx} className="rounded-xl bg-white border border-slate-200 p-3 space-y-2 text-xs">
                  <div className="relative h-28 rounded-lg overflow-hidden bg-slate-100">
                    <img src={sl.image} alt={`Slide ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setPengaturan({
                          ...pengaturan,
                          hero_slides: heroSlides.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-1.5 right-1.5 rounded-md bg-rose-600 p-1 text-white hover:bg-rose-700"
                      title="Hapus Foto Slide"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={sl.titlePrefix}
                    onChange={(e) => {
                      const copy = [...heroSlides];
                      copy[idx] = { ...copy[idx], titlePrefix: e.target.value };
                      setPengaturan({ ...pengaturan, hero_slides: copy });
                    }}
                    placeholder="Judul Baris 1"
                    className="w-full rounded border border-slate-300 px-2 py-1"
                  />
                  <input
                    type="text"
                    value={sl.titleGold}
                    onChange={(e) => {
                      const copy = [...heroSlides];
                      copy[idx] = { ...copy[idx], titleGold: e.target.value };
                      setPengaturan({ ...pengaturan, hero_slides: copy });
                    }}
                    placeholder="Kata Emas (Highlight)"
                    className="w-full rounded border border-slate-300 px-2 py-1"
                  />
                  <textarea
                    rows={2}
                    value={sl.subtitle}
                    onChange={(e) => {
                      const copy = [...heroSlides];
                      copy[idx] = { ...copy[idx], subtitle: e.target.value };
                      setPengaturan({ ...pengaturan, hero_slides: copy });
                    }}
                    placeholder="Subjudul slide"
                    className="w-full rounded border border-slate-300 px-2 py-1"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Teks Animasi Mengetik (Typing Effect) + Konten Section Landing Page */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <p className="font-bold text-slate-800">Kalimat Animasi Mengetik (Typing Text) Beranda</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTypingText}
                  onChange={(e) => setNewTypingText(e.target.value)}
                  placeholder="Tambah kalimat typing baru..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTypingText.trim()) return;
                    setPengaturan({
                      ...pengaturan,
                      hero_typing_texts: [...typingTexts, newTypingText.trim()],
                    });
                    setNewTypingText('');
                  }}
                  className="rounded-lg bg-[#0f3d2e] px-3 py-1.5 font-bold text-white"
                >
                  + Tambah
                </button>
              </div>
              <div className="space-y-1.5">
                {typingTexts.map((txt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={txt}
                      onChange={(e) => {
                        const copy = [...typingTexts];
                        copy[idx] = e.target.value;
                        setPengaturan({ ...pengaturan, hero_typing_texts: copy });
                      }}
                      className="flex-1 rounded border border-slate-300 px-2.5 py-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPengaturan({
                          ...pengaturan,
                          hero_typing_texts: typingTexts.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-rose-600 hover:text-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
              <p className="font-bold text-slate-800">Ubah Teks & Foto Halaman Landing Page</p>
              <input
                type="text"
                value={pengaturan.tagline}
                onChange={(e) => setPengaturan({ ...pengaturan, tagline: e.target.value })}
                placeholder="Deskripsi Profil / Tagline"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={sections.academics_title || ''}
                  onChange={(e) =>
                    setPengaturan({
                      ...pengaturan,
                      landing_sections: { ...sections, academics_title: e.target.value },
                    })
                  }
                  placeholder="Judul Program Jenjang"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={sections.facilities_title || ''}
                  onChange={(e) =>
                    setPengaturan({
                      ...pengaturan,
                      landing_sections: { ...sections, facilities_title: e.target.value },
                    })
                  }
                  placeholder="Judul Fasilitas"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={sections.cta_title || ''}
                  onChange={(e) =>
                    setPengaturan({
                      ...pengaturan,
                      landing_sections: { ...sections, cta_title: e.target.value },
                    })
                  }
                  placeholder="Judul Banner CTA Bawah"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed border-emerald-600 bg-emerald-50 px-2.5 py-1.5 font-semibold text-[#0f3d2e]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingKey === 'welcome_img' ? 'Mengunggah...' : 'Upload Foto Profil'}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) =>
                      uploadMediaFile(e.target.files?.[0], 'landing', 'welcome_img', (url) =>
                        setPengaturan({
                          ...pengaturan,
                          landing_sections: { ...sections, welcome_image_url: url },
                        })
                      )
                    }
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="url"
                  value={pengaturan.maps_embed_url}
                  onChange={(e) => setPengaturan({ ...pengaturan, maps_embed_url: e.target.value })}
                  placeholder="Google Maps Embed URL"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <input
                  type="url"
                  value={pengaturan.maps_direct_url}
                  onChange={(e) => setPengaturan({ ...pengaturan, maps_direct_url: e.target.value })}
                  placeholder="Google Maps Direct Link"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>
        </form>
      ) : null}

      {/* 2. Manajemen Kelas Khusus SMA, SMP, TK, TPA & Mengaji + Hapus */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postMaster('kelas', newKelas, 'Kelas Baru Ditambahkan');
            if (ok) setNewKelas({ ...newKelas, nama_kelas: '' });
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Master Kelas Khusus SMP, SMA, TK, TPA & Mengaji ({kelas.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <input
              required
              type="text"
              value={newKelas.nama_kelas}
              onChange={(e) => setNewKelas({ ...newKelas, nama_kelas: e.target.value })}
              placeholder="Nama Kelas"
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
            <select
              value={newKelas.jenjang}
              onChange={(e) => setNewKelas({ ...newKelas, jenjang: e.target.value as Jenjang })}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
              <option value="TK">TK</option>
              <option value="TPA">TPA</option>
            </select>
            <select
              value={newKelas.jenis}
              onChange={(e) =>
                setNewKelas({ ...newKelas, jenis: e.target.value as 'FORMAL' | 'MENGAJI' | 'ASRAMA' })
              }
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              <option value="FORMAL">Formal</option>
              <option value="MENGAJI">Mengaji</option>
              <option value="ASRAMA">Asrama</option>
            </select>
            <button type="submit" disabled={saving} className="rounded-lg bg-[#0f3d2e] text-white font-bold">
              + Tambah
            </button>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
            {kelas.map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs"
              >
                <span>
                  <strong className="text-[#0f3d2e]">{k.jenjang}</strong> ({k.jenis}) — {k.nama_kelas}
                </span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => deleteMaster('kelas', k.id, 'Kelas dihapus')}
                  className="text-rose-600 hover:text-rose-800"
                  title="Hapus Kelas"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </form>

        {/* 3. Galeri & Artikel Dokumentasi (UPLOAD LANGSUNG TANPA URL + HAPUS) */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newGaleri.gambar_url) {
              showToast({ title: 'Silakan upload foto kegiatan terlebih dahulu', variant: 'warning' });
              return;
            }
            const ok = await postMaster('galeri', newGaleri, 'Galeri & Artikel Dipublikasikan');
            if (ok) {
              setNewGaleri({
                ...newGaleri,
                judul: '',
                ringkasan: '',
                konten: '',
                gambar_url: '',
              });
            }
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2.5"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Galeri, Artikel & Dokumentasi Kegiatan (Tanpa Link URL • {galeri.length})
          </h3>
          <input
            required
            type="text"
            value={newGaleri.judul}
            onChange={(e) => setNewGaleri({ ...newGaleri, judul: e.target.value })}
            placeholder="Judul Artikel / Dokumentasi"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#0f3d2e] hover:bg-emerald-100">
              <ImagePlus className="h-4 w-4" />
              {uploadingKey === 'galeri'
                ? 'Mengunggah Foto...'
                : newGaleri.gambar_url
                  ? 'Ganti Foto Terunggah ✓'
                  : 'Pilih & Upload Foto Kegiatan'}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) =>
                  uploadMediaFile(e.target.files?.[0], 'galeri', 'galeri', (url) =>
                    setNewGaleri({ ...newGaleri, gambar_url: url })
                  )
                }
              />
            </label>
            {newGaleri.gambar_url ? (
              <img
                src={newGaleri.gambar_url}
                alt="Preview galeri"
                className="h-11 w-16 rounded-lg object-cover border border-slate-200"
              />
            ) : null}
          </div>
          <input
            required
            type="text"
            value={newGaleri.ringkasan}
            onChange={(e) => setNewGaleri({ ...newGaleri, ringkasan: e.target.value })}
            placeholder="Ringkasan singkat..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <textarea
            required
            rows={2}
            value={newGaleri.konten}
            onChange={(e) => setNewGaleri({ ...newGaleri, konten: e.target.value })}
            placeholder="Konten artikel kegiatan..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={saving || uploadingKey === 'galeri'}
            className="w-full rounded-lg bg-[#0f3d2e] py-2 text-xs font-bold text-white"
          >
            + Publikasikan Galeri & Artikel
          </button>

          <div className="space-y-1.5 max-h-40 overflow-y-auto pt-2 border-t border-slate-100">
            {galeri.map((g) => (
              <div key={g.id} className="flex items-center justify-between text-xs py-1">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={g.gambar_url} alt={g.judul} className="h-8 w-10 rounded object-cover shrink-0" />
                  <span className="truncate font-medium text-slate-800">{g.judul}</span>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => deleteMaster('galeri', g.id, 'Artikel/Galeri dihapus')}
                  className="text-rose-600 hover:text-rose-800 shrink-0 ml-2"
                  title="Hapus Galeri"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </form>
      </div>

      {/* 4. Jadwal Mengajar Guru & Agenda Tahunan dengan Upload PDF/Word/Excel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postMaster('jadwal_mengajar', newJadwal, 'Jadwal Mengajar Ditambahkan');
            if (ok) setNewJadwal({ ...newJadwal, mata_pelajaran: '' });
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
        >
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#0f3d2e]" />
            Manajemen Jadwal Mengajar Guru ({jadwalList.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <select
              required
              value={newJadwal.guru_id}
              onChange={(e) => setNewJadwal({ ...newJadwal, guru_id: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              <option value="">-- Pilih Guru --</option>
              {guruStaff.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama_lengkap} ({g.role})
                </option>
              ))}
            </select>
            <select
              required
              value={newJadwal.kelas_id}
              onChange={(e) => {
                const found = kelas.find((k) => k.id === e.target.value);
                setNewJadwal({
                  ...newJadwal,
                  kelas_id: e.target.value,
                  jenjang: found?.jenjang || newJadwal.jenjang,
                });
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              <option value="">-- Pilih Kelas --</option>
              {kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.jenjang} ({k.jenis}) — {k.nama_kelas}
                </option>
              ))}
            </select>
            <select
              value={newJadwal.hari}
              onChange={(e) =>
                setNewJadwal({ ...newJadwal, hari: e.target.value as JadwalMengajar['hari'] })
              }
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'].map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                required
                type="time"
                value={newJadwal.jam_mulai}
                onChange={(e) => setNewJadwal({ ...newJadwal, jam_mulai: e.target.value })}
                className="rounded-lg border border-slate-300 px-2 py-2"
              />
              <input
                required
                type="time"
                value={newJadwal.jam_selesai}
                onChange={(e) => setNewJadwal({ ...newJadwal, jam_selesai: e.target.value })}
                className="rounded-lg border border-slate-300 px-2 py-2"
              />
            </div>
            <input
              required
              type="text"
              value={newJadwal.mata_pelajaran}
              onChange={(e) => setNewJadwal({ ...newJadwal, mata_pelajaran: e.target.value })}
              placeholder="Mata Pelajaran / Kitab"
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
            <input
              required
              type="text"
              value={newJadwal.ruangan}
              onChange={(e) => setNewJadwal({ ...newJadwal, ruangan: e.target.value })}
              placeholder="Ruangan"
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#0f3d2e] py-2 text-xs font-bold text-white"
          >
            + Tambah Jadwal Mengajar
          </button>

          <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-slate-100">
            {jadwalList.map((j) => (
              <div
                key={j.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 truncate">
                    {j.hari} ({j.jam_mulai}–{j.jam_selesai}) • {j.mata_pelajaran}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {j.guru?.nama_lengkap} • {j.jenjang} {j.kelas?.nama_kelas} • {j.ruangan}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMaster('jadwal_mengajar', j.id, 'Jadwal mengajar dihapus')}
                  className="text-rose-600 hover:text-rose-800 ml-2 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </form>

        {/* Agenda Tahunan + Upload Dokumen PDF/Word/Excel */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postMaster('agenda', newAgenda, 'Agenda Tahunan Ditambahkan');
            if (ok) {
              setNewAgenda({
                ...newAgenda,
                judul: '',
                deskripsi: '',
                lampiran_url: '',
                lampiran_nama: '',
                lampiran_mime: '',
              });
            }
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2.5"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Agenda Tahunan + Upload Dokumen PDF / Word / Excel ({agenda.length})
          </h3>
          <input
            required
            type="text"
            value={newAgenda.judul}
            onChange={(e) => setNewAgenda({ ...newAgenda, judul: e.target.value })}
            placeholder="Judul Agenda"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={newAgenda.kategori}
              onChange={(e) =>
                setNewAgenda({
                  ...newAgenda,
                  kategori: e.target.value as 'PESANTREN' | 'KELAS' | 'EKSTRAKURIKULER' | 'LIBUR',
                })
              }
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            >
              <option value="PESANTREN">PESANTREN</option>
              <option value="KELAS">KELAS</option>
              <option value="EKSTRAKURIKULER">EKSTRAKURIKULER</option>
              <option value="LIBUR">LIBUR</option>
            </select>
            <input
              required
              type="datetime-local"
              value={newAgenda.tanggal_mulai}
              onChange={(e) => setNewAgenda({ ...newAgenda, tanggal_mulai: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <textarea
            required
            rows={2}
            value={newAgenda.deskripsi}
            onChange={(e) => setNewAgenda({ ...newAgenda, deskripsi: e.target.value })}
            placeholder="Deskripsi agenda..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:border-emerald-600">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Upload className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              {uploadingKey === 'agenda_doc'
                ? 'Mengunggah lampiran...'
                : newAgenda.lampiran_nama
                  ? `Lampiran siap: ${newAgenda.lampiran_nama}`
                  : 'Upload Lampiran (PDF, Word, Excel, PPT, Gambar)'}
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => uploadAgendaAttachment(e.target.files?.[0])}
            />
          </label>
          <button
            type="submit"
            disabled={saving || uploadingKey === 'agenda_doc'}
            className="w-full rounded-lg bg-[#0f3d2e] py-2 text-xs font-bold text-white"
          >
            + Tambah Agenda & Lampiran
          </button>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pt-2 border-t border-slate-100">
            {agenda.map((a) => (
              <div key={a.id} className="flex items-center justify-between text-xs border-b border-slate-100 py-1 gap-2">
                <div className="min-w-0">
                  <span className="truncate block font-medium">
                    {a.judul} ({formatTanggalJamIndo(a.tanggal_mulai)})
                  </span>
                  {a.lampiran_url ? (
                    <a
                      href={a.lampiran_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Lampiran: {a.lampiran_nama || 'Unduh File'}
                    </a>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMaster('agenda', a.id, 'Agenda dihapus')}
                  className="text-rose-500 hover:text-rose-700 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </form>
      </div>

      {/* 5. Periode Libur QRIS & Manajemen Hak Akses Pengguna */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await postMaster('periode_libur', newLibur, 'Periode Libur QRIS Diaktifkan');
            if (ok) setNewLibur({ nama_libur: '', tanggal_mulai: '', batas_kembali: '' });
          }}
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
        >
          <h3 className="font-bold text-slate-900 text-sm">Set Periode Libur QRIS Kedatangan</h3>
          <input
            required
            type="text"
            value={newLibur.nama_libur}
            onChange={(e) => setNewLibur({ ...newLibur, nama_libur: e.target.value })}
            placeholder="Nama Masa Libur (cth: Libur Ramadhan 2027)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            <input
              required
              type="datetime-local"
              value={newLibur.tanggal_mulai}
              onChange={(e) => setNewLibur({ ...newLibur, tanggal_mulai: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
            <input
              required
              type="datetime-local"
              value={newLibur.batas_kembali}
              onChange={(e) => setNewLibur({ ...newLibur, batas_kembali: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2 text-xs font-bold text-slate-950"
          >
            Aktifkan Periode Libur Baru
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#0f3d2e]" />
            Manajemen Hak Akses Pengguna (RBAC — Khusus ADMIN)
          </h3>
          <div className="overflow-x-auto max-h-56 overflow-y-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Nama & Email</th>
                  <th className="py-2 px-3">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pengguna.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 px-3">
                      <p className="font-bold text-slate-900 text-xs">{u.nama_lengkap}</p>
                      <p className="text-[11px] text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={u.role}
                        disabled={saving}
                        onChange={(e) =>
                          postMaster(
                            'user_role',
                            { user_id: u.id, role: e.target.value },
                            `Role ${u.email} diubah`
                          )
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="GURU">GURU</option>
                        <option value="WALI">WALI</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Unused icon import safeguard */}
      <span className="hidden">
        <Settings className="h-0 w-0" />
      </span>
    </div>
  );
}

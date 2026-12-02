'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarClock,
  CalendarPlus,
  CheckSquare,
  ClipboardCheck,
  Download,
  FileText,
  Moon,
  Plus,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { PortalShell, type NavTabItem } from '@/components/ui/PortalShell';
import { DataPagination } from '@/components/ui/DataPagination';
import { useToast } from '@/components/ui/ToastProvider';
import { ERaporA4Modal } from '@/components/shared/ERaporA4Modal';
import { cacheGet, cacheInvalidate, cacheSet } from '@/lib/cache/memory-cache';
import { formatTanggalIndo, formatTanggalJamIndo, hitungPredikat, todayIsoJakarta } from '@/lib/utils';
import type {
  AbsenStatus,
  ERapor,
  JadwalMengajar,
  Jenjang,
  Kelas,
  PengaturanPesantren,
  Profile,
  Santri,
  TidurStatus,
} from '@/types/database';

interface GuruPayload {
  currentUserId?: string;
  santri: {
    data: Santri[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  allSantriDirectory: Santri[];
  kelas: Kelas[];
  jadwalMengajar: JadwalMengajar[];
  presensiSekolah: Array<{ id: string; santri_id: string; status: AbsenStatus; mata_pelajaran: string; santri?: { nama_lengkap: string; nis: string; jenjang: Jenjang } }>;
  presensiMengaji: Array<{ id: string; santri_id: string; kategori: string; materi_jilid_kitab: string; status: AbsenStatus; santri?: { nama_lengkap: string; nis: string } }>;
  presensiIbadah: Array<{ id: string; santri_id: string; subuh: boolean; dzuhur: boolean; ashar: boolean; maghrib: boolean; isya: boolean; tahajud: boolean; dhuha: boolean }>;
  presensiTidur: Array<{ id: string; santri_id: string; kamar: string; status: TidurStatus }>;
  kasus: Array<{ id: string; kode_kasus: string; tanggal: string; kategori: string; kronologi: string; poin: number; sanksi: string; status_pembinaan: string; santri?: { nama_lengkap: string; nis: string; jenjang: Jenjang } }>;
  eRapor: ERapor[];
  agenda: Array<{ id: string; judul: string; deskripsi: string; kategori: string; jenjang_target: string; tanggal_mulai: string; lokasi: string; lampiran_url?: string | null; lampiran_nama?: string | null }>;
  pengaturan: PengaturanPesantren | null;
}

export function GuruPortalClient({ user }: { user: Profile }) {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('jadwal');
  const [tanggal, setTanggal] = useState(todayIsoJakarta());
  const [jenjangFilter, setJenjangFilter] = useState<string>('');
  const [kelasFilter, setKelasFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<GuruPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Jadwal & Direktori Siswa state
  const [showAllJadwal, setShowAllJadwal] = useState(false);
  const [dirKelasFilter, setDirKelasFilter] = useState('');

  // Module 1: Sekolah state
  const [mapelSekolah, setMapelSekolah] = useState('Harian');
  const [sekolahMap, setSekolahMap] = useState<Record<string, AbsenStatus>>({});

  // Module 2: Mengaji state & Pengaturan Kelas Mengaji oleh Guru
  const [mengajiKategori, setMengajiKategori] = useState<'KELAS_JILID_KITAB' | 'UMUM'>('KELAS_JILID_KITAB');
  const [mengajiMateri, setMengajiMateri] = useState('Tahfidz & Kajian Kitab');
  const [mengajiMap, setMengajiMap] = useState<Record<string, AbsenStatus>>({});
  const [newKelasMengaji, setNewKelasMengaji] = useState({
    nama_kelas: '',
    jenjang: 'SMP' as Jenjang,
    kapasitas: 25,
  });

  // Module 6: Agenda Lampiran Upload
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Module 3: Ibadah state
  const [ibadahMap, setIbadahMap] = useState<
    Record<string, { subuh: boolean; dzuhur: boolean; ashar: boolean; maghrib: boolean; isya: boolean; tahajud: boolean; dhuha: boolean }>
  >({});

  // Module 4: Tidur Asrama state
  const [tidurMap, setTidurMap] = useState<Record<string, TidurStatus>>({});

  // Module 5: Kasus state
  const [kasusForm, setKasusForm] = useState({
    santri_id: '',
    tanggal: todayIsoJakarta(),
    kategori: 'Kedisiplinan Waktu',
    kronologi: '',
    poin: 5,
    sanksi: '',
    tindak_lanjut: '',
  });

  // Module 6: Agenda state
  const [agendaForm, setAgendaForm] = useState({
    judul: '',
    deskripsi: '',
    kategori: 'KELAS' as 'KELAS' | 'EKSTRAKURIKULER',
    jenjang_target: 'SEMUA',
    tanggal_mulai: '',
    lokasi: 'Gedung Belajar SIMA\'HAD',
    lampiran_url: '',
    lampiran_nama: '',
    lampiran_mime: '',
  });

  // Module 7: E-Rapor state
  const [raporForm, setRaporForm] = useState({
    santri_id: '',
    tahun_ajaran: '2026/2027',
    semester: 'Ganjil' as 'Ganjil' | 'Genap',
    jenjang: 'SMP' as Jenjang,
    nilai_mengaji: 88,
    capaian_hafalan: 'Juz 30 & Surat Pilihan',
    nilai_sikap: 'Sangat Baik',
    catatan_wali_kelas: 'Terus tingkatkan kedisiplinan ibadah dan murajaah.',
    status_publikasi: 'DITERBITKAN' as 'DRAFT' | 'DITERBITKAN',
  });
  const [mapelRows, setMapelRows] = useState([
    { mapel: 'Pendidikan Agama Islam & Fiqih', kkm: 75, nilai: 90 },
    { mapel: 'Bahasa Arab', kkm: 75, nilai: 86 },
    { mapel: 'Matematika', kkm: 75, nilai: 84 },
    { mapel: 'Bahasa Indonesia', kkm: 75, nilai: 88 },
  ]);
  const [previewRapor, setPreviewRapor] = useState<ERapor | null>(null);

  const loadData = useCallback(
    async (force = false) => {
      const key = `guru:${tanggal}:${jenjangFilter}:${search}:${page}`;
      if (!force) {
        const cached = cacheGet<GuruPayload>(key);
        if (cached) {
          setData(cached);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const qs = new URLSearchParams({
          tanggal,
          page: String(page),
          limit: '20',
        });
        if (jenjangFilter) qs.set('jenjang', jenjangFilter);
        if (search.trim()) qs.set('search', search.trim());

        const res = await fetch(`/api/guru/akademik?${qs.toString()}`);
        const json = (await res.json()) as GuruPayload;
        if (!res.ok) throw new Error((json as unknown as { error?: string }).error || 'Gagal memuat data');
        cacheSet(key, json);
        setData(json);

        // Pre-populate attendance maps from server state
        const sList = json.santri.data || [];
        const nextSek: Record<string, AbsenStatus> = {};
        const nextMng: Record<string, AbsenStatus> = {};
        const nextIbd: Record<string, { subuh: boolean; dzuhur: boolean; ashar: boolean; maghrib: boolean; isya: boolean; tahajud: boolean; dhuha: boolean }> = {};
        const nextTdr: Record<string, TidurStatus> = {};

        for (const s of sList) {
          const exSek = json.presensiSekolah.find((p) => p.santri_id === s.id);
          nextSek[s.id] = exSek?.status || 'HADIR';
          const exMng = json.presensiMengaji.find((p) => p.santri_id === s.id);
          nextMng[s.id] = exMng?.status || 'HADIR';
          const exIbd = json.presensiIbadah.find((p) => p.santri_id === s.id);
          nextIbd[s.id] = exIbd
            ? {
                subuh: exIbd.subuh,
                dzuhur: exIbd.dzuhur,
                ashar: exIbd.ashar,
                maghrib: exIbd.maghrib,
                isya: exIbd.isya,
                tahajud: exIbd.tahajud,
                dhuha: exIbd.dhuha,
              }
            : { subuh: true, dzuhur: true, ashar: true, maghrib: true, isya: true, tahajud: false, dhuha: true };
          const exTdr = json.presensiTidur.find((p) => p.santri_id === s.id);
          nextTdr[s.id] = exTdr?.status || 'ADA_DI_KAMAR';
        }
        setSekolahMap(nextSek);
        setMengajiMap(nextMng);
        setIbadahMap(nextIbd);
        setTidurMap(nextTdr);
        if (sList.length > 0 && !kasusForm.santri_id) {
          setKasusForm((f) => ({ ...f, santri_id: sList[0].id }));
        }
        if (sList.length > 0 && !raporForm.santri_id) {
          setRaporForm((f) => ({ ...f, santri_id: sList[0].id, jenjang: sList[0].jenjang }));
        }
      } catch (err) {
        showToast({
          title: 'Gagal memuat modul guru',
          description: err instanceof Error ? err.message : 'Coba refresh data.',
          variant: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [jenjangFilter, kasusForm.santri_id, page, raporForm.santri_id, search, showToast, tanggal]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveModul(modul: string, payload: unknown, successTitle: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/guru/akademik', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modul, data: payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan data');
      showToast({ title: successTitle, description: json.message, variant: 'success' });
      cacheInvalidate('guru:');
      await loadData(true);
    } catch (err) {
      showToast({
        title: 'Gagal menyimpan',
        description: err instanceof Error ? err.message : 'Periksa isian formulir.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function uploadAgendaAttachment(file: File | undefined) {
    if (!file) return;
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/upload/dokumen', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengunggah file');
      setAgendaForm((prev) => ({
        ...prev,
        lampiran_url: json.url,
        lampiran_nama: json.fileName,
        lampiran_mime: json.mime,
      }));
      showToast({
        title: 'Lampiran agenda siap',
        description: `${json.fileName} berhasil diunggah.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'Gagal mengunggah file',
        description: err instanceof Error ? err.message : 'Gunakan PDF, Word, Excel, PPT, atau Gambar.',
        variant: 'error',
      });
    } finally {
      setUploadingDoc(false);
    }
  }

  const allSantri = data?.santri.data || [];
  const santriList = kelasFilter
    ? allSantri.filter((s) => s.kelas_formal_id === kelasFilter)
    : allSantri;
  const mukimList = santriList.filter((s) => s.status_mukim === 'MUKIM');
  const kelasMengajiList = (data?.kelas || []).filter((k) => k.jenis === 'MENGAJI');
  const kelasFormalList = (data?.kelas || []).filter((k) => k.jenis === 'FORMAL');
  const jadwalVisible = (data?.jadwalMengajar || []).filter((j) =>
    showAllJadwal ? true : j.guru_id === (data?.currentUserId || user.id)
  );
  const directorySantri = (data?.allSantriDirectory || []).filter((s) => {
    if (jenjangFilter && s.jenjang !== jenjangFilter) return false;
    if (dirKelasFilter && s.kelas_formal_id !== dirKelasFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        s.nama_lengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.kelas_mengaji.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tabs: NavTabItem[] = [
    { id: 'jadwal', label: 'Jadwal & Siswa', icon: <CalendarClock className="h-4 w-4" /> },
    { id: 'sekolah', label: 'Presensi Sekolah', icon: <ClipboardCheck className="h-4 w-4" /> },
    { id: 'mengaji', label: 'Kelas & Mengaji', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'ibadah', label: 'Mutabaah Ibadah', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'tidur', label: 'Absen Tidur', icon: <Moon className="h-4 w-4" /> },
    { id: 'kasus', label: 'Kasus Santri', icon: <AlertTriangle className="h-4 w-4" /> },
    { id: 'agenda', label: 'Agenda & File', icon: <CalendarPlus className="h-4 w-4" /> },
    { id: 'rapor', label: 'E-Rapor & PDF', icon: <Award className="h-4 w-4" /> },
  ];

  return (
    <PortalShell
      title="SIMA'HAD Guru"
      subtitle="Panel Ustadz, Wali Kelas & Musyrif Kamar"
      roleLabel={user.role}
      userName={user.nama_lengkap}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onRefresh={() => loadData(true)}
      isRefreshing={loading}
      showQrisLink
    >
      {/* Global Filter Bar for Guru */}
      <div className="mb-5 grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama santri atau NIS..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
          />
        </div>
        <select
          value={jenjangFilter}
          onChange={(e) => {
            setJenjangFilter(e.target.value);
            setKelasFilter('');
            setDirKelasFilter('');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
        >
          <option value="">Semua Jenjang (TK–SMA)</option>
          <option value="SMA">SMA</option>
          <option value="SMP">SMP</option>
          <option value="TK">TK</option>
          <option value="TPA">TPA</option>
        </select>
        <input
          type="date"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
        />
      </div>

      {/* TAB 0: JADWAL MENGAJAR GURU & DATA SISWA TERSTRUKTUR */}
      {activeTab === 'jadwal' ? (
        <div className="space-y-5">
          {/* Jadwal Mengajar Guru */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <CalendarClock className="h-5 w-5 text-[#0f3d2e]" />
                  Jadwal Mengajar Guru Terstruktur
                </h2>
                <p className="text-xs text-slate-500">
                  Jadwal mengajar mingguan lengkap dengan kelas, mata pelajaran, dan ruangan.
                </p>
              </div>
              <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setShowAllJadwal(false)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    !showAllJadwal ? 'bg-[#0f3d2e] text-white' : 'text-slate-600'
                  }`}
                >
                  Jadwal Saya
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllJadwal(true)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    showAllJadwal ? 'bg-[#0f3d2e] text-white' : 'text-slate-600'
                  }`}
                >
                  Semua Guru
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {jadwalVisible.map((j) => (
                <div
                  key={j.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-1.5 hover:border-emerald-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#0f3d2e] px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                      {j.hari} • {j.jam_mulai}–{j.jam_selesai}
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                      {j.jenjang}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm">{j.mata_pelajaran}</h3>
                  <p className="text-xs text-slate-700 font-medium">
                    Kelas: {j.kelas?.nama_kelas || '-'} ({j.kelas?.jenis || 'FORMAL'})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Pengajar: {j.guru?.nama_lengkap || user.nama_lengkap} • Ruang: {j.ruangan}
                  </p>
                </div>
              ))}
              {jadwalVisible.length === 0 ? (
                <div className="md:col-span-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                  Belum ada jadwal mengajar untuk filter ini. Admin dapat menambahkannya di Pengaturan Master → Jadwal Mengajar.
                </div>
              ) : null}
            </div>
          </div>

          {/* Direktori Nama Siswa Terstruktur */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="h-5 w-5 text-[#0f3d2e]" />
                  Data Nama Siswa Terstruktur ({directorySantri.length} Santri Aktif)
                </h2>
                <p className="text-xs text-slate-500">
                  Filter cepat per jenjang (SMP, SMA, TK, TPA) dan per kelas untuk mempermudah pengajaran.
                </p>
              </div>
              <select
                value={dirKelasFilter}
                onChange={(e) => setDirKelasFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              >
                <option value="">Semua Kelas Formal</option>
                {kelasFormalList
                  .filter((k) => !jenjangFilter || k.jenjang === jenjangFilter)
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.jenjang} — {k.nama_kelas}
                    </option>
                  ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">No & NIS</th>
                    <th className="py-2 px-3">Nama Lengkap Siswa</th>
                    <th className="py-2 px-3">L/P</th>
                    <th className="py-2 px-3">Jenjang & Kelas</th>
                    <th className="py-2 px-3">Kelas Mengaji</th>
                    <th className="py-2 px-3">Asrama / Wali</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {directorySantri.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 text-xs">
                        <span className="font-bold text-slate-500 mr-1.5">{idx + 1}.</span>
                        <span className="font-mono text-slate-700">{s.nis}</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{s.nama_lengkap}</td>
                      <td className="py-2.5 px-3 text-xs">{s.jenis_kelamin}</td>
                      <td className="py-2.5 px-3 text-xs">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#0f3d2e]">
                          {s.jenjang}
                        </span>{' '}
                        <span className="font-medium text-slate-700">
                          {s.kelas?.nama_kelas || 'Belum diatur'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700">{s.kelas_mengaji}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">
                        {s.status_mukim === 'MUKIM' ? s.kamar_asrama || 'Mukim' : 'Non-Mukim'} •{' '}
                        {s.nama_wali}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 1: PRESENSI SEKOLAH */}
      {activeTab === 'sekolah' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Presensi Pendidikan Formal (TK, TPA, SMP, SMA)
              </h2>
              <p className="text-xs text-slate-500">Pilih status kehadiran santri pada tanggal {tanggal}.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={kelasFilter}
                onChange={(e) => setKelasFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="">Semua Kelas Formal</option>
                {kelasFormalList
                  .filter((k) => !jenjangFilter || k.jenjang === jenjangFilter)
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.jenjang} — {k.nama_kelas}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                value={mapelSekolah}
                onChange={(e) => setMapelSekolah(e.target.value)}
                placeholder="Mata Pelajaran / Harian"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0f3d2e] focus:outline-none"
              />
              <button
                type="button"
                disabled={saving || santriList.length === 0}
                onClick={() =>
                  saveModul(
                    'PRESENSI_SEKOLAH',
                    {
                      tanggal,
                      jenjang: (jenjangFilter || santriList[0]?.jenjang || 'SMP') as Jenjang,
                      mata_pelajaran: mapelSekolah || 'Harian',
                      records: santriList.map((s) => ({
                        santri_id: s.id,
                        status: sekolahMap[s.id] || 'HADIR',
                      })),
                    },
                    'Presensi Sekolah Tersimpan'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white"
              >
                <Save className="h-3.5 w-3.5 text-amber-400" />
                {saving ? 'Menyimpan...' : 'Simpan Presensi'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Santri</th>
                  <th className="py-2 px-3">Jenjang / Kelas</th>
                  <th className="py-2 px-3">Status Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {santriList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{s.nama_lengkap}</p>
                      <p className="text-[11px] font-mono text-slate-500">{s.nis}</p>
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#0f3d2e]">
                        {s.jenjang}
                      </span>{' '}
                      {s.kelas?.nama_kelas || ''}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(['HADIR', 'SAKIT', 'IZIN', 'ALPA'] as AbsenStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setSekolahMap((m) => ({ ...m, [s.id]: st }))}
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                              sekolahMap[s.id] === st
                                ? st === 'HADIR'
                                  ? 'bg-emerald-600 text-white'
                                  : st === 'ALPA'
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-amber-500 text-slate-950'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data?.santri ? (
            <DataPagination
              page={data.santri.page}
              totalPages={data.santri.totalPages}
              total={data.santri.total}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      ) : null}

      {/* TAB 2: PENGATURAN KELAS MENGAJI & ABSENSI MENGAJI */}
      {activeTab === 'mengaji' ? (
        <div className="space-y-5">
          {/* Pengaturan Kelas Mengaji oleh Guru / Admin */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Atur Kelas Mengaji (Dapat Dikelola oleh Guru & Admin)
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveModul('KELAS_MENGAJI_CREATE', newKelasMengaji, 'Kelas Mengaji Ditambahkan');
                setNewKelasMengaji({ ...newKelasMengaji, nama_kelas: '' });
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
            >
              <input
                required
                type="text"
                value={newKelasMengaji.nama_kelas}
                onChange={(e) => setNewKelasMengaji({ ...newKelasMengaji, nama_kelas: e.target.value })}
                placeholder="Nama Kelas Mengaji (cth: Halaqah Juz 30)"
                className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2"
              />
              <select
                value={newKelasMengaji.jenjang}
                onChange={(e) =>
                  setNewKelasMengaji({ ...newKelasMengaji, jenjang: e.target.value as Jenjang })
                }
                className="rounded-lg border border-slate-300 px-3 py-2"
              >
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
                <option value="TPA">TPA</option>
                <option value="TK">TK</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] text-white font-bold py-2"
              >
                + Tambah Kelas Mengaji
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-1">
              {kelasMengajiList.map((km) => (
                <span
                  key={km.id}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-[#0f3d2e]"
                >
                  {km.jenjang} — {km.nama_kelas}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      saveModul('KELAS_MENGAJI_DELETE', { id: km.id }, 'Kelas Mengaji Dihapus')
                    }
                    className="text-rose-600 hover:text-rose-800"
                    title="Hapus Kelas Mengaji"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">Absensi & Penempatan Mengaji Santri</h2>
                <p className="text-xs text-slate-500">Pilih absensi per Kelas/Jilid/Kitab atau Mengaji Umum, serta atur kelas mengaji santri.</p>
              </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={mengajiKategori}
                onChange={(e) => setMengajiKategori(e.target.value as 'KELAS_JILID_KITAB' | 'UMUM')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              >
                <option value="KELAS_JILID_KITAB">Kelas / Jilid / Kitab</option>
                <option value="UMUM">Mengaji Umum (Seluruh Santri)</option>
              </select>
              <input
                type="text"
                value={mengajiMateri}
                onChange={(e) => setMengajiMateri(e.target.value)}
                placeholder="Materi / Jilid / Kitab"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={saving || santriList.length === 0}
                onClick={() =>
                  saveModul(
                    'PRESENSI_MENGAJI',
                    {
                      tanggal,
                      kategori: mengajiKategori,
                      materi_jilid_kitab: mengajiMateri || 'Tahfidz',
                      records: santriList.map((s) => ({
                        santri_id: s.id,
                        status: mengajiMap[s.id] || 'HADIR',
                      })),
                    },
                    'Absensi Mengaji Tersimpan'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white"
              >
                <Save className="h-3.5 w-3.5 text-amber-400" />
                {saving ? 'Menyimpan...' : 'Simpan Mengaji'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Santri</th>
                  <th className="py-2 px-3">Kelas Mengaji</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {santriList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.nama_lengkap}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      <select
                        value={s.kelas_mengaji_id || ''}
                        onChange={(e) => {
                          const found = kelasMengajiList.find((k) => k.id === e.target.value);
                          if (!found) return;
                          saveModul(
                            'ASSIGN_SANTRI_MENGAJI',
                            {
                              santri_id: s.id,
                              kelas_mengaji_id: found.id,
                              kelas_mengaji: found.nama_kelas,
                            },
                            `Kelas mengaji ${s.nama_lengkap} diatur`
                          );
                        }}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      >
                        <option value="">{s.kelas_mengaji}</option>
                        {kelasMengajiList.map((km) => (
                          <option key={km.id} value={km.id}>
                            {km.jenjang} — {km.nama_kelas}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(['HADIR', 'SAKIT', 'IZIN', 'ALPA'] as AbsenStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setMengajiMap((m) => ({ ...m, [s.id]: st }))}
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                              mengajiMap[s.id] === st
                                ? 'bg-[#0f3d2e] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: MUTABAAH IBADAH 5 WAKTU + SUNNAH */}
      {activeTab === 'ibadah' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Mutaba&apos;ah Yaumiyah (Shalat 5 Waktu + Tahajud & Dhuha)
              </h2>
              <p className="text-xs text-slate-500">Ceklis ibadah harian per santri tanggal {tanggal}.</p>
            </div>
            <button
              type="button"
              disabled={saving || santriList.length === 0}
              onClick={() =>
                saveModul(
                  'PRESENSI_IBADAH',
                  {
                    tanggal,
                    records: santriList.map((s) => ({
                      santri_id: s.id,
                      ...(ibadahMap[s.id] || {
                        subuh: true,
                        dzuhur: true,
                        ashar: true,
                        maghrib: true,
                        isya: true,
                        tahajud: false,
                        dhuha: true,
                      }),
                    })),
                  },
                  'Mutabaah Ibadah Tersimpan'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white"
            >
              <Save className="h-3.5 w-3.5 text-amber-400" />
              {saving ? 'Menyimpan...' : 'Simpan Mutabaah'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Santri</th>
                  {(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya', 'tahajud', 'dhuha'] as const).map((w) => (
                    <th key={w} className="py-2 px-2 text-center capitalize">
                      {w}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {santriList.map((s) => {
                  const row = ibadahMap[s.id] || {
                    subuh: true,
                    dzuhur: true,
                    ashar: true,
                    maghrib: true,
                    isya: true,
                    tahajud: false,
                    dhuha: true,
                  };
                  return (
                    <tr key={s.id}>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{s.nama_lengkap}</td>
                      {(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya', 'tahajud', 'dhuha'] as const).map(
                        (w) => (
                          <td key={w} className="py-2 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={row[w]}
                              onChange={(e) =>
                                setIbadahMap((m) => ({
                                  ...m,
                                  [s.id]: { ...row, [w]: e.target.checked },
                                }))
                              }
                              className="h-4 w-4 accent-[#0f3d2e] rounded cursor-pointer"
                            />
                          </td>
                        )
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 4: ABSENSI TIDUR SANTRI MUKIM */}
      {activeTab === 'tidur' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Absensi Tidur Malam Santri Mukim (Kontrol Asrama)
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan otomatis santri berstatus <strong>MUKIM</strong>.
              </p>
            </div>
            <button
              type="button"
              disabled={saving || mukimList.length === 0}
              onClick={() =>
                saveModul(
                  'PRESENSI_TIDUR',
                  {
                    tanggal,
                    records: mukimList.map((s) => ({
                      santri_id: s.id,
                      kamar: s.kamar_asrama || 'Asrama Umum',
                      status: tidurMap[s.id] || 'ADA_DI_KAMAR',
                    })),
                  },
                  'Absensi Tidur Asrama Tersimpan'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white"
            >
              <Save className="h-3.5 w-3.5 text-amber-400" />
              {saving ? 'Menyimpan...' : 'Simpan Absen Tidur'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Santri Mukim</th>
                  <th className="py-2 px-3">Kamar</th>
                  <th className="py-2 px-3">Status Malam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mukimList.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{s.nama_lengkap}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">{s.kamar_asrama || '-'}</td>
                    <td className="py-2.5 px-3">
                      <select
                        value={tidurMap[s.id] || 'ADA_DI_KAMAR'}
                        onChange={(e) =>
                          setTidurMap((m) => ({ ...m, [s.id]: e.target.value as TidurStatus }))
                        }
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="ADA_DI_KAMAR">Ada di Kamar</option>
                        <option value="SAKIT_UKS">Sakit / UKS</option>
                        <option value="IZIN_PULANG">Izin Pulang</option>
                        <option value="TANPA_KETERANGAN">Tanpa Keterangan</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* TAB 5: KASUS & KEDISIPLINAN */}
      {activeTab === 'kasus' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveModul('KASUS_SANTRI', kasusForm, 'Kasus Santri Dicatat');
            }}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Catat Kasus & Pembinaan Santri
            </h3>
            <select
              required
              value={kasusForm.santri_id}
              onChange={(e) => setKasusForm({ ...kasusForm, santri_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Santri --</option>
              {santriList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama_lengkap} ({s.jenjang})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={kasusForm.tanggal}
                onChange={(e) => setKasusForm({ ...kasusForm, tanggal: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={kasusForm.poin}
                onChange={(e) => setKasusForm({ ...kasusForm, poin: Number(e.target.value) })}
                placeholder="Poin"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              type="text"
              value={kasusForm.kategori}
              onChange={(e) => setKasusForm({ ...kasusForm, kategori: e.target.value })}
              placeholder="Kategori Kasus"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={2}
              value={kasusForm.kronologi}
              onChange={(e) => setKasusForm({ ...kasusForm, kronologi: e.target.value })}
              placeholder="Kronologi kejadian..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="text"
              value={kasusForm.sanksi}
              onChange={(e) => setKasusForm({ ...kasusForm, sanksi: e.target.value })}
              placeholder="Sanksi / Pembinaan Edukatif"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={kasusForm.tindak_lanjut}
              onChange={(e) => setKasusForm({ ...kasusForm, tindak_lanjut: e.target.value })}
              placeholder="Tindak lanjut musyrif"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-2.5 text-xs font-bold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan Catatan Kasus'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Riwayat Pembinaan Terbaru</h3>
            <div className="space-y-2.5 max-h-[500px] overflow-y-auto">
              {(data?.kasus || []).map((k) => (
                <div key={k.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {k.santri?.nama_lengkap} ({k.kode_kasus})
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
                      Poin {k.poin}
                    </span>
                  </div>
                  <p className="font-semibold text-emerald-800">{k.kategori}</p>
                  <p className="text-slate-600">{k.kronologi}</p>
                  <p className="text-slate-500">
                    Sanksi: {k.sanksi} • {formatTanggalIndo(k.tanggal)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 6: UPDATE AGENDA KELAS / EKSTRAKURIKULER */}
      {activeTab === 'agenda' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveModul('AGENDA_GURU', agendaForm, 'Agenda Kelas Ditambahkan');
            }}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Tambah Agenda Kelas / Ekstrakurikuler
            </h3>
            <input
              required
              type="text"
              value={agendaForm.judul}
              onChange={(e) => setAgendaForm({ ...agendaForm, judul: e.target.value })}
              placeholder="Judul Kegiatan"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={agendaForm.kategori}
                onChange={(e) =>
                  setAgendaForm({ ...agendaForm, kategori: e.target.value as 'KELAS' | 'EKSTRAKURIKULER' })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="KELAS">Kegiatan Kelas</option>
                <option value="EKSTRAKURIKULER">Ekstrakurikuler</option>
              </select>
              <input
                type="text"
                value={agendaForm.jenjang_target}
                onChange={(e) => setAgendaForm({ ...agendaForm, jenjang_target: e.target.value })}
                placeholder="Target (SMP / SMA / SEMUA)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <input
              required
              type="datetime-local"
              value={agendaForm.tanggal_mulai}
              onChange={(e) => setAgendaForm({ ...agendaForm, tanggal_mulai: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="text"
              value={agendaForm.lokasi}
              onChange={(e) => setAgendaForm({ ...agendaForm, lokasi: e.target.value })}
              placeholder="Lokasi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={agendaForm.deskripsi}
              onChange={(e) => setAgendaForm({ ...agendaForm, deskripsi: e.target.value })}
              placeholder="Deskripsi agenda..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 hover:border-emerald-600">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Upload className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                {uploadingDoc
                  ? 'Mengunggah lampiran...'
                  : agendaForm.lampiran_nama
                    ? `Lampiran siap: ${agendaForm.lampiran_nama}`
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
              disabled={saving || uploadingDoc}
              className="w-full rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-2.5 text-xs font-bold text-white"
            >
              Simpan ke Kalender Tahunan
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Kalender Agenda Aktif</h3>
            <div className="space-y-2.5 max-h-[450px] overflow-y-auto">
              {(data?.agenda || []).map((ag) => (
                <div key={ag.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#0f3d2e]">
                      {ag.kategori}
                    </span>
                    <span className="text-amber-700 font-semibold">{ag.jenjang_target}</span>
                  </div>
                  <p className="font-bold text-slate-900 text-sm">{ag.judul}</p>
                  <p className="text-slate-600">{ag.deskripsi}</p>
                  <p className="text-slate-400">
                    {formatTanggalJamIndo(ag.tanggal_mulai)} • {ag.lokasi}
                  </p>
                  {ag.lampiran_url ? (
                    <a
                      href={ag.lampiran_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f3d2e] hover:underline"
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

      {/* TAB 7: E-RAPOR & CETAK PDF A4 */}
      {activeTab === 'rapor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveModul(
                'E_RAPOR',
                { ...raporForm, nilai_mapel: mapelRows },
                'E-Rapor Berhasil Disimpan'
              );
            }}
            className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
          >
            <h3 className="font-bold text-slate-900 text-base">
              Input Nilai E-Rapor (Skala 0–100 & Predikat A/B/C/D)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                required
                value={raporForm.santri_id}
                onChange={(e) => {
                  const found = santriList.find((s) => s.id === e.target.value);
                  setRaporForm({
                    ...raporForm,
                    santri_id: e.target.value,
                    jenjang: found?.jenjang || raporForm.jenjang,
                  });
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Santri --</option>
                {santriList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_lengkap} ({s.jenjang})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={raporForm.tahun_ajaran}
                  onChange={(e) => setRaporForm({ ...raporForm, tahun_ajaran: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={raporForm.semester}
                  onChange={(e) =>
                    setRaporForm({ ...raporForm, semester: e.target.value as 'Ganjil' | 'Genap' })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Nilai Mata Pelajaran</span>
                <button
                  type="button"
                  onClick={() =>
                    setMapelRows((rows) => [...rows, { mapel: 'Mata Pelajaran Baru', kkm: 75, nilai: 85 }])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-[#0f3d2e] hover:bg-emerald-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Mapel
                </button>
              </div>
              {mapelRows.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={m.mapel}
                    onChange={(e) => {
                      const copy = [...mapelRows];
                      copy[idx].mapel = e.target.value;
                      setMapelRows(copy);
                    }}
                    className="col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={m.kkm}
                    onChange={(e) => {
                      const copy = [...mapelRows];
                      copy[idx].kkm = Number(e.target.value);
                      setMapelRows(copy);
                    }}
                    title="KKM"
                    className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-center"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={m.nilai}
                    onChange={(e) => {
                      const copy = [...mapelRows];
                      copy[idx].nilai = Number(e.target.value);
                      setMapelRows(copy);
                    }}
                    title="Nilai"
                    className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-center font-bold"
                  />
                  <span className="col-span-1 text-center text-xs font-bold text-[#0f3d2e]">
                    {hitungPredikat(m.nilai)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMapelRows((r) => r.filter((_, i) => i !== idx))}
                    className="col-span-1 text-rose-500 hover:text-rose-700 flex justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nilai Mengaji (0-100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={raporForm.nilai_mengaji}
                  onChange={(e) => setRaporForm({ ...raporForm, nilai_mengaji: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sikap & Akhlak</label>
                <input
                  type="text"
                  value={raporForm.nilai_sikap}
                  onChange={(e) => setRaporForm({ ...raporForm, nilai_sikap: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={raporForm.status_publikasi}
                  onChange={(e) =>
                    setRaporForm({
                      ...raporForm,
                      status_publikasi: e.target.value as 'DRAFT' | 'DITERBITKAN',
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  <option value="DITERBITKAN">Diterbitkan (Terlihat Wali)</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              value={raporForm.capaian_hafalan}
              onChange={(e) => setRaporForm({ ...raporForm, capaian_hafalan: e.target.value })}
              placeholder="Capaian Hafalan Al-Qur'an / Kitab"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={raporForm.catatan_wali_kelas}
              onChange={(e) => setRaporForm({ ...raporForm, catatan_wali_kelas: e.target.value })}
              placeholder="Catatan Wali Kelas..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-2.5 text-xs font-bold text-white"
            >
              {saving ? 'Menyimpan E-Rapor...' : 'Simpan & Terbitkan E-Rapor'}
            </button>
          </form>

          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-base">Daftar E-Rapor Tersimpan</h3>
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {(data?.eRapor || []).map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      {r.santri?.nama_lengkap} ({r.jenjang})
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                      Rata: {r.rata_rata} ({r.predikat_akhir})
                    </span>
                  </div>
                  <p className="text-slate-500">
                    {r.kode_rapor} • {r.tahun_ajaran} ({r.semester}) • {r.status_publikasi}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPreviewRapor(r)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] py-2 text-xs font-bold text-white transition"
                  >
                    <FileText className="h-3.5 w-3.5 text-amber-400" />
                    Pratinjau A4 / Print / Download PDF
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <ERaporA4Modal
        rapor={previewRapor}
        profil={data?.pengaturan}
        onClose={() => setPreviewRapor(null)}
      />
    </PortalShell>
  );
}

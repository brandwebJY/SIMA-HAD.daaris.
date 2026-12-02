'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { DataPagination } from '@/components/ui/DataPagination';
import { useToast } from '@/components/ui/ToastProvider';
import { downloadKuitansiPdfA4 } from '@/lib/export/exporters';
import { formatRupiah, formatTanggalJamIndo } from '@/lib/utils';
import type {
  Jenjang,
  Kelas,
  PengaturanPesantren,
  PsbPendaftaran,
  Santri,
  StatusAktifSantri,
  StatusMukim,
  TagihanSpp,
} from '@/types/database';

interface AdminOperationsProps {
  tab: 'santri' | 'alumni' | 'psb' | 'keuangan' | 'izin_pulang';
  pengaturan?: PengaturanPesantren | null;
  onMutated: () => void;
}

export function AdminOperationsTabs({ tab, pengaturan, onMutated }: AdminOperationsProps) {
  const { showToast } = useToast();

  // Santri / Alumni state
  const [santriRows, setSantriRows] = useState<Santri[]>([]);
  const [santriTotal, setSantriTotal] = useState(0);
  const [santriPages, setSantriPages] = useState(1);
  const [santriPage, setSantriPage] = useState(1);
  const [search, setSearch] = useState('');
  const [jenjang, setJenjang] = useState('');
  const [statusAktif, setStatusAktif] = useState('');
  const [tahunLulus, setTahunLulus] = useState('');
  const [saving, setSaving] = useState(false);

  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [newSantri, setNewSantri] = useState({
    nama_lengkap: '',
    jenis_kelamin: 'L' as 'L' | 'P',
    jenjang: 'SMP' as Jenjang,
    kelas_formal_id: '',
    status_mukim: 'MUKIM' as StatusMukim,
    kelas_mengaji: 'Jilid 1',
    kelas_mengaji_id: '',
    kamar_asrama: 'Asrama Abu Bakar 01',
    nama_wali: '',
    no_hp_wali: '',
  });

  // PSB state
  const [psbRows, setPsbRows] = useState<
    (PsbPendaftaran & { signed_kk_url?: string; signed_akta_url?: string; signed_ijazah_url?: string })[]
  >([]);
  const [psbTotal, setPsbTotal] = useState(0);
  const [psbPages, setPsbPages] = useState(1);
  const [psbPage, setPsbPage] = useState(1);
  const [psbStatus, setPsbStatus] = useState('');

  // Keuangan state
  const [tagihanRows, setTagihanRows] = useState<TagihanSpp[]>([]);
  const [tagihanTotal, setTagihanTotal] = useState(0);
  const [tagihanPages, setTagihanPages] = useState(1);
  const [tagihanPage, setTagihanPage] = useState(1);
  const [tagihanStatusFilter, setTagihanStatusFilter] = useState('');
  const [kasRows, setKasRows] = useState<
    Array<{ id: string; kode_transaksi: string; tanggal: string; jenis: string; kategori: string; nominal: number; keterangan: string }>
  >([]);
  const [genForm, setGenForm] = useState({
    mode: 'MASSAL' as 'MASSAL' | 'INDIVIDU',
    jenjang: '' as '' | Jenjang,
    bulan: new Date().getMonth() + 1,
    tahun: new Date().getFullYear(),
    nominal_spp: 750000,
    nominal_makan: 550000,
  });
  const [kasForm, setKasForm] = useState({
    tanggal: new Date().toISOString().slice(0, 10),
    jenis: 'MASUK' as 'MASUK' | 'KELUAR',
    kategori: 'Donasi / Infaq',
    nominal: 500000,
    keterangan: '',
  });

  // Izin Pulang state
  const [izinRows, setIzinRows] = useState<
    Array<{
      id: string;
      kode_izin: string;
      tanggal_keluar: string;
      batas_kembali: string;
      tanggal_kembali_aktual: string | null;
      alasan: string;
      status: string;
      santri?: { nis: string; nama_lengkap: string; jenjang: string };
    }>
  >([]);
  const [izinTotal, setIzinTotal] = useState(0);
  const [izinPages, setIzinPages] = useState(1);
  const [izinPage, setIzinPage] = useState(1);
  const [izinForm, setIzinForm] = useState({
    santri_id: '',
    tanggal_keluar: '',
    batas_kembali: '',
    alasan: '',
  });

  const loadSantri = useCallback(async () => {
    const qs = new URLSearchParams({
      page: String(santriPage),
      limit: '10',
    });
    if (search.trim()) qs.set('search', search.trim());
    if (jenjang) qs.set('jenjang', jenjang);
    if (tab === 'alumni') {
      qs.set('status_aktif', 'ALUMNI');
      if (tahunLulus) qs.set('tahun_keluar_lulus', tahunLulus);
    } else if (statusAktif) {
      qs.set('status_aktif', statusAktif);
    }

    const res = await fetch(`/api/admin/santri?${qs.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    setSantriRows(json.data || []);
    setSantriTotal(json.total || 0);
    setSantriPages(json.totalPages || 1);
    if (json.data?.length && !izinForm.santri_id) {
      setIzinForm((f) => ({ ...f, santri_id: json.data[0].id }));
    }
  }, [izinForm.santri_id, jenjang, santriPage, search, statusAktif, tab, tahunLulus]);

  const loadPsb = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(psbPage), limit: '10' });
    if (search.trim()) qs.set('search', search.trim());
    if (jenjang) qs.set('jenjang', jenjang);
    if (psbStatus) qs.set('status', psbStatus);
    const res = await fetch(`/api/admin/psb?${qs.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    setPsbRows(json.data || []);
    setPsbTotal(json.total || 0);
    setPsbPages(json.totalPages || 1);
  }, [jenjang, psbPage, psbStatus, search]);

  const loadKeuangan = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(tagihanPage), limit: '10' });
    if (search.trim()) qs.set('search', search.trim());
    if (jenjang) qs.set('jenjang', jenjang);
    if (tagihanStatusFilter) qs.set('status', tagihanStatusFilter);
    const res = await fetch(`/api/admin/keuangan?${qs.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    setTagihanRows(json.tagihan?.data || []);
    setTagihanTotal(json.tagihan?.total || 0);
    setTagihanPages(json.tagihan?.totalPages || 1);
    setKasRows(json.kas || []);
  }, [jenjang, search, tagihanPage, tagihanStatusFilter]);

  const loadIzin = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(izinPage), limit: '10' });
    if (search.trim()) qs.set('search', search.trim());
    const res = await fetch(`/api/admin/izin-pulang?${qs.toString()}`);
    if (!res.ok) return;
    const json = await res.json();
    setIzinRows(json.data || []);
    setIzinTotal(json.total || 0);
    setIzinPages(json.totalPages || 1);
  }, [izinPage, search]);

  useEffect(() => {
    fetch('/api/admin/master')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.kelas) setKelasList(j.kelas);
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (tab === 'santri' || tab === 'alumni') loadSantri();
    else if (tab === 'psb') loadPsb();
    else if (tab === 'keuangan') loadKeuangan();
    else if (tab === 'izin_pulang') {
      loadSantri();
      loadIzin();
    }
  }, [tab, loadSantri, loadPsb, loadKeuangan, loadIzin]);

  async function handleCreateSantri(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...newSantri,
        kelas_formal_id: newSantri.kelas_formal_id || null,
        kelas_mengaji_id: newSantri.kelas_mengaji_id || null,
      };
      const res = await fetch('/api/admin/santri', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menambah santri');
      showToast({
        title: 'Santri Ditambahkan',
        description: `NIS otomatis: ${json.data.nis}`,
        variant: 'success',
      });
      setNewSantri({
        nama_lengkap: '',
        jenis_kelamin: 'L',
        jenjang: 'SMP',
        kelas_formal_id: '',
        status_mukim: 'MUKIM',
        kelas_mengaji: 'Jilid 1',
        kelas_mengaji_id: '',
        kamar_asrama: 'Asrama Abu Bakar 01',
        nama_wali: '',
        no_hp_wali: '',
      });
      loadSantri();
      onMutated();
    } catch (err) {
      showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateSantriStatus(s: Santri, nextStatus: StatusAktifSantri, tahun?: number) {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/santri', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: s.id,
          status_aktif: nextStatus,
          jenjang_asal_alumni: s.jenjang_asal_alumni || s.jenjang,
          tahun_keluar_lulus: tahun || s.tahun_keluar_lulus || new Date().getFullYear(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memperbarui status');
      showToast({
        title: `Status diperbarui ke ${nextStatus}`,
        description: `${s.nama_lengkap} tercatat di jenjang ${json.data.jenjang_asal_alumni || s.jenjang}.`,
        variant: 'success',
      });
      loadSantri();
      onMutated();
    } catch (err) {
      showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function handlePsbAction(id: string, action: 'VERIFIKASI' | 'TERIMA' | 'TOLAK') {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/psb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memproses PSB');
      showToast({
        title: action === 'TERIMA' ? 'Santri Resmi Diterima!' : `PSB ${action}`,
        description: json.message || 'Status PSB diperbarui.',
        variant: 'success',
      });
      loadPsb();
      onMutated();
    } catch (err) {
      showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSimulatePayAdmin(tagihanId: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tagihan_id: tagihanId, metode_bayar: 'QRIS_SIMULASI' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal simulasi bayar');
      showToast({ title: 'Tagihan LUNAS', description: json.message, variant: 'success' });
      loadKeuangan();
      onMutated();
    } catch (err) {
      showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Shared Search & Filter Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="sm:col-span-2 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSantriPage(1);
              setPsbPage(1);
              setTagihanPage(1);
              setIzinPage(1);
            }}
            placeholder="Cari nama, NIS, kode transaksi, atau wali..."
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#0f3d2e] focus:outline-none"
          />
        </div>
        <select
          value={jenjang}
          onChange={(e) => {
            setJenjang(e.target.value);
            setSantriPage(1);
            setPsbPage(1);
            setTagihanPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">Semua Jenjang (TK–SMA)</option>
          <option value="TK">TK</option>
          <option value="TPA">TPA</option>
          <option value="SMP">SMP</option>
          <option value="SMA">SMA</option>
        </select>

        {tab === 'santri' ? (
          <select
            value={statusAktif}
            onChange={(e) => setStatusAktif(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Semua Status</option>
            <option value="AKTIF">AKTIF</option>
            <option value="ALUMNI">ALUMNI</option>
            <option value="KELUAR">KELUAR</option>
          </select>
        ) : tab === 'alumni' ? (
          <input
            type="number"
            value={tahunLulus}
            onChange={(e) => setTahunLulus(e.target.value)}
            placeholder="Tahun Lulus (cth: 2025)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        ) : tab === 'psb' ? (
          <select
            value={psbStatus}
            onChange={(e) => setPsbStatus(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Semua Status PSB</option>
            <option value="MENUNGGU">MENUNGGU</option>
            <option value="TERVERIFIKASI">TERVERIFIKASI</option>
            <option value="DITERIMA">DITERIMA</option>
            <option value="DITOLAK">DITOLAK</option>
          </select>
        ) : tab === 'keuangan' ? (
          <select
            value={tagihanStatusFilter}
            onChange={(e) => setTagihanStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">Semua Status Tagihan</option>
            <option value="BELUM_BAYAR">BELUM BAYAR</option>
            <option value="LUNAS">LUNAS</option>
          </select>
        ) : (
          <div className="text-xs text-slate-500 flex items-center">Filter Izin Pulang Aktif</div>
        )}
      </div>

      {/* TAB: SANTRI MASTER */}
      {tab === 'santri' ? (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateSantri}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#0f3d2e]" />
              Tambah Santri Baru (NIS Otomatis Sekuensial)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                required
                type="text"
                value={newSantri.nama_lengkap}
                onChange={(e) => setNewSantri({ ...newSantri, nama_lengkap: e.target.value })}
                placeholder="Nama Lengkap Santri *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={newSantri.jenjang}
                onChange={(e) =>
                  setNewSantri({
                    ...newSantri,
                    jenjang: e.target.value as Jenjang,
                    kelas_formal_id: '',
                  })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="TK">TK</option>
                <option value="TPA">TPA</option>
                <option value="SMP">SMP</option>
                <option value="SMA">SMA</option>
              </select>
              <select
                value={newSantri.kelas_formal_id}
                onChange={(e) => setNewSantri({ ...newSantri, kelas_formal_id: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Kelas Formal ({newSantri.jenjang}) --</option>
                {kelasList
                  .filter((k) => k.jenjang === newSantri.jenjang && k.jenis === 'FORMAL')
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
              </select>
              <select
                value={newSantri.status_mukim}
                onChange={(e) =>
                  setNewSantri({ ...newSantri, status_mukim: e.target.value as StatusMukim })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="MUKIM">MUKIM (Asrama)</option>
                <option value="NON_MUKIM">NON_MUKIM (Pulang-Pergi)</option>
              </select>
              <input
                required
                type="text"
                value={newSantri.nama_wali}
                onChange={(e) => setNewSantri({ ...newSantri, nama_wali: e.target.value })}
                placeholder="Nama Orang Tua / Wali *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="text"
                value={newSantri.no_hp_wali}
                onChange={(e) => setNewSantri({ ...newSantri, no_hp_wali: e.target.value })}
                placeholder="No HP Wali (62812...) *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={newSantri.kelas_mengaji_id}
                onChange={(e) => {
                  const found = kelasList.find((k) => k.id === e.target.value);
                  setNewSantri({
                    ...newSantri,
                    kelas_mengaji_id: e.target.value,
                    kelas_mengaji: found ? found.nama_kelas : newSantri.kelas_mengaji,
                  });
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Kelas Mengaji (Opsional) --</option>
                {kelasList
                  .filter((k) => k.jenis === 'MENGAJI')
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.jenjang} — {k.nama_kelas}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                value={newSantri.kelas_mengaji}
                onChange={(e) => setNewSantri({ ...newSantri, kelas_mengaji: e.target.value })}
                placeholder="Nama Kelas Mengaji / Jilid"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={newSantri.kamar_asrama}
                onChange={(e) => setNewSantri({ ...newSantri, kamar_asrama: e.target.value })}
                placeholder="Kamar Asrama (jika Mukim)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white"
              >
                {saving ? 'Menyimpan...' : '+ Simpan Santri'}
              </button>
            </div>
          </form>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">NIS & Nama</th>
                    <th className="py-2 px-3">Jenjang & Mukim</th>
                    <th className="py-2 px-3">Wali</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {santriRows.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900">{s.nama_lengkap}</p>
                        <p className="text-[11px] font-mono text-slate-500">{s.nis}</p>
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-[#0f3d2e]">
                          {s.jenjang}
                        </span>{' '}
                        • {s.status_mukim}
                        <p className="text-[11px] text-slate-500">{s.kamar_asrama || s.kelas_mengaji}</p>
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <p className="font-medium text-slate-800">{s.nama_wali}</p>
                        <p className="text-slate-500">{s.no_hp_wali}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            s.status_aktif === 'AKTIF'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {s.status_aktif}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {s.status_aktif === 'AKTIF' ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleUpdateSantriStatus(s, 'ALUMNI')}
                            className="rounded-lg border border-amber-500 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900"
                          >
                            Luluskan → Alumni
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleUpdateSantriStatus(s, 'AKTIF')}
                            className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            Aktifkan Kembali
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPagination
              page={santriPage}
              totalPages={santriPages}
              total={santriTotal}
              onPageChange={setSantriPage}
            />
          </div>
        </div>
      ) : null}

      {/* TAB: MANAJEMEN ALUMNI LINTAS JENJANG */}
      {tab === 'alumni' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-[#0f3d2e]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Manajemen Alumni Lintas Jenjang (TK, TPA, SMP, SMA)
              </h2>
              <p className="text-xs text-slate-500">
                Santri yang lulus/keluar otomatis tercatat sebagai Alumni beserta jenjang asal dan tahun keluar/lulus.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">NIS & Nama Alumni</th>
                  <th className="py-2 px-3">Jenjang Asal</th>
                  <th className="py-2 px-3">Tahun Lulus / Keluar</th>
                  <th className="py-2 px-3">Publikasi Direktori</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {santriRows.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{a.nama_lengkap}</p>
                      <p className="text-[11px] font-mono text-slate-500">{a.nis}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#0f3d2e]">
                        {a.jenjang_asal_alumni || a.jenjang}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        defaultValue={a.tahun_keluar_lulus || new Date().getFullYear()}
                        onBlur={(e) => {
                          const yr = Number(e.target.value);
                          if (yr && yr !== a.tahun_keluar_lulus) {
                            handleUpdateSantriStatus(a, 'ALUMNI', yr);
                          }
                        }}
                        className="w-24 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-emerald-700">
                      {a.publikasikan_alumni ? 'Ditampilkan di Publik' : 'Privat'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPagination
            page={santriPage}
            totalPages={santriPages}
            total={santriTotal}
            onPageChange={setSantriPage}
          />
        </div>
      ) : null}

      {/* TAB: VERIFIKASI PSB */}
      {tab === 'psb' ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-[#0f3d2e]" />
            Verifikasi Pendaftaran Santri Baru (PSB Online)
          </h2>
          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">No Reg & Calon Santri</th>
                  <th className="py-2 px-3">Jenjang & Wali</th>
                  <th className="py-2 px-3">Berkas Persyaratan</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Keputusan Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {psbRows.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{p.nama_calon}</p>
                      <p className="text-[11px] font-mono text-slate-500">{p.no_registrasi}</p>
                    </td>
                    <td className="py-2.5 px-3 text-xs">
                      <p className="font-bold text-[#0f3d2e]">
                        {p.jenjang_tujuan} • {p.pilihan_mukim}
                      </p>
                      <p className="text-slate-600">
                        {p.nama_wali} ({p.no_hp_wali})
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-xs space-x-2">
                      {p.signed_kk_url ? (
                        <a
                          href={p.signed_kk_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold"
                        >
                          KK <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">KK -</span>
                      )}
                      {p.signed_akta_url ? (
                        <a
                          href={p.signed_akta_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold"
                        >
                          Akta <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {p.signed_ijazah_url ? (
                        <a
                          href={p.signed_ijazah_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold"
                        >
                          Ijazah <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                        {p.status_verifikasi}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5">
                      {p.status_verifikasi !== 'DITERIMA' ? (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handlePsbAction(p.id, 'VERIFIKASI')}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50"
                          >
                            Verifikasi
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handlePsbAction(p.id, 'TERIMA')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-3 py-1 text-xs font-bold text-white"
                          >
                            <UserCheck className="h-3.5 w-3.5 text-amber-400" />
                            Terima Santri
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handlePsbAction(p.id, 'TOLAK')}
                            className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3.5 w-3.5 inline" />
                          </button>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Menjadi Santri Aktif
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataPagination page={psbPage} totalPages={psbPages} total={psbTotal} onPageChange={setPsbPage} />
        </div>
      ) : null}

      {/* TAB: MANAJEMEN KEUANGAN & PEMBAYARAN OTOMATIS */}
      {tab === 'keuangan' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await fetch('/api/admin/keuangan', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      action: 'GENERATE_TAGIHAN',
                      data: {
                        ...genForm,
                        jenjang: genForm.jenjang || undefined,
                      },
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || 'Gagal generate tagihan');
                  showToast({ title: 'Tagihan Diterbitkan', description: json.message, variant: 'success' });
                  loadKeuangan();
                  onMutated();
                } catch (err) {
                  showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
                } finally {
                  setSaving(false);
                }
              }}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
            >
              <h3 className="font-bold text-slate-900 text-sm">
                Generate Tagihan Massal (Mukim: SPP + Makan | Non-Mukim: SPP)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <select
                  value={genForm.jenjang}
                  onChange={(e) => setGenForm({ ...genForm, jenjang: e.target.value as '' | Jenjang })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="">Semua Jenjang</option>
                  <option value="TK">TK</option>
                  <option value="TPA">TPA</option>
                  <option value="SMP">SMP</option>
                  <option value="SMA">SMA</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={genForm.bulan}
                  onChange={(e) => setGenForm({ ...genForm, bulan: Number(e.target.value) })}
                  placeholder="Bulan"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={genForm.tahun}
                  onChange={(e) => setGenForm({ ...genForm, tahun: Number(e.target.value) })}
                  placeholder="Tahun"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Nominal SPP (Rp)
                  </label>
                  <input
                    type="number"
                    value={genForm.nominal_spp}
                    onChange={(e) => setGenForm({ ...genForm, nominal_spp: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Uang Makan (Khusus Mukim)
                  </label>
                  <input
                    type="number"
                    value={genForm.nominal_makan}
                    onChange={(e) => setGenForm({ ...genForm, nominal_makan: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] disabled:opacity-50 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5 inline mr-1" />
                Terbitkan Tagihan Sekarang
              </button>
            </form>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  const res = await fetch('/api/admin/keuangan', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'CATAT_KAS', data: kasForm }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json.error || 'Gagal mencatat kas');
                  showToast({ title: 'Kas Tercatat', variant: 'success' });
                  setKasForm({ ...kasForm, keterangan: '' });
                  loadKeuangan();
                } catch (err) {
                  showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
                } finally {
                  setSaving(false);
                }
              }}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
            >
              <h3 className="font-bold text-slate-900 text-sm">Catat Kas Masuk / Keluar Pesantren</h3>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={kasForm.tanggal}
                  onChange={(e) => setKasForm({ ...kasForm, tanggal: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <select
                  value={kasForm.jenis}
                  onChange={(e) => setKasForm({ ...kasForm, jenis: e.target.value as 'MASUK' | 'KELUAR' })}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold"
                >
                  <option value="MASUK">KAS MASUK</option>
                  <option value="KELUAR">KAS KELUAR</option>
                </select>
                <input
                  type="number"
                  value={kasForm.nominal}
                  onChange={(e) => setKasForm({ ...kasForm, nominal: Number(e.target.value) })}
                  placeholder="Nominal"
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold"
                />
              </div>
              <input
                required
                type="text"
                value={kasForm.kategori}
                onChange={(e) => setKasForm({ ...kasForm, kategori: e.target.value })}
                placeholder="Kategori (cth: Operasional Dapur / Infaq)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                type="text"
                value={kasForm.keterangan}
                onChange={(e) => setKasForm({ ...kasForm, keterangan: e.target.value })}
                placeholder="Keterangan transaksi..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 py-2 text-xs font-bold text-slate-950"
              >
                Simpan Transaksi Kas
              </button>
            </form>
          </div>

          {/* Tagihan Table */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">
              Daftar Tagihan Santri & Simulasi Webhook LUNAS
            </h3>
            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">Kode & Santri</th>
                    <th className="py-2 px-3">Tagihan</th>
                    <th className="py-2 px-3">Nominal</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tagihanRows.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900">{t.santri?.nama_lengkap}</p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {t.kode_tagihan} • {t.santri?.jenjang}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-xs">{t.judul_tagihan}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{formatRupiah(t.nominal)}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            t.status === 'LUNAS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {t.status === 'LUNAS' ? (
                          <button
                            type="button"
                            onClick={() => downloadKuitansiPdfA4(t, pengaturan || undefined)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 px-2.5 py-1 text-xs font-bold text-[#0f3d2e] hover:bg-emerald-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Kuitansi PDF
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSimulatePayAdmin(t.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0f3d2e] hover:bg-[#14533e] px-2.5 py-1 text-xs font-bold text-white"
                          >
                            <CreditCard className="h-3.5 w-3.5 text-amber-400" />
                            Simulasi Lunas
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPagination
              page={tagihanPage}
              totalPages={tagihanPages}
              total={tagihanTotal}
              onPageChange={setTagihanPage}
            />
          </div>

          {/* Kas Ledger */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Buku Kas Pesantren Terkini</h3>
            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">Kode & Tanggal</th>
                    <th className="py-2 px-3">Jenis</th>
                    <th className="py-2 px-3">Keterangan</th>
                    <th className="py-2 px-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {kasRows.map((k) => (
                    <tr key={k.id}>
                      <td className="py-2 px-3 text-xs">
                        <span className="font-mono font-bold">{k.kode_transaksi}</span> • {k.tanggal}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                            k.jenis === 'MASUK'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {k.jenis}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-700">{k.keterangan}</td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900">
                        {formatRupiah(k.nominal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB: IZIN PULANG */}
      {tab === 'izin_pulang' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                const res = await fetch('/api/admin/izin-pulang', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(izinForm),
                });
                const json = await res.json();
                if (!res.ok) throw new Error(json.error || 'Gagal mencatat izin');
                showToast({ title: 'Izin Pulang Dicatat', variant: 'success' });
                setIzinForm({ ...izinForm, alasan: '' });
                loadIzin();
                onMutated();
              } catch (err) {
                showToast({ title: 'Gagal', description: err instanceof Error ? err.message : 'Error', variant: 'error' });
              } finally {
                setSaving(false);
              }
            }}
            className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <h3 className="font-bold text-slate-900 text-sm">Input Izin Pulang Santri</h3>
            <select
              required
              value={izinForm.santri_id}
              onChange={(e) => setIzinForm({ ...izinForm, santri_id: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">-- Pilih Santri --</option>
              {santriRows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama_lengkap} ({s.jenjang})
                </option>
              ))}
            </select>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tanggal Keluar</label>
              <input
                required
                type="datetime-local"
                value={izinForm.tanggal_keluar}
                onChange={(e) => setIzinForm({ ...izinForm, tanggal_keluar: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Batas Kembali</label>
              <input
                required
                type="datetime-local"
                value={izinForm.batas_kembali}
                onChange={(e) => setIzinForm({ ...izinForm, batas_kembali: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              required
              rows={2}
              value={izinForm.alasan}
              onChange={(e) => setIzinForm({ ...izinForm, alasan: e.target.value })}
              placeholder="Alasan izin pulang..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-[#0f3d2e] hover:bg-[#14533e] py-2.5 text-xs font-bold text-white"
            >
              Terbitkan Surat Izin
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Daftar Perizinan Pulang</h3>
            <div className="overflow-x-auto">
              <table className="fluid-table w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3">Santri</th>
                    <th className="py-2 px-3">Alasan & Jadwal</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {izinRows.map((iz) => (
                    <tr key={iz.id}>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900">{iz.santri?.nama_lengkap}</p>
                        <p className="text-[11px] font-mono text-slate-500">{iz.kode_izin}</p>
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <p className="font-medium text-slate-800">{iz.alasan}</p>
                        <p className="text-slate-500">
                          Batas: {formatTanggalJamIndo(iz.batas_kembali)}
                        </p>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            iz.status === 'TERLAMBAT'
                              ? 'bg-rose-100 text-rose-800'
                              : iz.status === 'SUDAH_KEMBALI'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {iz.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {iz.status === 'IZIN_AKTIF' ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              setSaving(true);
                              try {
                                const res = await fetch('/api/admin/izin-pulang', {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: iz.id }),
                                });
                                if (!res.ok) throw new Error('Gagal validasi');
                                showToast({ title: 'Santri divalidasi kembali', variant: 'success' });
                                loadIzin();
                                onMutated();
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="rounded-lg bg-[#0f3d2e] px-3 py-1 text-xs font-bold text-white"
                          >
                            Catat Kembali
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {formatTanggalJamIndo(iz.tanggal_kembali_aktual)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <DataPagination page={izinPage} totalPages={izinPages} total={izinTotal} onPageChange={setIzinPage} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

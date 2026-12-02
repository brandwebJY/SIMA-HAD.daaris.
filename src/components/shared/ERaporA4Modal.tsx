'use client';

import React, { useState } from 'react';
import { Download, Eye, Printer, ShieldCheck, X } from 'lucide-react';
import { downloadERaporPdfA4 } from '@/lib/export/exporters';
import { formatTanggalIndo } from '@/lib/utils';
import type { ERapor, PengaturanPesantren } from '@/types/database';

interface ERaporA4ModalProps {
  rapor: ERapor | null;
  profil?: Partial<PengaturanPesantren> | null;
  onClose: () => void;
  /**
   * When false (WALI portal), Download PDF & Print are disabled (View-Only).
   */
  allowDownload?: boolean;
}

export function ERaporA4Modal({
  rapor,
  profil,
  onClose,
  allowDownload = true,
}: ERaporA4ModalProps) {
  const [downloading, setDownloading] = useState(false);

  if (!rapor) return null;

  const absen = rapor.absen_summary || { sakit: 0, izin: 0, alpa: 0 };
  const ketCapaian = (p: string) =>
    p === 'A'
      ? 'Sangat Baik (Mumtaz)'
      : p === 'B'
        ? 'Baik (Jayyid Jiddan)'
        : p === 'C'
          ? 'Cukup (Jayyid)'
          : 'Perlu Bimbingan';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6 overflow-y-auto ${
        allowDownload ? '' : 'print:hidden'
      }`}
    >
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-[#0f3d2e] px-5 py-3.5 text-white">
          <div>
            <p className="text-sm font-bold flex items-center gap-2">
              {!allowDownload ? <Eye className="h-4 w-4 text-amber-300" /> : null}
              {allowDownload
                ? 'Pratinjau E-Rapor Resmi (Format A4)'
                : 'Pratinjau E-Rapor (Mode Hanya Lihat Wali)'}
            </p>
            <p className="text-xs text-emerald-100/80">
              {rapor.santri?.nama_lengkap} • {rapor.kode_rapor}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {allowDownload ? (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold transition"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print A4
                </button>
                <button
                  type="button"
                  disabled={downloading}
                  onClick={async () => {
                    setDownloading(true);
                    try {
                      await downloadERaporPdfA4(rapor, profil || undefined);
                    } finally {
                      setDownloading(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-slate-950 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? 'Menyiapkan PDF...' : 'Download PDF'}
                </button>
              </>
            ) : (
              <span className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-3 py-1 text-[11px] font-semibold text-amber-200">
                Hanya Lihat (Cetak Resmi oleh Wali Kelas)
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-white/15 transition"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Official Formal A4 Printable Sheet */}
        <div
          className={`print-only-a4 p-6 sm:p-10 bg-white text-slate-900 max-h-[82vh] overflow-y-auto ${
            allowDownload ? '' : 'select-none'
          }`}
          onContextMenu={(e) => {
            if (!allowDownload) e.preventDefault();
          }}
        >
          {/* Formal Kop Surat dengan Logo Sekolah/Pesantren */}
          <div className="border-b-4 border-double border-[#0f3d2e] pb-4 mb-5 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            {profil?.logo_url ? (
              <img
                src={profil.logo_url}
                alt="Logo Pesantren"
                className="h-20 w-20 object-contain rounded-xl border border-slate-200 p-1 bg-white shrink-0"
              />
            ) : (
              <div className="h-20 w-20 rounded-xl bg-[#0f3d2e] flex items-center justify-center shrink-0 border-2 border-amber-400">
                <ShieldCheck className="h-10 w-10 text-amber-400" />
              </div>
            )}
            <div className="flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
                {profil?.nama_yayasan || 'Yayasan Pendidikan Islam Al-Hikmah Terpadu'}
              </p>
              <h2 className="font-serif text-xl sm:text-2xl font-extrabold text-[#0f3d2e] uppercase tracking-wide">
                {profil?.nama_pesantren || "Pondok Pesantren Terpadu SIMA'HAD"}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {profil?.alamat || 'Jl. Pesantren Terpadu No. 99, Kab. Bogor'}
              </p>
              <p className="text-[11px] text-slate-500">
                Telp: {profil?.telepon || '-'} • Email: {profil?.email || '-'} • Website:{' '}
                {profil?.website || '-'}
              </p>
            </div>
          </div>

          <div className="text-center mb-5">
            <h3 className="font-serif text-base sm:text-lg font-bold uppercase tracking-wider text-slate-900 underline underline-offset-4">
              LAPORAN HASIL BELAJAR SANTRI (E-RAPOR)
            </h3>
            <p className="text-xs font-semibold text-[#0f3d2e] mt-1">
              Jenjang Pendidikan {rapor.jenjang} • Nomor Dokumen: {rapor.kode_rapor}
            </p>
          </div>

          {/* Identitas Santri Formal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm mb-5 border border-slate-400 rounded-lg p-3.5 bg-slate-50/70">
            <div className="space-y-1">
              <p>
                <span className="inline-block w-28 text-slate-600">Nama Santri</span>:{' '}
                <strong>{rapor.santri?.nama_lengkap}</strong>
              </p>
              <p>
                <span className="inline-block w-28 text-slate-600">NIS</span>:{' '}
                <strong className="font-mono">{rapor.santri?.nis}</strong>
              </p>
              <p>
                <span className="inline-block w-28 text-slate-600">Kelas Formal</span>:{' '}
                <strong>{rapor.santri?.kelas?.nama_kelas || rapor.jenjang}</strong>
              </p>
            </div>
            <div className="space-y-1">
              <p>
                <span className="inline-block w-28 text-slate-600">Tahun Ajaran</span>:{' '}
                <strong>{rapor.tahun_ajaran}</strong>
              </p>
              <p>
                <span className="inline-block w-28 text-slate-600">Semester</span>:{' '}
                <strong>{rapor.semester}</strong>
              </p>
              <p>
                <span className="inline-block w-28 text-slate-600">Kelas Mengaji</span>:{' '}
                <strong>{rapor.santri?.kelas_mengaji || '-'}</strong>
              </p>
            </div>
          </div>

          {/* Tabel Nilai Akademik Formal */}
          <table className="w-full text-left border-collapse border border-slate-400 text-xs sm:text-sm mb-5">
            <thead>
              <tr className="bg-[#0f3d2e] text-white">
                <th className="border border-slate-400 px-2.5 py-2 text-center w-10">No</th>
                <th className="border border-slate-400 px-3 py-2">Mata Pelajaran</th>
                <th className="border border-slate-400 px-2 py-2 text-center w-14">KKM</th>
                <th className="border border-slate-400 px-2 py-2 text-center w-16">Nilai</th>
                <th className="border border-slate-400 px-2 py-2 text-center w-20">Predikat</th>
                <th className="border border-slate-400 px-3 py-2 w-44">Keterangan Capaian</th>
              </tr>
            </thead>
            <tbody>
              {(rapor.nilai_mapel || []).map((m, i) => (
                <tr key={`${m.mapel}-${i}`} className="odd:bg-white even:bg-slate-50">
                  <td className="border border-slate-400 px-2.5 py-2 text-center">{i + 1}</td>
                  <td className="border border-slate-400 px-3 py-2 font-medium">{m.mapel}</td>
                  <td className="border border-slate-400 px-2 py-2 text-center">{m.kkm}</td>
                  <td className="border border-slate-400 px-2 py-2 text-center font-bold">{m.nilai}</td>
                  <td className="border border-slate-400 px-2 py-2 text-center font-bold text-[#0f3d2e]">
                    {m.predikat}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-xs text-slate-700">
                    {ketCapaian(m.predikat)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Kepesantrenan, Tahfidz & Rekap Ketidakhadiran */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5 text-xs sm:text-sm">
            <div className="rounded-lg border border-slate-400 p-3.5 space-y-1.5">
              <p className="font-bold text-[#0f3d2e] border-b border-slate-200 pb-1">
                A. Capaian Mengaji & Tahfidz
              </p>
              <p>
                Nilai Mengaji / Diniyah: <strong>{rapor.nilai_mengaji}</strong> (Predikat{' '}
                <strong>{rapor.predikat_mengaji}</strong>)
              </p>
              <p>Capaian Hafalan: {rapor.capaian_hafalan || '-'}</p>
            </div>
            <div className="rounded-lg border border-slate-400 p-3.5 space-y-1.5">
              <p className="font-bold text-[#0f3d2e] border-b border-slate-200 pb-1">
                B. Sikap, Prestasi & Ketidakhadiran
              </p>
              <p>
                Rata-rata: <strong>{rapor.rata_rata}</strong> ({rapor.predikat_akhir}) • Sikap:{' '}
                <strong>{rapor.nilai_sikap}</strong>
              </p>
              <p>
                Ketidakhadiran: Sakit <strong>{absen.sakit}</strong> • Izin{' '}
                <strong>{absen.izin}</strong> • Alpa <strong>{absen.alpa}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-slate-400 p-3.5 mb-8 text-xs sm:text-sm">
            <p className="font-bold text-slate-800 mb-1">C. Catatan & Rekomendasi Wali Kelas:</p>
            <p className="text-slate-700 leading-relaxed">{rapor.catatan_wali_kelas || '-'}</p>
          </div>

          {/* 3-Column Official Signatures */}
          <p className="text-right text-xs text-slate-600 mb-3">
            Diterbitkan pada: <strong>{formatTanggalIndo(new Date())}</strong>
          </p>
          <div className="grid grid-cols-3 gap-4 text-center text-xs sm:text-sm pt-2">
            <div>
              <p>Orang Tua / Wali Santri,</p>
              <div className="h-16" />
              <p className="font-bold underline">{rapor.santri?.nama_wali || '....................'}</p>
            </div>
            <div>
              <p>Wali Kelas / Musyrif,</p>
              <div className="h-16" />
              <p className="font-bold underline">Terverifikasi Digital</p>
            </div>
            <div>
              <p>Pimpinan Pesantren,</p>
              <div className="h-16" />
              <p className="font-bold underline">
                {profil?.pimpinan_pesantren || 'Pimpinan Pesantren'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

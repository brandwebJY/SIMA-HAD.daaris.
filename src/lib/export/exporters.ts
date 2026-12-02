'use client';

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah, formatTanggalIndo, formatTanggalJamIndo } from '@/lib/utils';
import type { ERapor, PengaturanPesantren, TagihanSpp } from '@/types/database';

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportRowsToCSV(
  filename: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = String(row[h] ?? '').replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTableToPdfA4(
  title: string,
  subtitle: string,
  columns: string[],
  bodyRows: (string | number)[][],
  filename: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 61, 46);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text("SIMA'HAD — SISTEM INFORMASI PESANTREN TERPADU", 14, 11);
  doc.setFontSize(10);
  doc.text(title, 14, 18);

  doc.setTextColor(51, 65, 85);
  doc.setFontSize(9);
  doc.text(subtitle, 14, 33);
  doc.text(`Dicetak: ${formatTanggalJamIndo(new Date())}`, 14, 38);

  autoTable(doc, {
    startY: 43,
    head: [columns],
    body: bodyRows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 61, 46], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function downloadKuitansiPdfA4(
  tagihan: TagihanSpp,
  profil?: Partial<PengaturanPesantren>
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const namaPesantren = profil?.nama_pesantren || "Pondok Pesantren Terpadu SIMA'HAD";
  const alamat = profil?.alamat || 'Jl. Pesantren Terpadu No. 99, Kab. Bogor';

  // Kop Surat Resmi
  doc.setFillColor(15, 61, 46);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(namaPesantren.toUpperCase(), 14, 13);
  doc.setFontSize(9);
  doc.text(alamat, 14, 20);
  doc.setTextColor(245, 184, 65);
  doc.setFontSize(11);
  doc.text('KUITANSI PEMBAYARAN RESMI (SAH)', 14, 27);

  // Box Info Kuitansi
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 40, 182, 72, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const rows: [string, string][] = [
    ['No. Kuitansi', tagihan.no_kuitansi || '-'],
    ['Kode Tagihan', tagihan.kode_tagihan],
    ['Nama Santri', `${tagihan.santri?.nama_lengkap || '-'} (${tagihan.santri?.nis || '-'})`],
    ['Jenjang / Status', `${tagihan.santri?.jenjang || '-'} / ${tagihan.santri?.status_mukim || '-'}`],
    ['Nama Wali', tagihan.santri?.nama_wali || '-'],
    ['Keterangan Tagihan', tagihan.judul_tagihan],
    ['Metode Pembayaran', tagihan.metode_bayar || 'QRIS / Virtual Account'],
    ['Tanggal Pelunasan', formatTanggalJamIndo(tagihan.tanggal_bayar)],
  ];

  let y = 49;
  for (const [label, val] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 20, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`: ${val}`, 68, y);
    y += 7.5;
  }

  // Nominal & Status Stamp
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(5, 150, 105);
  doc.roundedRect(14, 120, 182, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(6, 95, 70);
  doc.text(`TOTAL DIBAYAR: ${formatRupiah(tagihan.nominal)}`, 20, 134);
  doc.setFontSize(13);
  doc.text('STATUS: LUNAS', 150, 134);

  // Tanda tangan
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Diterbitkan otomatis oleh Sistem SIMA'HAD pada ${formatTanggalIndo(new Date())}`, 14, 158);
  doc.text('Bendahara Pesantren,', 145, 165);
  doc.setFont('helvetica', 'bold');
  doc.text('( Terverifikasi Digital )', 145, 188);

  doc.save(`Kuitansi-${tagihan.no_kuitansi || tagihan.kode_tagihan}.pdf`);
}

async function fetchImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadERaporPdfA4(
  rapor: ERapor,
  profil?: Partial<PengaturanPesantren>
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const namaPesantren = profil?.nama_pesantren || "Pondok Pesantren Terpadu SIMA'HAD";
  const namaYayasan = profil?.nama_yayasan || 'Yayasan Pendidikan Islam Al-Hikmah Terpadu';
  const alamat = profil?.alamat || 'Jl. Pesantren Terpadu No. 99, Kab. Bogor';
  const kontak = `Telp: ${profil?.telepon || '-'} | Email: ${profil?.email || '-'}`;

  // Formal Kop Surat Resmi (Dengan Logo Sekolah/Pesantren jika tersedia)
  let textStartX = 14;
  if (profil?.logo_url) {
    const logoDataUrl = await fetchImageAsDataUrl(profil.logo_url);
    if (logoDataUrl) {
      try {
        const format = logoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(logoDataUrl, format, 14, 9, 20, 20);
        textStartX = 38;
      } catch {
        // fallback without logo image if unsupported encoding
      }
    }
  }

  doc.setTextColor(15, 61, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(namaYayasan.toUpperCase(), textStartX, 13);
  doc.setFontSize(14);
  doc.text(namaPesantren.toUpperCase(), textStartX, 19);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(alamat, textStartX, 24.5, { maxWidth: 196 - textStartX });
  doc.text(kontak, textStartX, 29.5);

  // Double Formal Border Line
  doc.setDrawColor(15, 61, 46);
  doc.setLineWidth(0.9);
  doc.line(14, 33, 196, 33);
  doc.setLineWidth(0.3);
  doc.line(14, 34.4, 196, 34.4);

  // Judul Resmi Dokumen
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(`LAPORAN HASIL BELAJAR SANTRI (E-RAPOR) — JENJANG ${rapor.jenjang}`, 105, 42, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Nomor Dokumen: ${rapor.kode_rapor}`, 105, 47, { align: 'center' });

  // Identitas Santri 2 Kolom Formal
  doc.setFontSize(9);
  doc.text(`Nama Santri   : ${rapor.santri?.nama_lengkap || '-'}`, 14, 55);
  doc.text(`NIS           : ${rapor.santri?.nis || '-'}`, 14, 60.5);
  doc.text(`Kelas Formal  : ${rapor.santri?.kelas?.nama_kelas || rapor.jenjang}`, 14, 66);

  doc.text(`Tahun Ajaran  : ${rapor.tahun_ajaran}`, 118, 55);
  doc.text(`Semester      : ${rapor.semester}`, 118, 60.5);
  doc.text(`Kelas Mengaji : ${rapor.santri?.kelas_mengaji || '-'}`, 118, 66);

  // Tabel Nilai Akademik
  const ketCapaian = (p: string) =>
    p === 'A'
      ? 'Sangat Baik (Mumtaz)'
      : p === 'B'
        ? 'Baik (Jayyid Jiddan)'
        : p === 'C'
          ? 'Cukup (Jayyid)'
          : 'Perlu Bimbingan';

  const mapelBody = (rapor.nilai_mapel || []).map((item, idx) => [
    idx + 1,
    item.mapel,
    item.kkm,
    item.nilai,
    item.predikat,
    ketCapaian(item.predikat),
  ]);

  autoTable(doc, {
    startY: 72,
    head: [['No', 'Mata Pelajaran', 'KKM', 'Nilai', 'Predikat', 'Keterangan Capaian']],
    body: mapelBody,
    styles: { fontSize: 8.5, cellPadding: 2.8, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [15, 61, 46], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      2: { cellWidth: 15, halign: 'center' },
      3: { cellWidth: 16, halign: 'center' },
      4: { cellWidth: 18, halign: 'center' },
      5: { cellWidth: 42 },
    },
  });

  const afterTableY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140;

  // Ringkasan Kepesantrenan & Ketidakhadiran
  const absen = rapor.absen_summary || { sakit: 0, izin: 0, alpa: 0 };
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.rect(14, afterTableY + 6, 182, 42, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 61, 46);
  doc.text('Capaian Kepesantrenan, Hafalan & Kehadiran', 18, afterTableY + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Nilai Mengaji / Diniyah : ${rapor.nilai_mengaji} (Predikat ${rapor.predikat_mengaji})`,
    18,
    afterTableY + 19.5
  );
  doc.text(`Capaian Hafalan        : ${rapor.capaian_hafalan || '-'}`, 18, afterTableY + 25.5, {
    maxWidth: 174,
  });
  doc.text(
    `Rata-rata Keseluruhan  : ${rapor.rata_rata} (${rapor.predikat_akhir})   |   Sikap & Akhlak: ${rapor.nilai_sikap}`,
    18,
    afterTableY + 33
  );
  doc.text(
    `Ketidakhadiran         : Sakit: ${absen.sakit} hari   |   Izin: ${absen.izin} hari   |   Tanpa Keterangan (Alpa): ${absen.alpa} hari`,
    18,
    afterTableY + 39
  );

  doc.setFont('helvetica', 'bold');
  doc.text('Catatan Wali Kelas:', 14, afterTableY + 56);
  doc.setFont('helvetica', 'normal');
  doc.text(rapor.catatan_wali_kelas || '-', 14, afterTableY + 62, { maxWidth: 182 });

  // Blok 3 Tanda Tangan Resmi
  const signY = Math.min(248, afterTableY + 80);
  doc.setFontSize(8.8);
  doc.text(`Diterbitkan pada: ${formatTanggalIndo(new Date())}`, 140, signY - 6);
  doc.text('Orang Tua / Wali Santri,', 18, signY);
  doc.text('Wali Kelas / Musyrif,', 88, signY);
  doc.text('Pimpinan Pesantren,', 148, signY);

  doc.setFont('helvetica', 'bold');
  doc.text(rapor.santri?.nama_wali || '( ............................. )', 18, signY + 22);
  doc.text('( Terverifikasi Digital )', 88, signY + 22);
  doc.text(profil?.pimpinan_pesantren || '( Pimpinan Pesantren )', 148, signY + 22);

  doc.save(`E-Rapor-${rapor.santri?.nis || rapor.kode_rapor}-${rapor.semester}.pdf`);
}

import { z } from 'zod';

export const jenjangEnum = z.enum(['TK', 'TPA', 'SMP', 'SMA']);
export const mukimEnum = z.enum(['MUKIM', 'NON_MUKIM']);
export const statusSantriEnum = z.enum(['AKTIF', 'ALUMNI', 'KELUAR']);
export const absenEnum = z.enum(['HADIR', 'SAKIT', 'IZIN', 'ALPA']);
export const tidurEnum = z.enum([
  'ADA_DI_KAMAR',
  'SAKIT_UKS',
  'IZIN_PULANG',
  'TANPA_KETERANGAN',
]);

export const psbSubmitSchema = z.object({
  nama_calon: z.string().trim().min(3, 'Nama lengkap minimal 3 karakter').max(120),
  jenis_kelamin: z.enum(['L', 'P']),
  tanggal_lahir: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal lahir tidak valid'),
  jenjang_tujuan: jenjangEnum,
  pilihan_mukim: mukimEnum,
  nama_wali: z.string().trim().min(3, 'Nama wali minimal 3 karakter').max(120),
  no_hp_wali: z.string().trim().min(9, 'Nomor HP wali tidak valid').max(20),
  email_wali: z.string().trim().email('Format email wali tidak valid'),
  alamat: z.string().trim().min(5, 'Alamat lengkap wajib diisi').max(300),
  asal_sekolah: z.string().trim().max(120).optional().nullable(),
  berkas_kk_url: z.string().trim().max(500).optional().nullable(),
  berkas_akta_url: z.string().trim().max(500).optional().nullable(),
  berkas_ijazah_url: z.string().trim().max(500).optional().nullable(),
});

export const santriCreateSchema = z.object({
  nama_lengkap: z.string().trim().min(3).max(120),
  jenis_kelamin: z.enum(['L', 'P']),
  tanggal_lahir: z.string().optional().nullable(),
  jenjang: jenjangEnum,
  kelas_formal_id: z.string().uuid().optional().nullable(),
  kelas_mengaji: z.string().trim().min(1).max(80).default('Jilid 1'),
  kelas_mengaji_id: z.string().uuid().optional().nullable(),
  kamar_asrama: z.string().trim().max(80).optional().nullable(),
  status_mukim: mukimEnum,
  status_aktif: statusSantriEnum.default('AKTIF'),
  tahun_masuk: z.coerce.number().int().min(2000).max(2100).default(2026),
  tahun_keluar_lulus: z.coerce.number().int().min(2000).max(2100).optional().nullable(),
  jenjang_asal_alumni: jenjangEnum.optional().nullable(),
  publikasikan_alumni: z.boolean().default(true),
  wali_id: z.string().uuid().optional().nullable(),
  nama_wali: z.string().trim().min(3).max(120),
  no_hp_wali: z.string().trim().min(8).max(20),
  alamat: z.string().trim().max(300).optional().nullable(),
});

export const tagihanGenerateSchema = z.object({
  mode: z.enum(['MASSAL', 'INDIVIDU']),
  santri_id: z.string().uuid().optional(),
  jenjang: jenjangEnum.optional(),
  bulan: z.coerce.number().int().min(1).max(12),
  tahun: z.coerce.number().int().min(2020).max(2100),
  nominal_spp: z.coerce.number().int().positive(),
  nominal_makan: z.coerce.number().int().min(0).default(0),
  jenis_tambahan: z.enum(['SERAGAM', 'UANG_GEDUNG', 'LAINNYA']).optional(),
  nominal_tambahan: z.coerce.number().int().min(0).default(0),
});

export const kasCreateSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jenis: z.enum(['MASUK', 'KELUAR']),
  kategori: z.string().trim().min(2).max(80),
  nominal: z.coerce.number().int().positive(),
  keterangan: z.string().trim().min(3).max(250),
});

export const paymentCheckoutSchema = z.object({
  tagihan_id: z.string().uuid(),
  metode_bayar: z.enum(['QRIS_SIMULASI', 'VA_BCA_SIMULASI', 'VA_MANDIRI_SIMULASI', 'VA_BSI_SIMULASI']),
});

export const paymentWebhookSchema = z.object({
  idempotency_key: z.string().min(6).max(120),
  tagihan_id: z.string().uuid(),
  status: z.enum(['SETTLED', 'PAID', 'LUNAS', 'FAILED']),
  metode_bayar: z.string().min(2).max(60),
  payment_ref: z.string().min(3).max(120),
  provider: z.string().default('SIMULASI'),
});

export const presensiSekolahSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jenjang: jenjangEnum,
  kelas_id: z.string().uuid().optional().nullable(),
  mata_pelajaran: z.string().trim().min(2).max(80).default('Harian'),
  records: z.array(
    z.object({
      santri_id: z.string().uuid(),
      status: absenEnum,
      keterangan: z.string().max(200).optional().nullable(),
    })
  ).min(1),
});

export const presensiMengajiSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kategori: z.enum(['KELAS_JILID_KITAB', 'UMUM']),
  materi_jilid_kitab: z.string().trim().min(2).max(120),
  records: z.array(
    z.object({
      santri_id: z.string().uuid(),
      status: absenEnum,
      catatan: z.string().max(200).optional().nullable(),
    })
  ).min(1),
});

export const presensiIbadahSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z.array(
    z.object({
      santri_id: z.string().uuid(),
      subuh: z.boolean(),
      dzuhur: z.boolean(),
      ashar: z.boolean(),
      maghrib: z.boolean(),
      isya: z.boolean(),
      tahajud: z.boolean(),
      dhuha: z.boolean(),
      catatan: z.string().max(200).optional().nullable(),
    })
  ).min(1),
});

export const presensiTidurSchema = z.object({
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  records: z.array(
    z.object({
      santri_id: z.string().uuid(),
      kamar: z.string().trim().min(1).max(80),
      status: tidurEnum,
      catatan: z.string().max(200).optional().nullable(),
    })
  ).min(1),
});

export const kasusCreateSchema = z.object({
  santri_id: z.string().uuid(),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  kategori: z.string().trim().min(2).max(80),
  kronologi: z.string().trim().min(5).max(500),
  poin: z.coerce.number().int().min(0).max(500),
  sanksi: z.string().trim().min(2).max(200),
  tindak_lanjut: z.string().trim().max(300).optional().nullable(),
  status_pembinaan: z.enum(['PROSES', 'SELESAI']).default('PROSES'),
});

export const izinPulangSchema = z.object({
  santri_id: z.string().uuid(),
  tanggal_keluar: z.string().min(10),
  alasan: z.string().trim().min(3).max(300),
  batas_kembali: z.string().min(10),
});

export const eRaporSaveSchema = z.object({
  santri_id: z.string().uuid(),
  tahun_ajaran: z.string().trim().min(4).max(20),
  semester: z.enum(['Ganjil', 'Genap']),
  jenjang: jenjangEnum,
  nilai_mapel: z.array(
    z.object({
      mapel: z.string().trim().min(2).max(80),
      kkm: z.coerce.number().int().min(0).max(100),
      nilai: z.coerce.number().int().min(0).max(100),
    })
  ).min(1),
  nilai_mengaji: z.coerce.number().int().min(0).max(100),
  capaian_hafalan: z.string().trim().max(300),
  nilai_sikap: z.string().trim().min(2).max(60),
  catatan_wali_kelas: z.string().trim().max(500),
  status_publikasi: z.enum(['DRAFT', 'DITERBITKAN']).default('DITERBITKAN'),
});

export const agendaCreateSchema = z.object({
  judul: z.string().trim().min(3).max(150),
  deskripsi: z.string().trim().min(5).max(600),
  kategori: z.enum(['PESANTREN', 'KELAS', 'EKSTRAKURIKULER', 'LIBUR']),
  jenjang_target: z.string().trim().min(2).max(50).default('SEMUA'),
  tanggal_mulai: z.string().min(10),
  tanggal_selesai: z.string().optional().nullable(),
  lokasi: z.string().trim().min(2).max(150),
  is_publik: z.boolean().default(true),
  lampiran_url: z.string().max(600).optional().nullable(),
  lampiran_nama: z.string().max(180).optional().nullable(),
  lampiran_mime: z.string().max(140).optional().nullable(),
});

export const jadwalMengajarSchema = z.object({
  guru_id: z.string().uuid(),
  kelas_id: z.string().uuid(),
  jenjang: jenjangEnum,
  hari: z.enum(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad']),
  jam_mulai: z.string().trim().min(4).max(10),
  jam_selesai: z.string().trim().min(4).max(10),
  mata_pelajaran: z.string().trim().min(2).max(120),
  ruangan: z.string().trim().min(2).max(80).default('Ruang Kelas Utama'),
  tahun_ajaran: z.string().trim().min(4).max(20).default('2026/2027'),
});

export const kelasMengajiSchema = z.object({
  nama_kelas: z.string().trim().min(2).max(80),
  jenjang: jenjangEnum,
  kapasitas: z.coerce.number().int().min(1).max(100).default(25),
});

export const qrisGenerateSchema = z.object({
  mode: z.enum(['KUNJUNGAN_WALI', 'KEDATANGAN_LIBUR']),
  periode_libur_id: z.string().uuid().optional().nullable(),
});

export const qrisScanSchema = z.object({
  session_token: z.string().optional(),
  mode: z.enum(['KUNJUNGAN_WALI', 'KEDATANGAN_LIBUR']),
  nis: z.string().trim().min(3).max(40),
  nama_pengunjung: z.string().trim().max(120).optional(),
  hubungan: z.string().trim().max(60).optional(),
  aksi_darurat_guru: z.boolean().default(false),
  catatan_darurat: z.string().trim().max(200).optional(),
});

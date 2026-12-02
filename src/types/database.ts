export type UserRole = 'ADMIN' | 'GURU' | 'WALI';
export type Jenjang = 'TK' | 'TPA' | 'SMP' | 'SMA';
export type StatusMukim = 'MUKIM' | 'NON_MUKIM';
export type StatusAktifSantri = 'AKTIF' | 'ALUMNI' | 'KELUAR';
export type PsbStatus = 'MENUNGGU' | 'TERVERIFIKASI' | 'DITERIMA' | 'DITOLAK';
export type TagihanJenis = 'SPP' | 'UANG_MAKAN' | 'SERAGAM' | 'UANG_GEDUNG' | 'LAINNYA';
export type TagihanStatus = 'BELUM_BAYAR' | 'MENUNGGU_PEMBAYARAN' | 'LUNAS';
export type AbsenStatus = 'HADIR' | 'SAKIT' | 'IZIN' | 'ALPA';
export type TidurStatus = 'ADA_DI_KAMAR' | 'SAKIT_UKS' | 'IZIN_PULANG' | 'TANPA_KETERANGAN';
export type IzinStatus = 'IZIN_AKTIF' | 'SUDAH_KEMBALI' | 'TERLAMBAT';
export type QrisMode = 'KUNJUNGAN_WALI' | 'KEDATANGAN_LIBUR';
export type KunjunganStatus =
  | 'SEDANG_BERKUNJUNG'
  | 'MENJELANG_BATAS'
  | 'LEWAT_BATAS'
  | 'SELESAI'
  | 'SELESAI_TERLAMBAT';

export interface Profile {
  id: string;
  email: string;
  nama_lengkap: string;
  role: UserRole;
  no_hp: string | null;
  nip_nik: string | null;
  created_at: string;
}

export interface HeroSlide {
  titlePrefix: string;
  titleGold: string;
  subtitle: string;
  image: string;
}

export interface LandingSections {
  welcome_label?: string;
  welcome_image_url?: string;
  academics_subtitle?: string;
  academics_title?: string;
  holistic_title?: string;
  holistic_subtitle?: string;
  facilities_title?: string;
  cta_title?: string;
  cta_subtitle?: string;
}

export interface PengaturanPesantren {
  id: number;
  nama_pesantren: string;
  nama_yayasan: string;
  tagline: string;
  alamat: string;
  telepon: string;
  whatsapp_admin: string;
  email: string;
  website: string;
  maps_embed_url: string;
  maps_direct_url: string;
  tahun_ajaran_aktif: string;
  semester_aktif: 'Ganjil' | 'Genap';
  tahun_berdiri: number;
  ketua_yayasan: string;
  pimpinan_pesantren: string;
  logo_url?: string | null;
  hero_typing_texts?: string[];
  hero_slides?: HeroSlide[];
  landing_sections?: LandingSections;
}

export interface Kelas {
  id: string;
  nama_kelas: string;
  jenjang: Jenjang;
  jenis: 'FORMAL' | 'MENGAJI' | 'ASRAMA';
  wali_kelas_id: string | null;
  kapasitas: number;
}

export interface JadwalMengajar {
  id: string;
  guru_id: string;
  kelas_id: string;
  jenjang: Jenjang;
  hari: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' | 'Ahad';
  jam_mulai: string;
  jam_selesai: string;
  mata_pelajaran: string;
  ruangan: string;
  tahun_ajaran: string;
  guru?: { nama_lengkap: string; email?: string } | null;
  kelas?: { nama_kelas: string; jenjang: Jenjang; jenis: string } | null;
}

export interface Santri {
  id: string;
  nis: string;
  nama_lengkap: string;
  jenis_kelamin: 'L' | 'P';
  tanggal_lahir: string | null;
  jenjang: Jenjang;
  kelas_formal_id: string | null;
  kelas_mengaji: string;
  kelas_mengaji_id?: string | null;
  kamar_asrama: string | null;
  status_mukim: StatusMukim;
  status_aktif: StatusAktifSantri;
  tahun_masuk: number;
  tahun_keluar_lulus: number | null;
  jenjang_asal_alumni: Jenjang | null;
  publikasikan_alumni: boolean;
  wali_id: string | null;
  nama_wali: string;
  no_hp_wali: string;
  alamat: string | null;
  kelas?: { nama_kelas: string } | null;
}

export interface PsbPendaftaran {
  id: string;
  no_registrasi: string;
  nama_calon: string;
  jenis_kelamin: 'L' | 'P';
  tanggal_lahir: string;
  jenjang_tujuan: Jenjang;
  pilihan_mukim: StatusMukim;
  nama_wali: string;
  no_hp_wali: string;
  email_wali: string;
  alamat: string;
  asal_sekolah: string | null;
  berkas_kk_url: string | null;
  berkas_akta_url: string | null;
  berkas_ijazah_url: string | null;
  status_verifikasi: PsbStatus;
  catatan_admin: string | null;
  santri_id: string | null;
  created_at: string;
}

export interface TagihanSpp {
  id: string;
  kode_tagihan: string;
  santri_id: string;
  jenis_tagihan: TagihanJenis;
  judul_tagihan: string;
  bulan: number | null;
  tahun: number;
  nominal: number;
  status: TagihanStatus;
  tanggal_bayar: string | null;
  metode_bayar: string | null;
  no_kuitansi: string | null;
  payment_ref: string | null;
  created_at: string;
  santri?: {
    nis: string;
    nama_lengkap: string;
    jenjang: Jenjang;
    status_mukim: StatusMukim;
    nama_wali: string;
  } | null;
}

export interface NilaiMapelItem {
  mapel: string;
  kkm: number;
  nilai: number;
  predikat: 'A' | 'B' | 'C' | 'D';
}

export interface ERapor {
  id: string;
  kode_rapor: string;
  santri_id: string;
  tahun_ajaran: string;
  semester: 'Ganjil' | 'Genap';
  jenjang: Jenjang;
  nilai_mapel: NilaiMapelItem[];
  nilai_mengaji: number;
  predikat_mengaji: string;
  capaian_hafalan: string;
  nilai_sikap: string;
  catatan_wali_kelas: string;
  rata_rata: number;
  predikat_akhir: string;
  status_publikasi: 'DRAFT' | 'DITERBITKAN';
  updated_at: string;
  absen_summary?: { sakit: number; izin: number; alpa: number };
  santri?: {
    nis: string;
    nama_lengkap: string;
    jenjang: Jenjang;
    nama_wali: string;
    kelas_mengaji: string;
    kelas?: { nama_kelas: string } | null;
  } | null;
}

export interface KunjunganWali {
  id: string;
  kode_kunjungan: string;
  santri_id: string;
  wali_id: string | null;
  nama_pengunjung: string;
  hubungan: string;
  jam_masuk: string;
  batas_waktu: string;
  jam_pulang: string | null;
  durasi_menit: number | null;
  status: KunjunganStatus;
  reminder_count: number;
  last_reminder_at: string | null;
  metode_scan: 'QRIS' | 'DARURAT_GURU';
  catatan_darurat: string | null;
  santri?: {
    nis: string;
    nama_lengkap: string;
    jenjang: Jenjang;
    kamar_asrama: string | null;
    no_hp_wali: string;
    nama_wali: string;
  } | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

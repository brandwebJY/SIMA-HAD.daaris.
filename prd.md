# PRD — SIMA'HAD (Multi-Jenjang): Sistem Informasi Manajemen & Akademik Pesantren Terpadu

---
## ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi**: **SIMA'HAD (Multi-Jenjang)** — *Sistem Informasi Manajemen & Akademik Pesantren Terpadu*.
- **Masalah yang Diselesaikan**:
  Pesantren multi-jenjang (**TK, TPA, SMP, SMA**, plus program **Tahfidz & Asrama**) membutuhkan satu sistem terintegrasi untuk mengelola:
  1. Publikasi profil pesantren, pendaftaran santri baru (PSB Online), direktori alumni lintas jenjang, galeri, agenda, dan lokasi peta.
  2. Administrasi santri (Mukim vs Non-Mukim), alumni otomatis/manual, perizinan pulang, keuangan & penagihan otomatis (`LUNAS` via webhook/simulasi payment gateway), serta rekapitulasi PDF/Excel.
  3. Operasional harian Guru/Ustadz/Musyrif (presensi formal TK–SMA, absensi mengaji jilid/kitab & umum, mutaba'ah ibadah 5 waktu + sunnah, absen tidur asrama khusus mukim, kasus kedisiplinan, dan E-Rapor A4).
  4. Kontrol gerbang berbasis **QRIS berotasi** untuk **Kunjungan Wali** (batas 1 jam, peringatan menjelang habis, notifikasi berulang tiap 10 menit jika belum scan pulang) dan **Kedatangan Santri Setelah Libur** (otomatis `Tepat Waktu` / `Terlambat`).
  5. Portal khusus **Wali Santri** untuk memantau anak mereka sendiri secara real-time dengan isolasi data ketat (RLS + RBAC).

---

### 2. Peran Pengguna (Multi-Role RBAC)
| Role | Kode Role | Jalur Akses Utama | Kewenangan Inti |
| :--- | :--- | :--- | :--- |
| **Publik / Calon Wali** | *Guest* | `/` , `/psb`, `/alumni`, `/galeri`, `/agenda` | Lihat profil pesantren, daftar PSB Online + upload berkas + cek status registrasi, lihat rekap alumni publik, galeri, agenda, Google Maps, dan login. |
| **Admin / TU / Bendahara** | `ADMIN` | `/admin/*`, `/qris` | Akses penuh manajemen master data, verifikasi & terima PSB, manajemen alumni, tagihan & kas, validasi izin pulang, agenda tahunan, pengaturan profil yayasan, rekap PDF/Excel, monitor & tampilkan QRIS. |
| **Guru / Ustadz / Musyrif** | `GURU` | `/guru/*`, `/qris` | Input presensi formal (TK/TPA/SMP/SMA), absensi mengaji, mutaba'ah ibadah, absen tidur asrama, input kasus kedisiplinan, update agenda kelas, input nilai & cetak E-Rapor A4, tampilkan & input darurat QRIS. |
| **Wali Santri** | `WALI` | `/wali/*`, `/qris/scan` | Hanya membaca data anak yang tertaut (`wali_id = auth.uid()`), bayar tagihan (simulasi QRIS/VA -> `LUNAS`) + unduh kuitansi PDF, pantau presensi/ibadah/tidur/kasus/izin pulang, lihat & unduh PDF E-Rapor, scan QRIS kunjungan & lihat riwayat kunjungan. |

> **Aturan Anti-Privilege Escalation**:
> - Setiap pendaftaran akun baru secara otomatis diberi role default `WALI`.
> - Perubahan role hanya dapat dilakukan oleh `ADMIN` melalui endpoint server terproteksi (memverifikasi `ADMIN` di middleware, server action/API route, dan RLS).

---

### 3. Arsitektur & Lingkungan Kerja
- **Framework Full-Stack**: Next.js 15 (App Router) + TypeScript + Tailwind CSS + Shadcn UI + Lucide Icons.
- **Database, Auth, Storage & RLS**: Supabase (PostgreSQL + Supabase Auth + Row Level Security + Supabase Storage bucket `psb-documents` & `galeri-media`).
- **Hosting & Deployment**: GitHub + Vercel (konfigurasi `next build` bersih, Environment Variables aman di server).
- **Validasi & Keamanan**:
  - `zod` untuk validasi seluruh payload API & Server Actions.
  - Security Headers di `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, dan `Content-Security-Policy` yang mengizinkan domain Supabase dan Google Maps Embed).
  - `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_WEBHOOK_SECRET`, dan `QRIS_SIGNING_SECRET` murni berada di sisi server (tanpa prefix `NEXT_PUBLIC_`).
  - Lapisan otorisasi 3 tingkat: `middleware.ts` -> Server Handler (`/api/*` & Server Components) -> Supabase RLS.
- **PDF & Export**:
  - **E-Rapor A4 & Kuitansi Pembayaran Resmi**: Halaman pratinjau cetak A4 (`@media print` presisi) + unduh PDF langsung via `jspdf` / `html-to-canvas` atau generator PDF server/klien terstruktur agar bebas error di Vercel Serverless.
  - **Export Excel (.xlsx) & CSV**: Menggunakan library `xlsx` (SheetJS) dan formatter CSV UTF-8 BOM dari hasil query backend.
- **Payment Gateway Architecture**:
  - Arsitektur adapter siap Midtrans / Xendit (`/api/payments/create` & `/api/webhooks/payment`).
  - Verifikasi signature HMAC SHA-256 / token webhook, pengecekan `idempotency_key` / `webhook_event_id` agar pemanggilan berulang aman, serta update atomik status tagihan menjadi `LUNAS` + `tanggal_bayar` + nomor kuitansi otomatis.

---

### 4. Alur Kerja Aplikasi
1. **Alur PSB Online -> Santri Aktif**:
   - Calon wali mengisi form PSB (`/psb`), memilih jenjang (`TK` / `TPA` / `SMP` / `SMA`) & status (`MUKIM` / `NON_MUKIM`), mengunggah berkas (`PDF`/`JPG`/`PNG`, maks 2MB) via endpoint upload tervalidasi ke Supabase Storage, mendapatkan Nomor Registrasi otomatis (`PSB-YYYYMM-XXX`), dan dapat memantau status di tab **Cek Status Pendaftaran**.
   - Admin di `/admin/psb` memverifikasi berkas lalu menekan **"Terima Santri"**: transaksi server membuat data di tabel `santri` dengan `NIS` sekuensial otomatis (`NIS-YYYYMM-XXX`), menautkan akun wali jika ada, dan mengubah status pendaftar menjadi `DITERIMA`.
2. **Alur Alumni Lintas Jenjang (TK, TPA, SMP, SMA)**:
   - Saat Admin mengubah status santri menjadi `ALUMNI` (lulus/keluar), sistem otomatis mencatat `status_aktif = 'ALUMNI'`, `jenjang_asal`, dan `tahun_keluar_lulus`, sekaligus memasukkannya ke rekap direktori alumni (dengan flag `publikasikan_alumni` untuk kontrol privasi di halaman publik `/alumni`).
3. **Alur Keuangan & Pembayaran Otomatis**:
   - Admin membuat tagihan massal/individu (untuk `MUKIM`: `SPP` + `UANG_MAKAN` + opsional `SERAGAM`/`GEDUNG`; untuk `NON_MUKIM`: `SPP` + opsional `SERAGAM`/`GEDUNG`).
   - Wali di `/wali/keuangan` mengklik **"Bayar Sekarang"** -> memilih metode simulasi QRIS / Virtual Account -> memicu endpoint pembayaran/webhook simulasi dengan signature valid -> status langsung berubah menjadi `LUNAS` beserta `tanggal_bayar` dan nomor kuitansi `KWT-YYYYMM-XXX`, lalu Wali dapat mencetak/mengunduh **Kuitansi PDF A4**.
4. **Alur Presensi QRIS Dua Mode Terpisah**:
   - **Layar Host (`/qris`)** dibuka oleh Guru/Admin di HP/Laptop: memilih Mode 1 (`KUNJUNGAN_WALI`) atau Mode 2 (`KEDATANGAN_LIBUR`). Server menghasilkan `session_token` berotasi (berlaku singkat, misal 60–120 detik, ditandatangani HMAC) dan menampilkannya sebagai QR Code.
   - **Mode 1 — Kunjungan Wali**:
     - Wali scan QR dari kamera HP (`/qris/scan`) atau Guru/Admin melakukan input darurat berbasis NIS santri + alasan darurat -> Server memvalidasi `session_token` & `mode === 'KUNJUNGAN_WALI'`.
     - Jika belum ada kunjungan aktif hari ini: mencatat `jam_masuk = NOW()` (waktu server), `batas_waktu = NOW() + 60 menit`, status `SEDANG_BERKUNJUNG`.
     - Jika sudah ada kunjungan aktif: mencatat `jam_pulang = NOW()`, menghitung `durasi_menit` di server, dan mengubah status menjadi `SELESAI` (atau `SELESAI_TERLAMBAT` jika melewati 1 jam).
     - **Pengingat 1 Jam & Tiap 10 Menit**: Cron/polling terproteksi di `/admin`, `/guru`, dan `/wali` mengevaluasi di server:
       - Menit ke-50 s/d 59 (`<= 10 menit` sebelum batas): memunculkan status & notifikasi peringatan `MENJELANG_BATAS`.
       - Lewat menit ke-60 (`NOW() > batas_waktu` dan `jam_pulang IS NULL`): status menjadi `LEWAT_BATAS`; server menghitung `floor((NOW() - batas_waktu) / 10 menit)` untuk memperbarui `reminder_count` dan mencatat `last_reminder_at` setiap kelipatan 10 menit, memicu alarm/toast audio-visual di layar serta menyediakan tombol cepat **"Kirim Pengingat WhatsApp"** ke nomor wali.
   - **Mode 2 — Kedatangan Santri Setelah Libur**:
     - Santri/Wali scan QR Mode 2 (atau input cepat NIS oleh Guru/Admin saat darurat) -> Server memvalidasi `session_token` & `mode === 'KEDATANGAN_LIBUR'` serta `periode_libur` aktif -> mencatat `waktu_datang = NOW()` di server -> otomatis membandingkan dengan `batas_kembali` periode libur untuk menetapkan status `TEPAT_WAKTU` atau `TERLAMBAT` (+ `selisih_menit`).
5. **Alur Guru & E-Rapor**:
   - Guru menginput presensi formal (TK/TPA/SMP/SMA), mengaji (jilid/kitab & umum), mutaba'ah ibadah (5 waktu + Tahajud & Dhuha), absen tidur malam (otomatis memfilter/menandai santri `MUKIM`), dan kasus kedisiplinan.
   - Guru menginput nilai E-Rapor (`0–100`, predikat otomatis `A/B/C/D`, nilai mengaji/hafalan, sikap, catatan wali kelas) -> pratinjau format resmi **A4** -> **Print / Download PDF** (juga dapat diunduh Wali untuk anaknya sendiri).

---

### 5. Desain Basis Data (PostgreSQL / Supabase + RLS)
Seluruh tabel mengaktifkan `ENABLE ROW LEVEL SECURITY`:

1. `profiles` (`id` UUID PK ref `auth.users`, `email`, `nama_lengkap`, `role` ENUM `ADMIN`/`GURU`/`WALI`, `no_hp`, `nip_nik`, `created_at`).
2. `pengaturan_pesantren` (`id` INT PK, `nama_pesantren`, `nama_yayasan`, `alamat`, `telepon`, `email`, `website`, `maps_embed_url`, `maps_direct_url`, `tahun_ajaran_aktif`, `semester_aktif`, `ketua_yayasan`, `pimpinan_pesantren`, `updated_at`).
3. `tahun_ajaran` (`id` UUID PK, `nama`, `semester`, `is_aktif`, `created_at`).
4. `kelas` (`id` UUID PK, `nama_kelas`, `jenjang` ENUM `TK`/`TPA`/`SMP`/`SMA`, `jenis` ENUM `FORMAL`/`MENGAJI`/`ASRAMA`, `wali_kelas_id` UUID ref `profiles`, `kapasitas`, `created_at`).
5. `santri` (`id` UUID PK, `nis` TEXT UNIQUE, `nama_lengkap`, `jenis_kelamin`, `tanggal_lahir`, `jenjang` ENUM `TK`/`TPA`/`SMP`/`SMA`, `kelas_formal_id` UUID, `kelas_mengaji`, `kamar_asrama`, `status_mukim` ENUM `MUKIM`/`NON_MUKIM`, `status_aktif` ENUM `AKTIF`/`ALUMNI`/`KELUAR`, `tahun_masuk`, `tahun_keluar_lulus` INT, `jenjang_asal_alumni` ENUM `TK`/`TPA`/`SMP`/`SMA`, `publikasikan_alumni` BOOLEAN DEFAULT true, `wali_id` UUID ref `profiles`, `nama_wali`, `no_hp_wali`, `created_at`, `updated_at`).
6. `psb_pendaftaran` (`id` UUID PK, `no_registrasi` TEXT UNIQUE, `nama_calon`, `jenis_kelamin`, `tanggal_lahir`, `jenjang_tujuan` ENUM `TK`/`TPA`/`SMP`/`SMA`, `pilihan_mukim` ENUM `MUKIM`/`NON_MUKIM`, `nama_wali`, `no_hp_wali`, `email_wali`, `alamat`, `berkas_kk_url`, `berkas_akta_url`, `berkas_ijazah_url`, `status_verifikasi` ENUM `MENUNGGU`/`TERVERIFIKASI`/`DITERIMA`/`DITOLAK`, `catatan_admin`, `santri_id` UUID, `created_at`, `updated_at`).
7. `tagihan_spp` (`id` UUID PK, `kode_tagihan` TEXT UNIQUE, `santri_id` UUID ref `santri`, `jenis_tagihan` ENUM `SPP`/`UANG_MAKAN`/`SERAGAM`/`UANG_GEDUNG`/`LAINNYA`, `bulan` INT, `tahun` INT, `nominal` BIGINT, `status` ENUM `BELUM_BAYAR`/`MENUNGGU_PEMBAYARAN`/`LUNAS`, `tanggal_bayar` TIMESTAMPTZ, `metode_bayar`, `no_kuitansi` TEXT UNIQUE, `payment_ref` TEXT, `created_at`).
8. `kas_pesantren` (`id` UUID PK, `kode_transaksi` TEXT UNIQUE, `tanggal` DATE, `jenis` ENUM `MASUK`/`KELUAR`, `kategori`, `nominal` BIGINT, `keterangan`, `tagihan_id` UUID, `dibuat_oleh` UUID, `created_at`).
9. `payment_webhook_logs` (`id` UUID PK, `idempotency_key` TEXT UNIQUE, `tagihan_id` UUID, `provider`, `payload` JSONB, `status_proses`, `processed_at`).
10. `presensi_sekolah` (`id` UUID PK, `santri_id` UUID, `tanggal` DATE, `jenjang`, `kelas_id` UUID, `mata_pelajaran`, `status` ENUM `HADIR`/`SAKIT`/`IZIN`/`ALPA`, `keterangan`, `dicatat_oleh` UUID, `created_at`).
11. `presensi_mengaji` (`id` UUID PK, `santri_id` UUID, `tanggal` DATE, `kategori` ENUM `KELAS_JILID_KITAB`/`UMUM`, `materi_jilid_kitab`, `status` ENUM `HADIR`/`SAKIT`/`IZIN`/`ALPA`, `catatan`, `dicatat_oleh` UUID, `created_at`).
12. `presensi_ibadah` (`id` UUID PK, `santri_id` UUID, `tanggal` DATE, `subuh` BOOLEAN, `dzuhur` BOOLEAN, `ashar` BOOLEAN, `maghrib` BOOLEAN, `isya` BOOLEAN, `tahajud` BOOLEAN, `dhuha` BOOLEAN, `catatan`, `dicatat_oleh` UUID, `created_at`, UNIQUE(`santri_id`, `tanggal`)).
13. `presensi_tidur` (`id` UUID PK, `santri_id` UUID, `tanggal` DATE, `kamar`, `status` ENUM `ADA_DI_KAMAR`/`SAKIT_UKS`/`IZIN_PULANG`/`TANPA_KETERANGAN`, `catatan`, `dicatat_oleh` UUID, `created_at`, UNIQUE(`santri_id`, `tanggal`)).
14. `kasus_santri` (`id` UUID PK, `kode_kasus` TEXT UNIQUE, `santri_id` UUID, `tanggal` DATE, `kategori`, `kronologi`, `poin` INT, `sanksi`, `tindak_lanjut`, `status_pembinaan` ENUM `PROSES`/`SELESAI`, `dicatat_oleh` UUID, `created_at`).
15. `izin_pulang` (`id` UUID PK, `kode_izin` TEXT UNIQUE, `santri_id` UUID, `tanggal_keluar` TIMESTAMPTZ, `alasan`, `batas_kembali` TIMESTAMPTZ, `tanggal_kembali_aktual` TIMESTAMPTZ, `status` ENUM `IZIN_AKTIF`/`SUDAH_KEMBALI`/`TERLAMBAT`, `disetujui_oleh` UUID, `created_at`).
16. `e_rapor` (`id` UUID PK, `kode_rapor` TEXT UNIQUE, `santri_id` UUID, `tahun_ajaran`, `semester`, `jenjang`, `nilai_mapel` JSONB, `nilai_mengaji` INT, `predikat_mengaji`, `capaian_hafalan`, `nilai_sikap`, `catatan_wali_kelas`, `rata_rata` NUMERIC(5,2), `predikat_akhir`, `status_publikasi` ENUM `DRAFT`/`DITERBITKAN`, `wali_kelas_id` UUID, `updated_at`, UNIQUE(`santri_id`, `tahun_ajaran`, `semester`)).
17. `agenda_kegiatan` (`id` UUID PK, `judul`, `deskripsi`, `kategori` ENUM `PESANTREN`/`KELAS`/`EKSTRAKURIKULER`/`LIBUR`, `jenjang_target`, `tanggal_mulai` TIMESTAMPTZ, `tanggal_selesai` TIMESTAMPTZ, `lokasi`, `is_publik` BOOLEAN, `dibuat_oleh` UUID, `created_at`).
18. `galeri_kegiatan` (`id` UUID PK, `judul`, `ringkasan`, `konten`, `gambar_url`, `kategori`, `tanggal_kegiatan` DATE, `is_publik` BOOLEAN, `dibuat_oleh` UUID, `created_at`).
19. `qris_sessions` (`id` UUID PK, `session_token` TEXT UNIQUE, `mode` ENUM `KUNJUNGAN_WALI`/`KEDATANGAN_LIBUR`, `periode_libur_id` UUID, `created_by` UUID, `expires_at` TIMESTAMPTZ, `is_active` BOOLEAN, `created_at`).
20. `kunjungan_wali` (`id` UUID PK, `kode_kunjungan` TEXT UNIQUE, `santri_id` UUID, `wali_id` UUID, `nama_pengunjung`, `hubungan`, `jam_masuk` TIMESTAMPTZ, `batas_waktu` TIMESTAMPTZ, `jam_pulang` TIMESTAMPTZ, `durasi_menit` INT, `status` ENUM `SEDANG_BERKUNJUNG`/`MENJELANG_BATAS`/`LEWAT_BATAS`/`SELESAI`/`SELESAI_TERLAMBAT`, `reminder_count` INT DEFAULT 0, `last_reminder_at` TIMESTAMPTZ, `metode_scan` ENUM `QRIS`/`DARURAT_GURU`, `catatan_darurat`, `verified_by` UUID, `created_at`).
21. `periode_libur` (`id` UUID PK, `nama_libur`, `tanggal_mulai` TIMESTAMPTZ, `batas_kembali` TIMESTAMPTZ, `is_aktif` BOOLEAN, `created_by` UUID, `created_at`).
22. `kedatangan_libur` (`id` UUID PK, `kode_kedatangan` TEXT UNIQUE, `periode_libur_id` UUID, `santri_id` UUID, `waktu_datang` TIMESTAMPTZ, `status` ENUM `TEPAT_WAKTU`/`TERLAMBAT`, `selisih_menit` INT, `metode_scan` ENUM `QRIS`/`DARURAT_GURU`, `catatan`, `verified_by` UUID, `created_at`, UNIQUE(`periode_libur_id`, `santri_id`)).

---

### 6. Aturan Validasi & Logika Khusus
1. **Penomoran Sekuensial Unik Otomatis (Anti-Tabrakan)**:
   - Format `PREFIX-YYYYMM-XXX` (`PSB-202612-001`, `NIS-202612-001`, `INV-202612-001`, `KWT-202612-001`, `RPR-202612-001`, `KNJ-202612-001`, `KDL-202612-001`, `IZN-202612-001`, `KSS-202612-001`, `KAS-202612-001`).
   - Dihitung di server PostgreSQL via fungsi `generate_sequential_code(prefix, table, column)` dengan `pg_advisory_xact_lock` dan `MAX + 1` (bukan `COUNT + 1`).
2. **Search, Filter & Pagination Murni di Backend**:
   - Semua endpoint list (`/api/*`) wajib menerima parameter `search`, `jenjang`, `bulan`, `tahun`, `status`, `page`, `limit` dan melakukan query `ilike` + `eq` + `.range(offset, offset + limit - 1)` di Supabase PostgreSQL.
3. **Skala Penilaian E-Rapor**:
   - Semua jenjang (**TK, TPA, SMP, SMA**) menggunakan skala angka `0–100` dengan konversi predikat seragam: `A` (90–100), `B` (80–89), `C` (70–79), `D` (<70).
4. **Logika Mukim vs Non-Mukim**:
   - Generate tagihan massal otomatis menambahkan komponen `UANG_MAKAN` hanya untuk santri `MUKIM`.
   - Modul `Absensi Tidur Santri` di `/guru` hanya menampilkan daftar santri aktif dengan `status_mukim = 'MUKIM'`.
5. **Keamanan QRIS & Timer Server**:
   - `session_token` kedaluwarsa tiap 90 detik dan hanya valid untuk `mode` yang tercetak pada token.
   - `jam_masuk`, `batas_waktu` (+60 menit), `jam_pulang`, `durasi_menit`, `reminder_count` (tiap 10 menit lewat batas), dan status `TEPAT_WAKTU`/`TERLAMBAT` dihitung 100% dari `NOW()` server PostgreSQL/Node.js.
   - Jika QRIS tidak bisa discan oleh HP wali/santri, hanya akun `ADMIN` atau `GURU` terautentikasi yang dapat memakai opsi input cepat NIS dengan mencatat `metode_scan = 'DARURAT_GURU'` dan `verified_by`.
6. **Keamanan Upload Berkas PSB**:
   - Validasi ekstensi dan MIME type (`application/pdf`, `image/jpeg`, `image/png`), ukuran maks 2MB, serta nama file acak berbasis UUID (`crypto.randomUUID()`).

---

### 7. Rencana Antarmuka (Mengikuti Referensi Layout & Tema Islami Modern)
- **Palet Warna & Gaya Visual (Anti-AI Human-Crafted)**:
  - Primary: Deep Emerald Green (`#114232` / `#14532D`), Secondary: Slate (`#0F172A`, `#475569`, `#F8FAFC`), Accent: Warm Gold (`#D97706` / `#EAB308`).
  - Tipografi: `Plus Jakarta Sans` (UI & tubuh teks) + `Playfair Display` / `Merriweather` (judul hero & kop resmi A4).
  - Ikon: Lucide SVG tajam (tanpa emoji berlebihan).
- **Struktur Landing Page (Selaras 100% dengan Gambar Referensi)**:
  1. **Top Utility Bar (Deep Emerald)**: Telepon, email, alamat di kiri; tautan cepat `Alumni`, `Agenda & Galeri`, `Portal Login`, dan tombol Gold `PSB ONLINE` di kanan.
  2. **Main Navbar (White Sticky + Mobile Drawer)**: Logo perisai/kaligrafi SIMA'HAD, menu `Beranda`, `Profil`, `Jenjang`, `PSB Online`, `Alumni`, `Galeri & Agenda`, `Lokasi`.
  3. **Full-Width Hero Banner**: Judul serif elegan + subjudul + 2 CTA (`Daftar PSB Online ->` Gold, `Jelajahi Pesantren ->` Outline) + slider visual pesantren.
  4. **Floating 5-Column Highlights Bar**: Kartu putih melayang di perbatasan hero dengan 5 pilar keunggulan (TK–SMA Terpadu, Tahfidz & Kitab, Asrama Nyaman, E-Rapor Digital, Pembayaran & QRIS Pintar).
  5. **Profil & Welcome Section (2 Kolom)**: Foto kampus di kiri + profil yayasan & 4 statistik ringkas (`4 Jenjang`, `Rasio Ustadz`, `Tahun Mengabdi`, `100% Terpantau`) di kanan.
  6. **Akademik Multi-Jenjang ("Explore. Learn. Excel.")**: Kiri 4 kartu jenjang (`TK Islam`, `TPA Al-Qur'an`, `SMP Terpadu`, `SMA Pesantren`), kanan kolase foto melingkar + lencana Emerald *"Tarbiyah Terpadu: Ilmu • Iman • Akhlak"*.
  7. **Fasilitas & Program Unggulan (4 Kartu Foto + Ikon Lencana)**: Ruang Belajar Modern, Tahfidz & Kajian Kitab, Asrama & Kesehatan, Portal Digital & QRIS.
  8. **Dokumentasi Kegiatan & Agenda (Strip Galeri 5 Kolom + Daftar Agenda Publik)** & **Direktori Rekap Alumni Publik** (filter jenjang & tahun lulus).
  9. **PSB Online Interaktif + Cek Status Pendaftaran** & **Peta Lokasi Spesifik (Google Maps Embed + Tombol Petunjuk Arah)**.
  10. **Bottom Emerald CTA Banner** + **Deep Forest Green Footer** (4 kolom informatif).
- **Standar UX Dashboard (`/admin`, `/guru`, `/wali`, `/qris`)**:
  - Responsif HP & Desktop (navbar atas + overflow drawer kanan untuk mobile).
  - Kartu metrik **Grid 2–3 kolom** sejajar (anti-tumpuk vertikal).
  - Tabel responsif dengan *fluid typography* & baris rapi (tanpa teks penting terpotong ellipsis).
  - Caching memori klien + invalidasi otomatis saat mutasi + tombol "Refresh Data".

---

### 8. Kriteria Pengujian
1. **Keamanan & RBAC**:
   - Akun `WALI` mencoba mengakses `/admin`, `/guru`, `/api/admin/*`, atau data santri milik wali lain -> ditolak (`401`/`403` / 0 baris dari RLS).
   - Webhook pembayaran tanpa signature valid -> `401 Unauthorized`; webhook valid dipanggil 2x -> idempotent, saldo kas tidak ganda.
   - QRIS `session_token` mode `KUNJUNGAN_WALI` dipakai di endpoint `KEDATANGAN_LIBUR` atau token kadaluarsa -> ditolak server.
2. **Fungsional End-to-End**:
   - PSB Online -> upload berkas -> cek status -> Admin "Terima Santri" -> muncul di master Santri Aktif + NIS otomatis.
   - Admin generate tagihan -> Wali klik "Bayar Sekarang" -> otomatis `LUNAS` + tanggal bayar -> download Kuitansi PDF A4.
   - Admin/Guru ubah status santri ke `ALUMNI` -> muncul di Manajemen Alumni & Direktori Alumni Publik dengan filter jenjang/tahun.
   - Guru input nilai E-Rapor (0–100) -> pratinjau A4 & Download PDF -> Wali melihat E-Rapor anak.
   - Guru/Admin buka `/qris` -> Wali scan masuk -> timer 1 jam berjalan -> simulasi/evaluasi lewat 1 jam -> `reminder_count` naik tiap 10 menit + tombol pengingat WhatsApp muncul -> scan pulang mencatat `jam_pulang` & `durasi_menit`.
   - Export rekap bulanan/tahunan ke `.xlsx` dan `.csv` serta PDF berjalan tanpa error, dan `npm run build` (`next build`) sukses 100%.

---
## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

- **Status Arsitektur & Lingkungan Aktif**:
  - Tahap: **Implementasi v1.1 Selesai** (Next.js 15 App Router + TypeScript + Tailwind CSS + Supabase RLS + Vercel-ready).
  - Halaman & Rute Terimplementasi:
    - Publik: `/` (Landing Page dinamis dengan Hero Slider swipeable + animasi mengetik *typing*, PSB Online, Alumni, Galeri, Agenda dengan lampiran dokumen, Google Maps), `/login`, `/qris/scan`
    - Terproteksi RBAC: `/admin`, `/guru`, `/wali`, `/qris`
    - API Tervalidasi Zod & RBAC: `/api/public/landing`, `/api/psb`, `/api/psb/upload`, `/api/upload/media`, `/api/upload/dokumen`, `/api/auth/me`, `/api/admin/*`, `/api/guru/akademik`, `/api/wali/dashboard`, `/api/payments/checkout`, `/api/webhooks/payment`, `/api/qris`, `/api/qris/scan`
- **Skema Kolom Database Terkini yang Sedang Berjalan**:
  - `supabase/migrations/001_schema_rls.sql`: 22 tabel relasional + RLS aktif di seluruh tabel + helper `get_my_role()`, `is_admin()`, `is_staff()`, `is_wali_of()`, `generate_sequential_code()`, `evaluate_qris_visits()`, `get_public_alumni()`.
  - `supabase/migrations/002_revisi_fitur.sql`: Tambah `logo_url`, `hero_typing_texts`, `hero_slides`, `landing_sections` pada `pengaturan_pesantren`; `lampiran_url`, `lampiran_nama`, `lampiran_mime` pada `agenda_kegiatan`; `kelas_mengaji_id` pada `santri`; tabel baru `jadwal_mengajar` + RLS; bucket `agenda-attachments`; policy `GURU` mengelola `kelas` khusus `jenis = 'MENGAJI'`; seed kelas SMP/SMA & jadwal contoh.
  - `supabase/seed.sql` & `scripts/seed-auth.mjs`: Seeder data lengkap lintas jenjang (TK, TPA, SMP, SMA) + akun demo `admin@pesantren.com`, `guru@pesantren.com`, `wali@pesantren.com`.
- **Logika Bisnis & Formula Hitung yang Berlaku Saat Ini**:
  - Mukim vs Non-Mukim: `MUKIM` mendapat tagihan `SPP` + `UANG_MAKAN` dan masuk absen tidur malam; `NON_MUKIM` tidak masuk absen tidur malam dan bebas tagihan makan.
  - Kelas Khusus & Mengaji: Kelas formal SMP & SMA terstruktur di `kelas`; kelas `MENGAJI` (`jenis = 'MENGAJI'`) dapat ditambah, dihapus, dan diatur penempatan santrinya oleh `GURU` maupun `ADMIN` (`FORMAL`/`ASRAMA` tetap khusus `ADMIN`).
  - Editor Landing Page & Upload Tanpa URL: Admin dapat mengunggah Logo, Foto Slider Beranda, Foto Profil, dan Galeri/Artikel langsung ke Supabase Storage (`galeri-media`) tanpa menempel link URL, serta mengatur kalimat animasi *typing* Hero dan teks bagian halaman depan.
  - Agenda & Lampiran: Admin & Guru dapat mengunggah lampiran dokumen (`PDF`, `Word`, `Excel`, `PPT`, `JPG/PNG`) ke bucket `agenda-attachments` (memblokir file berbahaya).
  - E-Rapor Formal & Hak Akses Wali: Semua jenjang (`TK`, `TPA`, `SMP`, `SMA`) memakai skala `0–100` (`A` >=90, `B` >=80, `C` >=70, `D` <70) dengan kop surat formal bergaris ganda, logo pesantren, rekap ketidakhadiran, dan 3 blok tanda tangan resmi. **Khusus akun `WALI`, E-Rapor bersifat *View-Only* (hanya dapat dilihat di layar, tanpa download PDF maupun cetak)**.
  - Jadwal Mengajar Guru: Tersimpan di `jadwal_mengajar`, dikelola Admin, dan ditampilkan rapi bersama direktori nama siswa terstruktur di `/guru`.
  - Kunjungan Wali QRIS & Kedatangan Libur: Batas 60 menit + pengingat 10 menit di server, tombol WhatsApp, dan cek keterlambatan kedatangan libur.
  - Penomoran otomatis: `PREFIX-YYYYMM-XXX` menggunakan `MAX + 1` dan advisory lock di database.
- **Log Pembaruan Resmi**:
  - `[Inisialisasi]` Penyusunan PRD awal SIMA'HAD (Multi-Jenjang) berdasarkan wawancara kebutuhan & referensi desain visual.
  - `[Implementasi v1.0]` Seluruh modul Full-Stack, keamanan berlapis, ekspor PDF A4 & Excel/CSV, serta seeder Supabase selesai dibuat.
  - `[Revisi v1.1]` Penambahan kelas khusus SMP/SMA, manajemen kelas mengaji oleh Guru/Admin, upload gambar langsung tanpa URL untuk Galeri/Logo/Slider Beranda, editor Landing Page + animasi typing Beranda, upload lampiran PDF/Word/Excel pada Agenda, E-Rapor formal berlogo (Wali View-Only), serta Jadwal Mengajar & Direktori Siswa terstruktur untuk Guru.

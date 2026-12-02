# SIMA'HAD (Multi-Jenjang) — Sistem Informasi Manajemen & Akademik Pesantren Terpadu

Aplikasi Web Full-Stack berbasis **Next.js 15 (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL, Auth, RLS, Storage)** siap deploy ke **Vercel**.

---

## 1. Fitur Utama & Keamanan Siber
- **RBAC Berlapis**: `middleware.ts` + validasi role & kepemilikan di setiap Route Handler (`/api/*`) + **Row Level Security (RLS)** di semua 22 tabel PostgreSQL.
- **Anti-Privilege Escalation**: Pendaftar baru selalu mendapat role `WALI`; perubahan role hanya oleh `ADMIN`.
- **Landing Page Publik**: Profil pesantren, PSB Online + upload berkas (KK/Akta/Ijazah ke Supabase Storage), Cek Status Pendaftaran, Direktori Alumni lintas jenjang (`TK`, `TPA`, `SMP`, `SMA`), Galeri, Agenda, Google Maps Embed, dan Login Terpadu.
- **Panel Admin (`/admin`)**: Statistik lintas jenjang, Master Santri & Alumni otomatis/manual, Verifikasi & "Terima Santri" PSB, Keuangan & Generate Tagihan (`MUKIM` vs `NON_MUKIM`), Izin Pulang, Pusat Rekapitulasi (PDF A4, Excel `.xlsx`, CSV), dan Pengaturan Pesantren + Role.
- **Panel Guru (`/guru`)**: Presensi Sekolah (`TK`, `TPA`, `SMP`, `SMA`), Absensi Mengaji (Kelas/Jilid/Kitab & Umum), Mutaba'ah Ibadah (5 Waktu + Tahajud & Dhuha), Absensi Tidur Malam (otomatis santri Mukim), Kasus Kedisiplinan, Agenda Kelas, dan E-Rapor A4 + Download PDF.
- **Presensi QRIS (`/qris` & `/qris/scan`)**: 2 mode terpisah (*Kunjungan Wali* & *Kedatangan Libur*), token HMAC berotasi tiap 90 detik, batas kunjungan 1 jam di server + notifikasi tiap 10 menit + tombol pengingat WhatsApp.
- **Panel Wali (`/wali`)**: Pantauan anak (`wali_id = auth.uid()`), Bayar Tagihan Online simulasi webhook (`LUNAS`) + Kuitansi PDF A4, Riwayat Presensi/Ibadah/Tidur/Kasus/Izin, E-Rapor PDF A4, Agenda & Kunjungan QRIS.

---

## 2. Panduan Pemasangan & Deploy ke Vercel

### Langkah 1: Siapkan Database Supabase
1. Buat project baru di [Supabase](https://supabase.com).
2. Buka menu **SQL Editor** di Supabase Dashboard.
3. Salin dan jalankan seluruh isi file `supabase/migrations/001_schema_rls.sql`.
4. Salin dan jalankan seluruh isi file `supabase/seed.sql` untuk mengisi data awal pesantren, kelas, santri, alumni, tagihan, rapor, galeri, dan agenda.

### Langkah 2: Konfigurasi Environment Variables
1. Salin `.env.example` menjadi `.env.local` (untuk lokal) dan masukkan variabel yang sama ke **Vercel Project Settings -> Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_APP_URL` (contoh: `https://simahad-anda.vercel.app`)
   - `SUPABASE_SERVICE_ROLE_KEY` *(Server-only, JANGAN pakai `NEXT_PUBLIC_`)*
   - `PAYMENT_WEBHOOK_SECRET` *(string acak minimal 32 karakter)*
   - `QRIS_SIGNING_SECRET` *(string acak minimal 32 karakter)*

### Langkah 3: Buat Akun Demo Auth (`admin@pesantren.com`, `guru@pesantren.com`, `wali@pesantren.com`)
Setelah Node.js (v20+) terpasang:
```bash
npm install
npm run seed:auth
```
Password default akun demo (dapat diubah via env sebelum menjalankan `seed:auth`):
- **Admin**: `admin@pesantren.com` / `SimahadAdmin2026!`
- **Guru**: `guru@pesantren.com` / `SimahadGuru2026!`
- **Wali**: `wali@pesantren.com` / `SimahadWali2026!`

### Langkah 4: Jalankan Lokal atau Deploy Vercel
```bash
npm run build
npm run start
```
Untuk deploy ke **Vercel**: push repositori ke GitHub (pastikan `.env.local` tidak ikut ter-commit karena sudah di `.gitignore`), import di Vercel, isi Environment Variables, dan klik **Deploy**.

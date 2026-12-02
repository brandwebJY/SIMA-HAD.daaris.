-- ============================================================================
-- SIMA'HAD (Multi-Jenjang) — Complete Relational Schema, RLS & Security Functions
-- Target: Supabase PostgreSQL
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ENUM TYPES (Idempotent creation)
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'GURU', 'WALI');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE jenjang_type AS ENUM ('TK', 'TPA', 'SMP', 'SMA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE mukim_type AS ENUM ('MUKIM', 'NON_MUKIM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE santri_status_type AS ENUM ('AKTIF', 'ALUMNI', 'KELUAR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE psb_status_type AS ENUM ('MENUNGGU', 'TERVERIFIKASI', 'DITERIMA', 'DITOLAK');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tagihan_jenis_type AS ENUM ('SPP', 'UANG_MAKAN', 'SERAGAM', 'UANG_GEDUNG', 'LAINNYA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tagihan_status_type AS ENUM ('BELUM_BAYAR', 'MENUNGGU_PEMBAYARAN', 'LUNAS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE absen_status_type AS ENUM ('HADIR', 'SAKIT', 'IZIN', 'ALPA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE tidur_status_type AS ENUM ('ADA_DI_KAMAR', 'SAKIT_UKS', 'IZIN_PULANG', 'TANPA_KETERANGAN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE izin_status_type AS ENUM ('IZIN_AKTIF', 'SUDAH_KEMBALI', 'TERLAMBAT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE qris_mode_type AS ENUM ('KUNJUNGAN_WALI', 'KEDATANGAN_LIBUR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE kunjungan_status_type AS ENUM (
    'SEDANG_BERKUNJUNG',
    'MENJELANG_BATAS',
    'LEWAT_BATAS',
    'SELESAI',
    'SELESAI_TERLAMBAT'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. TABLES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  nama_lengkap TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'WALI',
  no_hp TEXT,
  nip_nik TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pengaturan_pesantren (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nama_pesantren TEXT NOT NULL DEFAULT 'Pondok Pesantren Terpadu SIMA''HAD',
  nama_yayasan TEXT NOT NULL DEFAULT 'Yayasan Pendidikan Islam Al-Hikmah Terpadu',
  tagline TEXT NOT NULL DEFAULT 'Mencetak Generasi Qur''ani, Berakhlak Mulia & Unggul dalam Prestasi',
  alamat TEXT NOT NULL DEFAULT 'Jl. Pesantren Terpadu No. 99, Kec. Sukamaju, Kab. Bogor, Jawa Barat 16810',
  telepon TEXT NOT NULL DEFAULT '+62 21-8790-1234',
  whatsapp_admin TEXT NOT NULL DEFAULT '6281234567890',
  email TEXT NOT NULL DEFAULT 'info@simahad.sch.id',
  website TEXT NOT NULL DEFAULT 'https://simahad.sch.id',
  maps_embed_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps?q=-6.597147,106.806039&z=15&output=embed',
  maps_direct_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/search/?api=1&query=-6.597147,106.806039',
  tahun_ajaran_aktif TEXT NOT NULL DEFAULT '2026/2027',
  semester_aktif TEXT NOT NULL DEFAULT 'Ganjil',
  tahun_berdiri INTEGER NOT NULL DEFAULT 2005,
  ketua_yayasan TEXT NOT NULL DEFAULT 'KH. Ahmad Fauzan, Lc., M.A.',
  pimpinan_pesantren TEXT NOT NULL DEFAULT 'Ustadz H. Muhammad Ridwan, M.Pd.I',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tahun_ajaran (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  semester TEXT NOT NULL CHECK (semester IN ('Ganjil', 'Genap')),
  is_aktif BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(nama, semester)
);

CREATE TABLE IF NOT EXISTS public.kelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_kelas TEXT NOT NULL,
  jenjang jenjang_type NOT NULL,
  jenis TEXT NOT NULL DEFAULT 'FORMAL' CHECK (jenis IN ('FORMAL', 'MENGAJI', 'ASRAMA')),
  wali_kelas_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  kapasitas INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.santri (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nis TEXT UNIQUE NOT NULL,
  nama_lengkap TEXT NOT NULL,
  jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  tanggal_lahir DATE,
  jenjang jenjang_type NOT NULL,
  kelas_formal_id UUID REFERENCES public.kelas(id) ON DELETE SET NULL,
  kelas_mengaji TEXT NOT NULL DEFAULT 'Jilid 1',
  kamar_asrama TEXT,
  status_mukim mukim_type NOT NULL DEFAULT 'MUKIM',
  status_aktif santri_status_type NOT NULL DEFAULT 'AKTIF',
  tahun_masuk INTEGER NOT NULL DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER,
  tahun_keluar_lulus INTEGER,
  jenjang_asal_alumni jenjang_type,
  publikasikan_alumni BOOLEAN NOT NULL DEFAULT true,
  wali_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  nama_wali TEXT NOT NULL,
  no_hp_wali TEXT NOT NULL,
  alamat TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.psb_pendaftaran (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  no_registrasi TEXT UNIQUE NOT NULL,
  nama_calon TEXT NOT NULL,
  jenis_kelamin TEXT NOT NULL CHECK (jenis_kelamin IN ('L', 'P')),
  tanggal_lahir DATE NOT NULL,
  jenjang_tujuan jenjang_type NOT NULL,
  pilihan_mukim mukim_type NOT NULL DEFAULT 'MUKIM',
  nama_wali TEXT NOT NULL,
  no_hp_wali TEXT NOT NULL,
  email_wali TEXT NOT NULL,
  alamat TEXT NOT NULL,
  asal_sekolah TEXT,
  berkas_kk_url TEXT,
  berkas_akta_url TEXT,
  berkas_ijazah_url TEXT,
  status_verifikasi psb_status_type NOT NULL DEFAULT 'MENUNGGU',
  catatan_admin TEXT,
  santri_id UUID REFERENCES public.santri(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tagihan_spp (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_tagihan TEXT UNIQUE NOT NULL,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  jenis_tagihan tagihan_jenis_type NOT NULL,
  judul_tagihan TEXT NOT NULL,
  bulan INTEGER CHECK (bulan BETWEEN 1 AND 12),
  tahun INTEGER NOT NULL,
  nominal BIGINT NOT NULL CHECK (nominal > 0),
  status tagihan_status_type NOT NULL DEFAULT 'BELUM_BAYAR',
  tanggal_bayar TIMESTAMPTZ,
  metode_bayar TEXT,
  no_kuitansi TEXT UNIQUE,
  payment_ref TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kas_pesantren (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_transaksi TEXT UNIQUE NOT NULL,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  jenis TEXT NOT NULL CHECK (jenis IN ('MASUK', 'KELUAR')),
  kategori TEXT NOT NULL,
  nominal BIGINT NOT NULL CHECK (nominal > 0),
  keterangan TEXT NOT NULL,
  tagihan_id UUID REFERENCES public.tagihan_spp(id) ON DELETE SET NULL,
  dibuat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT UNIQUE NOT NULL,
  tagihan_id UUID REFERENCES public.tagihan_spp(id) ON DELETE SET NULL,
  provider TEXT NOT NULL DEFAULT 'SIMULASI',
  payload JSONB NOT NULL,
  status_proses TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.presensi_sekolah (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  jenjang jenjang_type NOT NULL,
  kelas_id UUID REFERENCES public.kelas(id) ON DELETE SET NULL,
  mata_pelajaran TEXT NOT NULL DEFAULT 'Harian',
  status absen_status_type NOT NULL,
  keterangan TEXT,
  dicatat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(santri_id, tanggal, mata_pelajaran)
);

CREATE TABLE IF NOT EXISTS public.presensi_mengaji (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  kategori TEXT NOT NULL CHECK (kategori IN ('KELAS_JILID_KITAB', 'UMUM')),
  materi_jilid_kitab TEXT NOT NULL,
  status absen_status_type NOT NULL,
  catatan TEXT,
  dicatat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(santri_id, tanggal, kategori)
);

CREATE TABLE IF NOT EXISTS public.presensi_ibadah (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  subuh BOOLEAN NOT NULL DEFAULT false,
  dzuhur BOOLEAN NOT NULL DEFAULT false,
  ashar BOOLEAN NOT NULL DEFAULT false,
  maghrib BOOLEAN NOT NULL DEFAULT false,
  isya BOOLEAN NOT NULL DEFAULT false,
  tahajud BOOLEAN NOT NULL DEFAULT false,
  dhuha BOOLEAN NOT NULL DEFAULT false,
  catatan TEXT,
  dicatat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(santri_id, tanggal)
);

CREATE TABLE IF NOT EXISTS public.presensi_tidur (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  kamar TEXT NOT NULL,
  status tidur_status_type NOT NULL,
  catatan TEXT,
  dicatat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(santri_id, tanggal)
);

CREATE TABLE IF NOT EXISTS public.kasus_santri (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_kasus TEXT UNIQUE NOT NULL,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  kategori TEXT NOT NULL,
  kronologi TEXT NOT NULL,
  poin INTEGER NOT NULL DEFAULT 0 CHECK (poin >= 0),
  sanksi TEXT NOT NULL,
  tindak_lanjut TEXT,
  status_pembinaan TEXT NOT NULL DEFAULT 'PROSES' CHECK (status_pembinaan IN ('PROSES', 'SELESAI')),
  dicatat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.izin_pulang (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_izin TEXT UNIQUE NOT NULL,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tanggal_keluar TIMESTAMPTZ NOT NULL,
  alasan TEXT NOT NULL,
  batas_kembali TIMESTAMPTZ NOT NULL,
  tanggal_kembali_aktual TIMESTAMPTZ,
  status izin_status_type NOT NULL DEFAULT 'IZIN_AKTIF',
  disetujui_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.e_rapor (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_rapor TEXT UNIQUE NOT NULL,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  tahun_ajaran TEXT NOT NULL,
  semester TEXT NOT NULL CHECK (semester IN ('Ganjil', 'Genap')),
  jenjang jenjang_type NOT NULL,
  nilai_mapel JSONB NOT NULL DEFAULT '[]'::jsonb,
  nilai_mengaji INTEGER NOT NULL DEFAULT 0 CHECK (nilai_mengaji BETWEEN 0 AND 100),
  predikat_mengaji TEXT NOT NULL DEFAULT 'B',
  capaian_hafalan TEXT NOT NULL DEFAULT '',
  nilai_sikap TEXT NOT NULL DEFAULT 'Baik',
  catatan_wali_kelas TEXT NOT NULL DEFAULT '',
  rata_rata NUMERIC(5,2) NOT NULL DEFAULT 0,
  predikat_akhir TEXT NOT NULL DEFAULT 'B',
  status_publikasi TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status_publikasi IN ('DRAFT', 'DITERBITKAN')),
  wali_kelas_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(santri_id, tahun_ajaran, semester)
);

CREATE TABLE IF NOT EXISTS public.agenda_kegiatan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  judul TEXT NOT NULL,
  deskripsi TEXT NOT NULL,
  kategori TEXT NOT NULL CHECK (kategori IN ('PESANTREN', 'KELAS', 'EKSTRAKURIKULER', 'LIBUR')),
  jenjang_target TEXT NOT NULL DEFAULT 'SEMUA',
  tanggal_mulai TIMESTAMPTZ NOT NULL,
  tanggal_selesai TIMESTAMPTZ,
  lokasi TEXT NOT NULL DEFAULT 'Kompleks Pesantren SIMA''HAD',
  is_publik BOOLEAN NOT NULL DEFAULT true,
  dibuat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.galeri_kegiatan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  judul TEXT NOT NULL,
  ringkasan TEXT NOT NULL,
  konten TEXT NOT NULL,
  gambar_url TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Kegiatan Santri',
  tanggal_kegiatan DATE NOT NULL DEFAULT CURRENT_DATE,
  is_publik BOOLEAN NOT NULL DEFAULT true,
  dibuat_oleh UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.periode_libur (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_libur TEXT NOT NULL,
  tanggal_mulai TIMESTAMPTZ NOT NULL,
  batas_kembali TIMESTAMPTZ NOT NULL,
  is_aktif BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.qris_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_token TEXT UNIQUE NOT NULL,
  mode qris_mode_type NOT NULL,
  periode_libur_id UUID REFERENCES public.periode_libur(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kunjungan_wali (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_kunjungan TEXT UNIQUE NOT NULL,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  wali_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  nama_pengunjung TEXT NOT NULL,
  hubungan TEXT NOT NULL DEFAULT 'Orang Tua / Wali',
  jam_masuk TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  batas_waktu TIMESTAMPTZ NOT NULL,
  jam_pulang TIMESTAMPTZ,
  durasi_menit INTEGER,
  status kunjungan_status_type NOT NULL DEFAULT 'SEDANG_BERKUNJUNG',
  reminder_count INTEGER NOT NULL DEFAULT 0,
  last_reminder_at TIMESTAMPTZ,
  metode_scan TEXT NOT NULL DEFAULT 'QRIS' CHECK (metode_scan IN ('QRIS', 'DARURAT_GURU')),
  catatan_darurat TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.kedatangan_libur (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode_kedatangan TEXT UNIQUE NOT NULL,
  periode_libur_id UUID NOT NULL REFERENCES public.periode_libur(id) ON DELETE CASCADE,
  santri_id UUID NOT NULL REFERENCES public.santri(id) ON DELETE CASCADE,
  waktu_datang TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL CHECK (status IN ('TEPAT_WAKTU', 'TERLAMBAT')),
  selisih_menit INTEGER NOT NULL DEFAULT 0,
  metode_scan TEXT NOT NULL DEFAULT 'QRIS' CHECK (metode_scan IN ('QRIS', 'DARURAT_GURU')),
  catatan TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(periode_libur_id, santri_id)
);

-- Indexes for fast server-side search, filter & pagination
CREATE INDEX IF NOT EXISTS idx_santri_jenjang_status ON public.santri(jenjang, status_aktif);
CREATE INDEX IF NOT EXISTS idx_santri_wali_id ON public.santri(wali_id);
CREATE INDEX IF NOT EXISTS idx_santri_alumni ON public.santri(status_aktif, jenjang_asal_alumni, tahun_keluar_lulus);
CREATE INDEX IF NOT EXISTS idx_tagihan_santri_status ON public.tagihan_spp(santri_id, status, tahun, bulan);
CREATE INDEX IF NOT EXISTS idx_presensi_sekolah_tgl ON public.presensi_sekolah(tanggal, jenjang);
CREATE INDEX IF NOT EXISTS idx_presensi_ibadah_tgl ON public.presensi_ibadah(tanggal, santri_id);
CREATE INDEX IF NOT EXISTS idx_presensi_tidur_tgl ON public.presensi_tidur(tanggal, santri_id);
CREATE INDEX IF NOT EXISTS idx_kunjungan_status ON public.kunjungan_wali(status, jam_masuk);

-- 3. SECURITY HELPER FUNCTIONS (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid()),
    'WALI'::user_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_my_role() = 'ADMIN'::user_role;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.get_my_role() IN ('ADMIN'::user_role, 'GURU'::user_role);
$$;

CREATE OR REPLACE FUNCTION public.is_wali_of(target_santri_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.santri s
    WHERE s.id = target_santri_id
      AND s.wali_id = auth.uid()
  );
$$;

-- 4. ANTI-PRIVILEGE ESCALATION & AUTO-PROFILE TRIGGERS
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Always enforce WALI role on self-signup to prevent privilege escalation
  INSERT INTO public.profiles (id, email, nama_lengkap, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'nama_lengkap', split_part(COALESCE(NEW.email, 'Wali Santri'), '@', 1)),
    'WALI'::user_role
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role IS DISTINCT FROM NEW.role THEN
    IF current_setting('role', true) <> 'service_role' AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Forbidden: hanya ADMIN yang dapat mengubah role pengguna.';
    END IF;
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_escalation();

-- 5. SEQUENTIAL UNIQUE CODE GENERATOR (MAX + 1 WITH ADVISORY LOCK)
CREATE OR REPLACE FUNCTION public.generate_sequential_code(
  p_prefix TEXT,
  p_table TEXT,
  p_column TEXT
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_period TEXT;
  v_pattern TEXT;
  v_max_seq INTEGER;
  v_sql TEXT;
BEGIN
  IF p_table !~ '^[a-z_]+$' OR p_column !~ '^[a-z_]+$' OR p_prefix !~ '^[A-Z0-9]+$' THEN
    RAISE EXCEPTION 'Invalid identifier for sequential code generator';
  END IF;

  v_period := to_char(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMM');
  v_pattern := p_prefix || '-' || v_period || '-%';

  PERFORM pg_advisory_xact_lock(hashtext(p_table || ':' || p_column || ':' || v_period));

  v_sql := format(
    'SELECT COALESCE(MAX(NULLIF(regexp_replace(%I, ''^.*-'', ''''), '''')::INTEGER), 0) FROM public.%I WHERE %I LIKE $1',
    p_column, p_table, p_column
  );

  EXECUTE v_sql INTO v_max_seq USING v_pattern;

  RETURN p_prefix || '-' || v_period || '-' || lpad((COALESCE(v_max_seq, 0) + 1)::TEXT, 3, '0');
END;
$$;

-- 6. SERVER-SIDE QRIS VISIT & 10-MINUTE REMINDER EVALUATOR
CREATE OR REPLACE FUNCTION public.evaluate_qris_visits()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
  v_row RECORD;
  v_expected_reminders INTEGER;
BEGIN
  FOR v_row IN
    SELECT id, batas_waktu, status, reminder_count
    FROM public.kunjungan_wali
    WHERE jam_pulang IS NULL
  LOOP
    IF NOW() > v_row.batas_waktu THEN
      -- 1st overdue reminder at batas_waktu (+60m), then +1 every 10 minutes
      v_expected_reminders := 1 + FLOOR(EXTRACT(EPOCH FROM (NOW() - v_row.batas_waktu)) / 600.0)::INTEGER;
      IF v_row.status <> 'LEWAT_BATAS' OR v_expected_reminders > v_row.reminder_count THEN
        UPDATE public.kunjungan_wali
        SET
          status = 'LEWAT_BATAS',
          reminder_count = GREATEST(v_row.reminder_count, v_expected_reminders),
          last_reminder_at = CASE
            WHEN v_expected_reminders > v_row.reminder_count THEN NOW()
            ELSE last_reminder_at
          END
        WHERE id = v_row.id;
        v_updated := v_updated + 1;
      END IF;
    ELSIF NOW() >= (v_row.batas_waktu - INTERVAL '10 minutes') THEN
      IF v_row.status <> 'MENJELANG_BATAS' THEN
        UPDATE public.kunjungan_wali
        SET status = 'MENJELANG_BATAS'
        WHERE id = v_row.id;
        v_updated := v_updated + 1;
      END IF;
    END IF;
  END LOOP;
  RETURN v_updated;
END;
$$;

-- 7. PUBLIC ALUMNI SAFE PROJECTION RPC (NO PRIVATE WALI DATA EXPOSED)
CREATE OR REPLACE FUNCTION public.get_public_alumni(
  p_jenjang TEXT DEFAULT NULL,
  p_tahun INTEGER DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 12,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  nama_lengkap TEXT,
  jenis_kelamin TEXT,
  jenjang_asal_alumni jenjang_type,
  tahun_keluar_lulus INTEGER,
  total_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH filtered AS (
    SELECT
      s.id,
      s.nama_lengkap,
      s.jenis_kelamin,
      COALESCE(s.jenjang_asal_alumni, s.jenjang) AS jenjang_asal_alumni,
      s.tahun_keluar_lulus
    FROM public.santri s
    WHERE s.status_aktif = 'ALUMNI'
      AND s.publikasikan_alumni = true
      AND (p_jenjang IS NULL OR p_jenjang = '' OR COALESCE(s.jenjang_asal_alumni, s.jenjang)::TEXT = p_jenjang)
      AND (p_tahun IS NULL OR s.tahun_keluar_lulus = p_tahun)
      AND (p_search IS NULL OR p_search = '' OR s.nama_lengkap ILIKE '%' || p_search || '%')
  )
  SELECT
    f.id,
    f.nama_lengkap,
    f.jenis_kelamin,
    f.jenjang_asal_alumni,
    f.tahun_keluar_lulus,
    (SELECT COUNT(*) FROM filtered) AS total_count
  FROM filtered f
  ORDER BY f.tahun_keluar_lulus DESC NULLS LAST, f.nama_lengkap ASC
  LIMIT GREATEST(1, LEAST(p_limit, 100))
  OFFSET GREATEST(0, p_offset);
$$;

-- 8. ENABLE ROW LEVEL SECURITY ON EVERY TABLE
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan_pesantren ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tahun_ajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.santri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.psb_pendaftaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tagihan_spp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kas_pesantren ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presensi_sekolah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presensi_mengaji ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presensi_ibadah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presensi_tidur ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kasus_santri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.izin_pulang ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.e_rapor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agenda_kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.galeri_kegiatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.periode_libur ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qris_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kunjungan_wali ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kedatangan_libur ENABLE ROW LEVEL SECURITY;

-- 9. STRICT RLS POLICIES
-- profiles
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_staff());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles FOR UPDATE
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- pengaturan_pesantren
DROP POLICY IF EXISTS "pengaturan_public_read" ON public.pengaturan_pesantren;
CREATE POLICY "pengaturan_public_read" ON public.pengaturan_pesantren FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "pengaturan_admin_write" ON public.pengaturan_pesantren;
CREATE POLICY "pengaturan_admin_write" ON public.pengaturan_pesantren FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- tahun_ajaran & kelas
DROP POLICY IF EXISTS "tahun_ajaran_auth_read" ON public.tahun_ajaran;
CREATE POLICY "tahun_ajaran_auth_read" ON public.tahun_ajaran FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "tahun_ajaran_admin_all" ON public.tahun_ajaran;
CREATE POLICY "tahun_ajaran_admin_all" ON public.tahun_ajaran FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "kelas_auth_read" ON public.kelas;
CREATE POLICY "kelas_auth_read" ON public.kelas FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "kelas_admin_all" ON public.kelas;
CREATE POLICY "kelas_admin_all" ON public.kelas FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- santri (CRITICAL: WALI ONLY READS OWN CHILDREN)
DROP POLICY IF EXISTS "santri_admin_all" ON public.santri;
CREATE POLICY "santri_admin_all" ON public.santri FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "santri_guru_read" ON public.santri;
CREATE POLICY "santri_guru_read" ON public.santri FOR SELECT
  USING (public.get_my_role() = 'GURU');

DROP POLICY IF EXISTS "santri_wali_read_own" ON public.santri;
CREATE POLICY "santri_wali_read_own" ON public.santri FOR SELECT
  USING (wali_id = auth.uid());

-- psb_pendaftaran (Admin manages all; public submit & check handled via validated server API)
DROP POLICY IF EXISTS "psb_admin_all" ON public.psb_pendaftaran;
CREATE POLICY "psb_admin_all" ON public.psb_pendaftaran FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- tagihan_spp (Wali read own; Admin full; Guru cannot access financial ledgers)
DROP POLICY IF EXISTS "tagihan_admin_all" ON public.tagihan_spp;
CREATE POLICY "tagihan_admin_all" ON public.tagihan_spp FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "tagihan_wali_read_own" ON public.tagihan_spp;
CREATE POLICY "tagihan_wali_read_own" ON public.tagihan_spp FOR SELECT
  USING (public.is_wali_of(santri_id));

-- kas_pesantren & payment_webhook_logs (Admin only; webhooks use service_role)
DROP POLICY IF EXISTS "kas_admin_all" ON public.kas_pesantren;
CREATE POLICY "kas_admin_all" ON public.kas_pesantren FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "webhook_admin_read" ON public.payment_webhook_logs;
CREATE POLICY "webhook_admin_read" ON public.payment_webhook_logs FOR SELECT
  USING (public.is_admin());

-- presensi_sekolah, presensi_mengaji, presensi_ibadah, presensi_tidur, kasus_santri, e_rapor
DROP POLICY IF EXISTS "presensi_sekolah_staff" ON public.presensi_sekolah;
CREATE POLICY "presensi_sekolah_staff" ON public.presensi_sekolah FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "presensi_sekolah_wali_read" ON public.presensi_sekolah;
CREATE POLICY "presensi_sekolah_wali_read" ON public.presensi_sekolah FOR SELECT
  USING (public.is_wali_of(santri_id));

DROP POLICY IF EXISTS "presensi_mengaji_staff" ON public.presensi_mengaji;
CREATE POLICY "presensi_mengaji_staff" ON public.presensi_mengaji FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "presensi_mengaji_wali_read" ON public.presensi_mengaji;
CREATE POLICY "presensi_mengaji_wali_read" ON public.presensi_mengaji FOR SELECT
  USING (public.is_wali_of(santri_id));

DROP POLICY IF EXISTS "presensi_ibadah_staff" ON public.presensi_ibadah;
CREATE POLICY "presensi_ibadah_staff" ON public.presensi_ibadah FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "presensi_ibadah_wali_read" ON public.presensi_ibadah;
CREATE POLICY "presensi_ibadah_wali_read" ON public.presensi_ibadah FOR SELECT
  USING (public.is_wali_of(santri_id));

DROP POLICY IF EXISTS "presensi_tidur_staff" ON public.presensi_tidur;
CREATE POLICY "presensi_tidur_staff" ON public.presensi_tidur FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "presensi_tidur_wali_read" ON public.presensi_tidur;
CREATE POLICY "presensi_tidur_wali_read" ON public.presensi_tidur FOR SELECT
  USING (public.is_wali_of(santri_id));

DROP POLICY IF EXISTS "kasus_staff" ON public.kasus_santri;
CREATE POLICY "kasus_staff" ON public.kasus_santri FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kasus_wali_read" ON public.kasus_santri;
CREATE POLICY "kasus_wali_read" ON public.kasus_santri FOR SELECT
  USING (public.is_wali_of(santri_id));

DROP POLICY IF EXISTS "rapor_staff" ON public.e_rapor;
CREATE POLICY "rapor_staff" ON public.e_rapor FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "rapor_wali_read" ON public.e_rapor;
CREATE POLICY "rapor_wali_read" ON public.e_rapor FOR SELECT
  USING (public.is_wali_of(santri_id) AND status_publikasi = 'DITERBITKAN');

-- izin_pulang (Admin full, Guru read, Wali read own)
DROP POLICY IF EXISTS "izin_admin_all" ON public.izin_pulang;
CREATE POLICY "izin_admin_all" ON public.izin_pulang FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "izin_guru_read" ON public.izin_pulang;
CREATE POLICY "izin_guru_read" ON public.izin_pulang FOR SELECT
  USING (public.get_my_role() = 'GURU');

DROP POLICY IF EXISTS "izin_wali_read" ON public.izin_pulang;
CREATE POLICY "izin_wali_read" ON public.izin_pulang FOR SELECT
  USING (public.is_wali_of(santri_id));

-- agenda_kegiatan & galeri_kegiatan
DROP POLICY IF EXISTS "agenda_read" ON public.agenda_kegiatan;
CREATE POLICY "agenda_read" ON public.agenda_kegiatan FOR SELECT
  USING (is_publik = true OR auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "agenda_admin_all" ON public.agenda_kegiatan;
CREATE POLICY "agenda_admin_all" ON public.agenda_kegiatan FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "agenda_guru_insert_update" ON public.agenda_kegiatan;
CREATE POLICY "agenda_guru_insert_update" ON public.agenda_kegiatan FOR INSERT
  WITH CHECK (public.get_my_role() = 'GURU' AND kategori IN ('KELAS', 'EKSTRAKURIKULER'));

DROP POLICY IF EXISTS "agenda_guru_update_own" ON public.agenda_kegiatan;
CREATE POLICY "agenda_guru_update_own" ON public.agenda_kegiatan FOR UPDATE
  USING (public.get_my_role() = 'GURU' AND dibuat_oleh = auth.uid())
  WITH CHECK (public.get_my_role() = 'GURU' AND dibuat_oleh = auth.uid());

DROP POLICY IF EXISTS "galeri_read" ON public.galeri_kegiatan;
CREATE POLICY "galeri_read" ON public.galeri_kegiatan FOR SELECT
  USING (is_publik = true OR public.is_staff());

DROP POLICY IF EXISTS "galeri_admin_all" ON public.galeri_kegiatan;
CREATE POLICY "galeri_admin_all" ON public.galeri_kegiatan FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- periode_libur, qris_sessions, kunjungan_wali, kedatangan_libur
DROP POLICY IF EXISTS "periode_libur_read" ON public.periode_libur;
CREATE POLICY "periode_libur_read" ON public.periode_libur FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "periode_libur_admin_all" ON public.periode_libur;
CREATE POLICY "periode_libur_admin_all" ON public.periode_libur FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "qris_sessions_staff" ON public.qris_sessions;
CREATE POLICY "qris_sessions_staff" ON public.qris_sessions FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kunjungan_staff" ON public.kunjungan_wali;
CREATE POLICY "kunjungan_staff" ON public.kunjungan_wali FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kunjungan_wali_read_own" ON public.kunjungan_wali;
CREATE POLICY "kunjungan_wali_read_own" ON public.kunjungan_wali FOR SELECT
  USING (public.is_wali_of(santri_id) OR wali_id = auth.uid());

DROP POLICY IF EXISTS "kedatangan_staff" ON public.kedatangan_libur;
CREATE POLICY "kedatangan_staff" ON public.kedatangan_libur FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "kedatangan_wali_read_own" ON public.kedatangan_libur;
CREATE POLICY "kedatangan_wali_read_own" ON public.kedatangan_libur FOR SELECT
  USING (public.is_wali_of(santri_id));

-- 10. SUPABASE STORAGE BUCKETS & POLICIES
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('psb-documents', 'psb-documents', false, 2097152, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('galeri-media', 'galeri-media', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "galeri_media_public_read" ON storage.objects;
CREATE POLICY "galeri_media_public_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'galeri-media');

DROP POLICY IF EXISTS "galeri_media_admin_write" ON storage.objects;
CREATE POLICY "galeri_media_admin_write" ON storage.objects FOR ALL
  USING (bucket_id = 'galeri-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'galeri-media' AND public.is_admin());

DROP POLICY IF EXISTS "psb_docs_admin_read" ON storage.objects;
CREATE POLICY "psb_docs_admin_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'psb-documents' AND public.is_admin());

-- ============================================================================
-- SIMA'HAD v1.1 — Migrasi Non-Destruktif Fitur Revisi
-- Jalankan di Supabase SQL Editor SETELAH 001_schema_rls.sql
-- ============================================================================

-- 1. Tambah kolom Logo, Hero Slides Beranda, Typing Texts & Konten Landing pada pengaturan_pesantren
ALTER TABLE public.pengaturan_pesantren
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS hero_typing_texts JSONB NOT NULL DEFAULT '["Mencetak Generasi Qur''ani & Berakhlak Mulia","Unggul dalam Sains, Tahfidz & Kitab Kuning","Sistem Terpadu TK, TPA, SMP, SMA & Asrama"]'::jsonb,
  ADD COLUMN IF NOT EXISTS hero_slides JSONB NOT NULL DEFAULT '[
    {"titlePrefix":"Mencetak Generasi Qur''ani,","titleGold":"Berprestasi","subtitle":"Pondok Pesantren Terpadu Multi-Jenjang (TK, TPA, SMP, SMA & Asrama) yang memadukan kurikulum nasional, tahfidz bersanad, dan pengawasan digital terintegrasi.","image":"https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1600&q=80"},
    {"titlePrefix":"Tarbiyah Modern &","titleGold":"Berakhlak Mulia","subtitle":"Didukung pembinaan asrama 24 jam, mutaba''ah ibadah harian, E-Rapor A4 resmi, serta gerbang kunjungan berbasis QRIS aman untuk ketenangan wali santri.","image":"https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?auto=format&fit=crop&w=1600&q=80"},
    {"titlePrefix":"Sinergi Pesantren &","titleGold":"Wali Santri","subtitle":"Pantau kehadiran sekolah, setoran mengaji, shalat berjamaah, hingga pembayaran SPP otomatis dalam satu portal terpadu yang ramah di HP maupun laptop.","image":"https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1600&q=80"}
  ]'::jsonb,
  ADD COLUMN IF NOT EXISTS landing_sections JSONB NOT NULL DEFAULT '{
    "welcome_label": "SELAMAT DATANG DI",
    "welcome_image_url": "https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1000&q=80",
    "academics_subtitle": "PROGRAM PENDIDIKAN TERPADU",
    "academics_title": "Ilmu. Iman. Akhlak.",
    "holistic_title": "Tarbiyah Holistik",
    "holistic_subtitle": "Akal • Qalbu • Akhlak Karimah",
    "facilities_title": "Sarana Nyaman & Sistem Terpadu",
    "cta_title": "Pendaftaran Santri Baru Dibuka",
    "cta_subtitle": "Berikan pendidikan terbaik yang memadukan Al-Qur''an, akhlak, dan prestasi akademik."
  }'::jsonb;

-- 2. Tambah kolom lampiran dokumen pada agenda_kegiatan
ALTER TABLE public.agenda_kegiatan
  ADD COLUMN IF NOT EXISTS lampiran_url TEXT,
  ADD COLUMN IF NOT EXISTS lampiran_nama TEXT,
  ADD COLUMN IF NOT EXISTS lampiran_mime TEXT;

-- 3. Tambah relasi opsional kelas_mengaji_id pada santri
ALTER TABLE public.santri
  ADD COLUMN IF NOT EXISTS kelas_mengaji_id UUID REFERENCES public.kelas(id) ON DELETE SET NULL;

-- 4. Tabel baru Jadwal Mengajar Guru
CREATE TABLE IF NOT EXISTS public.jadwal_mengajar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guru_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kelas_id UUID NOT NULL REFERENCES public.kelas(id) ON DELETE CASCADE,
  jenjang jenjang_type NOT NULL,
  hari TEXT NOT NULL CHECK (hari IN ('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad')),
  jam_mulai TEXT NOT NULL,
  jam_selesai TEXT NOT NULL,
  mata_pelajaran TEXT NOT NULL,
  ruangan TEXT NOT NULL DEFAULT 'Ruang Kelas Utama',
  tahun_ajaran TEXT NOT NULL DEFAULT '2026/2027',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jadwal_guru ON public.jadwal_mengajar(guru_id, hari);
CREATE INDEX IF NOT EXISTS idx_jadwal_kelas ON public.jadwal_mengajar(kelas_id, hari);

ALTER TABLE public.jadwal_mengajar ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "jadwal_staff_read" ON public.jadwal_mengajar;
CREATE POLICY "jadwal_staff_read" ON public.jadwal_mengajar FOR SELECT
  USING (public.is_staff());

DROP POLICY IF EXISTS "jadwal_admin_all" ON public.jadwal_mengajar;
CREATE POLICY "jadwal_admin_all" ON public.jadwal_mengajar FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. Kebijakan RLS khusus agar GURU juga dapat mengatur kelas MENGAJI
DROP POLICY IF EXISTS "kelas_guru_mengaji_manage" ON public.kelas;
CREATE POLICY "kelas_guru_mengaji_manage" ON public.kelas FOR ALL
  USING (public.get_my_role() = 'GURU' AND jenis = 'MENGAJI')
  WITH CHECK (public.get_my_role() = 'GURU' AND jenis = 'MENGAJI');

-- 6. Storage bucket khusus lampiran agenda (PDF, Word, Excel, PPT, Gambar)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'agenda-attachments',
  'agenda-attachments',
  true,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/jpeg',
    'image/png'
  ]
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "agenda_attach_public_read" ON storage.objects;
CREATE POLICY "agenda_attach_public_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'agenda-attachments');

DROP POLICY IF EXISTS "agenda_attach_staff_write" ON storage.objects;
CREATE POLICY "agenda_attach_staff_write" ON storage.objects FOR ALL
  USING (bucket_id = 'agenda-attachments' AND public.is_staff())
  WITH CHECK (bucket_id = 'agenda-attachments' AND public.is_staff());

-- 7. Seed Kelas Khusus SMP, SMA & Kelas Mengaji Terstruktur (Idempoten)
INSERT INTO public.kelas (id, nama_kelas, jenjang, jenis, kapasitas) VALUES
  ('11111111-1111-4111-8111-000000000011', 'VII-B Unggulan', 'SMP', 'FORMAL', 30),
  ('11111111-1111-4111-8111-000000000012', 'VIII-A Tahfidz', 'SMP', 'FORMAL', 30),
  ('11111111-1111-4111-8111-000000000013', 'IX-A Persiapan Akhir', 'SMP', 'FORMAL', 30),
  ('11111111-1111-4111-8111-000000000014', 'X-IPS Terpadu', 'SMA', 'FORMAL', 32),
  ('11111111-1111-4111-8111-000000000015', 'XI-IPA Sains & Tahfidz', 'SMA', 'FORMAL', 32),
  ('11111111-1111-4111-8111-000000000016', 'XII-IPA Alumni Prep', 'SMA', 'FORMAL', 32),
  ('11111111-1111-4111-8111-000000000021', 'Halaqah Tahfidz Juz 1-5 (SMP)', 'SMP', 'MENGAJI', 18),
  ('11111111-1111-4111-8111-000000000022', 'Kajian Kitab Fathul Qarib (SMA)', 'SMA', 'MENGAJI', 25),
  ('11111111-1111-4111-8111-000000000023', 'Iqro Jilid 1-3 (TK)', 'TK', 'MENGAJI', 15)
ON CONFLICT (id) DO NOTHING;

-- 8. Seed Jadwal Mengajar Contoh untuk Guru Demo jika akun guru sudah ada
DO $$
DECLARE
  v_guru_id UUID;
BEGIN
  SELECT id INTO v_guru_id FROM public.profiles WHERE role = 'GURU' LIMIT 1;
  IF v_guru_id IS NOT NULL THEN
    INSERT INTO public.jadwal_mengajar (id, guru_id, kelas_id, jenjang, hari, jam_mulai, jam_selesai, mata_pelajaran, ruangan, tahun_ajaran)
    VALUES
      ('dddddddd-dddd-4ddd-8ddd-000000000001', v_guru_id, '11111111-1111-4111-8111-000000000003', 'SMP', 'Senin', '07:30', '09:00', 'Pendidikan Agama Islam & Fiqih', 'Gedung A - R.01', '2026/2027'),
      ('dddddddd-dddd-4ddd-8ddd-000000000002', v_guru_id, '11111111-1111-4111-8111-000000000005', 'SMA', 'Selasa', '09:30', '11:00', 'Bahasa Arab & Kitab Turats', 'Gedung B - R.04', '2026/2027'),
      ('dddddddd-dddd-4ddd-8ddd-000000000003', v_guru_id, '11111111-1111-4111-8111-000000000021', 'SMP', 'Rabu', '16:00', '17:15', 'Halaqah Tahfidz Al-Qur''an', 'Masjid Jami'' Serambi Kanan', '2026/2027'),
      ('dddddddd-dddd-4ddd-8ddd-000000000004', v_guru_id, '11111111-1111-4111-8111-000000000012', 'SMP', 'Kamis', '07:30', '09:00', 'Aqidah Akhlak', 'Gedung A - R.03', '2026/2027')
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

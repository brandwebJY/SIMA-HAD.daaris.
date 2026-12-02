-- ============================================================================
-- SIMA'HAD (Multi-Jenjang) — Complete Idempotent Seeder (Public Tables)
-- Jalankan SETELAH 001_schema_rls.sql dan setelah membuat user auth (atau jalankan
-- node scripts/seed-auth.mjs terlebih dahulu / sesudahnya).
-- ============================================================================

-- 1. Pengaturan Pesantren Default
INSERT INTO public.pengaturan_pesantren (
  id, nama_pesantren, nama_yayasan, tagline, alamat, telepon, whatsapp_admin,
  email, website, maps_embed_url, maps_direct_url, tahun_ajaran_aktif,
  semester_aktif, tahun_berdiri, ketua_yayasan, pimpinan_pesantren
) VALUES (
  1,
  'Pondok Pesantren Terpadu SIMA''HAD',
  'Yayasan Pendidikan Islam Al-Hikmah Terpadu',
  'Mencetak Generasi Qur''ani, Berakhlak Mulia & Unggul dalam Prestasi Akademik',
  'Jl. Pesantren Terpadu No. 99, Kec. Sukamaju, Kab. Bogor, Jawa Barat 16810',
  '+62 21-8790-1234',
  '6281234567890',
  'info@simahad.sch.id',
  'https://simahad.sch.id',
  'https://www.google.com/maps?q=-6.597147,106.806039&z=15&output=embed',
  'https://www.google.com/maps/search/?api=1&query=-6.597147,106.806039',
  '2026/2027',
  'Ganjil',
  2005,
  'KH. Ahmad Fauzan, Lc., M.A.',
  'Ustadz H. Muhammad Ridwan, M.Pd.I'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Tahun Ajaran
INSERT INTO public.tahun_ajaran (nama, semester, is_aktif) VALUES
  ('2025/2026', 'Genap', false),
  ('2026/2027', 'Ganjil', true)
ON CONFLICT (nama, semester) DO NOTHING;

-- 3. Master Kelas (TK, TPA, SMP, SMA)
INSERT INTO public.kelas (id, nama_kelas, jenjang, jenis, kapasitas) VALUES
  ('11111111-1111-4111-8111-000000000001', 'TK-A Al-Fajr', 'TK', 'FORMAL', 20),
  ('11111111-1111-4111-8111-000000000002', 'TPA Jilid 4', 'TPA', 'MENGAJI', 25),
  ('11111111-1111-4111-8111-000000000003', 'VII-A Tahfidz', 'SMP', 'FORMAL', 30),
  ('11111111-1111-4111-8111-000000000004', 'VIII-B Reguler', 'SMP', 'FORMAL', 30),
  ('11111111-1111-4111-8111-000000000005', 'X-A IPA Terpadu', 'SMA', 'FORMAL', 32),
  ('11111111-1111-4111-8111-000000000006', 'XI-A Kitab & Sains', 'SMA', 'FORMAL', 32)
ON CONFLICT (id) DO NOTHING;

-- 4. Master Santri (Aktif Mukim & Non-Mukim lintas TK, TPA, SMP, SMA + Alumni Lintas Jenjang)
INSERT INTO public.santri (
  id, nis, nama_lengkap, jenis_kelamin, tanggal_lahir, jenjang, kelas_formal_id,
  kelas_mengaji, kamar_asrama, status_mukim, status_aktif, tahun_masuk,
  tahun_keluar_lulus, jenjang_asal_alumni, publikasikan_alumni, nama_wali, no_hp_wali, alamat
) VALUES
  -- Santri Aktif (akan ditautkan ke wali@pesantren.com untuk pengujian isolasi RLS)
  (
    '22222222-2222-4222-8222-000000000001', 'NIS-202607-001', 'Ahmad Zayd Al-Fatih', 'L', '2013-04-12',
    'SMP', '11111111-1111-4111-8111-000000000003', 'Tahfidz Juz 5 & Kitab Safinah', 'Asrama Abu Bakar 02',
    'MUKIM', 'AKTIF', 2025, NULL, NULL, true, 'Bapak Hendra Wijaya', '6281211112222', 'Jl. Melati No. 12, Bekasi'
  ),
  (
    '22222222-2222-4222-8222-000000000002', 'NIS-202607-002', 'Aisyah Humaira Zahra', 'P', '2020-08-21',
    'TK', '11111111-1111-4111-8111-000000000001', 'Iqro Jilid 2', NULL,
    'NON_MUKIM', 'AKTIF', 2026, NULL, NULL, true, 'Bapak Hendra Wijaya', '6281211112222', 'Jl. Melati No. 12, Bekasi'
  ),
  -- Santri Aktif lain (untuk pengujian bahwa WALI demo TIDAK bisa melihat santri milik wali lain)
  (
    '22222222-2222-4222-8222-000000000003', 'NIS-202607-003', 'Muhammad Rayyan Hakim', 'L', '2010-02-15',
    'SMA', '11111111-1111-4111-8111-000000000005', 'Kitab Fathul Qarib', 'Asrama Umar 01',
    'MUKIM', 'AKTIF', 2025, NULL, NULL, true, 'Ibu Siti Aminah', '6281399998888', 'Jl. Kenanga No. 5, Depok'
  ),
  (
    '22222222-2222-4222-8222-000000000004', 'NIS-202607-004', 'Nabila Khairunnisa', 'P', '2016-11-03',
    'TPA', '11111111-1111-4111-8111-000000000002', 'Tilawati Jilid 4', NULL,
    'NON_MUKIM', 'AKTIF', 2025, NULL, NULL, true, 'Bapak Rahmatullah', '6281577776666', 'Kp. Sawah Indah, Bogor'
  ),
  (
    '22222222-2222-4222-8222-000000000005', 'NIS-202607-005', 'Fauzan Abdillah', 'L', '2012-06-18',
    'SMP', '11111111-1111-4111-8111-000000000004', 'Tahfidz Juz 3', 'Asrama Utsman 04',
    'MUKIM', 'AKTIF', 2024, NULL, NULL, true, 'Ibu Rahmawati', '6281766665555', 'Jl. Merdeka No. 88, Bandung'
  ),
  (
    '22222222-2222-4222-8222-000000000006', 'NIS-202607-006', 'Salma Azzahra Putri', 'P', '2009-09-29',
    'SMA', '11111111-1111-4111-8111-000000000006', 'Tahfidz 15 Juz', 'Asrama Khadijah 03',
    'MUKIM', 'AKTIF', 2024, NULL, NULL, true, 'Bapak Yusuf Mansyur', '6281955554444', 'Jl. Cempaka No. 19, Tangerang'
  ),
  -- Alumni Lintas Jenjang (TK, TPA, SMP, SMA)
  (
    '22222222-2222-4222-8222-000000000007', 'NIS-202107-011', 'Hafizh Al-Mubarok', 'L', '2007-01-10',
    'SMA', NULL, 'Khatam 30 Juz', 'Asrama Ali 01',
    'MUKIM', 'ALUMNI', 2022, 2025, 'SMA', true, 'Bapak Sulaiman', '6281122334455', 'Jakarta Selatan'
  ),
  (
    '22222222-2222-4222-8222-000000000008', 'NIS-202207-014', 'Zahra Maulida', 'P', '2010-05-22',
    'SMP', NULL, 'Tahfidz 10 Juz', 'Asrama Aisyah 02',
    'MUKIM', 'ALUMNI', 2022, 2025, 'SMP', true, 'Ibu Halimah', '6281233445566', 'Bogor Kota'
  ),
  (
    '22222222-2222-4222-8222-000000000009', 'NIS-202107-025', 'Rizky Pratama Putra', 'L', '2014-03-14',
    'TPA', NULL, 'Khatam Al-Qur''an', NULL,
    'NON_MUKIM', 'ALUMNI', 2021, 2024, 'TPA', true, 'Bapak Darmawan', '6281344556677', 'Cibinong'
  ),
  (
    '22222222-2222-4222-8222-000000000010', 'NIS-202207-031', 'Safira Nurul Huda', 'P', '2018-12-01',
    'TK', NULL, 'Iqro Jilid 3', NULL,
    'NON_MUKIM', 'ALUMNI', 2022, 2024, 'TK', true, 'Ibu Kartika', '6281455667788', 'Sentul'
  )
ON CONFLICT (id) DO NOTHING;

-- 5. PSB Pendaftaran Contoh
INSERT INTO public.psb_pendaftaran (
  id, no_registrasi, nama_calon, jenis_kelamin, tanggal_lahir, jenjang_tujuan,
  pilihan_mukim, nama_wali, no_hp_wali, email_wali, alamat, asal_sekolah, status_verifikasi
) VALUES
  (
    '33333333-3333-4333-8333-000000000001', 'PSB-202612-001', 'Bilal Ramadhan', 'L', '2014-07-09',
    'SMP', 'MUKIM', 'Bapak Ridwan Kamil', '6281290908080', 'ridwan.wali@example.com',
    'Jl. Anggrek No. 4, Bogor', 'SDIT Al-Falah', 'MENUNGGU'
  ),
  (
    '33333333-3333-4333-8333-000000000002', 'PSB-202612-002', 'Maryam Qonita', 'P', '2011-03-25',
    'SMA', 'MUKIM', 'Ibu Fatimah', '6281370706060', 'fatimah.wali@example.com',
    'Jl. Diponegoro No. 17, Depok', 'SMPIT Nurul Fikri', 'TERVERIFIKASI'
  )
ON CONFLICT (id) DO NOTHING;

-- 6. Tagihan SPP & Pembayaran
INSERT INTO public.tagihan_spp (
  id, kode_tagihan, santri_id, jenis_tagihan, judul_tagihan, bulan, tahun, nominal, status, tanggal_bayar, metode_bayar, no_kuitansi
) VALUES
  (
    '44444444-4444-4444-8444-000000000001', 'INV-202611-001', '22222222-2222-4222-8222-000000000001',
    'SPP', 'SPP Bulanan November 2026 (SMP)', 11, 2026, 750000, 'LUNAS', NOW() - INTERVAL '15 days', 'QRIS_SIMULASI', 'KWT-202611-001'
  ),
  (
    '44444444-4444-4444-8444-000000000002', 'INV-202612-001', '22222222-2222-4222-8222-000000000001',
    'SPP', 'SPP Bulanan Desember 2026 (SMP)', 12, 2026, 750000, 'BELUM_BAYAR', NULL, NULL, NULL
  ),
  (
    '44444444-4444-4444-8444-000000000003', 'INV-202612-002', '22222222-2222-4222-8222-000000000001',
    'UANG_MAKAN', 'Uang Makan Asrama Desember 2026', 12, 2026, 550000, 'BELUM_BAYAR', NULL, NULL, NULL
  ),
  (
    '44444444-4444-4444-8444-000000000004', 'INV-202612-003', '22222222-2222-4222-8222-000000000002',
    'SPP', 'SPP TK Islam Desember 2026 (Non-Mukim)', 12, 2026, 350000, 'BELUM_BAYAR', NULL, NULL, NULL
  ),
  (
    '44444444-4444-4444-8444-000000000005', 'INV-202612-004', '22222222-2222-4222-8222-000000000003',
    'SPP', 'SPP SMA Desember 2026', 12, 2026, 850000, 'LUNAS', NOW() - INTERVAL '1 day', 'VA_BCA_SIMULASI', 'KWT-202612-001'
  )
ON CONFLICT (id) DO NOTHING;

-- 7. Kas Pesantren
INSERT INTO public.kas_pesantren (
  id, kode_transaksi, tanggal, jenis, kategori, nominal, keterangan, tagihan_id
) VALUES
  (
    '55555555-5555-4555-8555-000000000001', 'KAS-202611-001', (CURRENT_DATE - 15), 'MASUK', 'Pembayaran SPP',
    750000, 'Pelunasan SPP Ahmad Zayd Al-Fatih (Nov 2026)', '44444444-4444-4444-8444-000000000001'
  ),
  (
    '55555555-5555-4555-8555-000000000002', 'KAS-202612-001', (CURRENT_DATE - 1), 'MASUK', 'Pembayaran SPP',
    850000, 'Pelunasan SPP Muhammad Rayyan Hakim (Des 2026)', '44444444-4444-4444-8444-000000000005'
  ),
  (
    '55555555-5555-4555-8555-000000000003', 'KAS-202612-002', CURRENT_DATE, 'KELUAR', 'Operasional Dapur Asrama',
    1200000, 'Belanja bahan pokok dapur santri mukim minggu 1', NULL
  )
ON CONFLICT (id) DO NOTHING;

-- 8. Presensi Sekolah, Mengaji, Ibadah & Tidur Hari Ini
INSERT INTO public.presensi_sekolah (santri_id, tanggal, jenjang, kelas_id, mata_pelajaran, status, keterangan) VALUES
  ('22222222-2222-4222-8222-000000000001', CURRENT_DATE, 'SMP', '11111111-1111-4111-8111-000000000003', 'Harian', 'HADIR', 'Hadir tepat waktu'),
  ('22222222-2222-4222-8222-000000000002', CURRENT_DATE, 'TK', '11111111-1111-4111-8111-000000000001', 'Harian', 'HADIR', 'Aktif mengikuti kegiatan'),
  ('22222222-2222-4222-8222-000000000003', CURRENT_DATE, 'SMA', '11111111-1111-4111-8111-000000000005', 'Harian', 'HADIR', NULL),
  ('22222222-2222-4222-8222-000000000004', CURRENT_DATE, 'TPA', '11111111-1111-4111-8111-000000000002', 'Harian', 'IZIN', 'Izin acara keluarga')
ON CONFLICT (santri_id, tanggal, mata_pelajaran) DO NOTHING;

INSERT INTO public.presensi_mengaji (santri_id, tanggal, kategori, materi_jilid_kitab, status, catatan) VALUES
  ('22222222-2222-4222-8222-000000000001', CURRENT_DATE, 'KELAS_JILID_KITAB', 'Tahfidz Juz 5 & Safinatun Najah', 'HADIR', 'Setoran lancar 1 halaman'),
  ('22222222-2222-4222-8222-000000000002', CURRENT_DATE, 'KELAS_JILID_KITAB', 'Iqro Jilid 2 Hal. 14', 'HADIR', 'Bacaan makhroj bagus'),
  ('22222222-2222-4222-8222-000000000003', CURRENT_DATE, 'UMUM', 'Kajian Tafsir Jalalain', 'HADIR', NULL)
ON CONFLICT (santri_id, tanggal, kategori) DO NOTHING;

INSERT INTO public.presensi_ibadah (santri_id, tanggal, subuh, dzuhur, ashar, maghrib, isya, tahajud, dhuha, catatan) VALUES
  ('22222222-2222-4222-8222-000000000001', CURRENT_DATE, true, true, true, true, true, true, true, 'Shalat berjamaah di masjid shaf awal'),
  ('22222222-2222-4222-8222-000000000003', CURRENT_DATE, true, true, true, true, true, false, true, 'Tertib berjamaah')
ON CONFLICT (santri_id, tanggal) DO NOTHING;

INSERT INTO public.presensi_tidur (santri_id, tanggal, kamar, status, catatan) VALUES
  ('22222222-2222-4222-8222-000000000001', CURRENT_DATE, 'Asrama Abu Bakar 02', 'ADA_DI_KAMAR', 'Tidur pukul 22.00 WIB'),
  ('22222222-2222-4222-8222-000000000003', CURRENT_DATE, 'Asrama Umar 01', 'ADA_DI_KAMAR', 'Kondisi sehat'),
  ('22222222-2222-4222-8222-000000000005', CURRENT_DATE, 'Asrama Utsman 04', 'SAKIT_UKS', 'Demam ringan, ditangani UKS')
ON CONFLICT (santri_id, tanggal) DO NOTHING;

-- 9. Kasus Santri & Izin Pulang
INSERT INTO public.kasus_santri (
  id, kode_kasus, santri_id, tanggal, kategori, kronologi, poin, sanksi, tindak_lanjut, status_pembinaan
) VALUES (
  '66666666-6666-4666-8666-000000000001', 'KSS-202612-001', '22222222-2222-4222-8222-000000000001',
  CURRENT_DATE - 3, 'Kedisiplinan Waktu', 'Terlambat hadir apel pagi asrama 10 menit', 5,
  'Membaca istighfar & merapikan sandal masjid', 'Sudah dibina oleh musyrif kamar', 'SELESAI'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.izin_pulang (
  id, kode_izin, santri_id, tanggal_keluar, alasan, batas_kembali, tanggal_kembali_aktual, status
) VALUES (
  '77777777-7777-4777-8777-000000000001', 'IZN-202611-001', '22222222-2222-4222-8222-000000000001',
  NOW() - INTERVAL '12 days', 'Menghadiri walimatul ursy kakak kandung', NOW() - INTERVAL '10 days',
  NOW() - INTERVAL '10 days' + INTERVAL '1 hour', 'SUDAH_KEMBALI'
)
ON CONFLICT (id) DO NOTHING;

-- 10. E-Rapor Resmi
INSERT INTO public.e_rapor (
  id, kode_rapor, santri_id, tahun_ajaran, semester, jenjang, nilai_mapel,
  nilai_mengaji, predikat_mengaji, capaian_hafalan, nilai_sikap, catatan_wali_kelas,
  rata_rata, predikat_akhir, status_publikasi
) VALUES
  (
    '88888888-8888-4888-8888-000000000001', 'RPR-202612-001', '22222222-2222-4222-8222-000000000001',
    '2026/2027', 'Ganjil', 'SMP',
    '[{"mapel":"Pendidikan Agama Islam & Fiqih","kkm":75,"nilai":92,"predikat":"A"},{"mapel":"Bahasa Arab","kkm":75,"nilai":88,"predikat":"B"},{"mapel":"Matematika","kkm":75,"nilai":86,"predikat":"B"},{"mapel":"IPA Terpadu","kkm":75,"nilai":90,"predikat":"A"},{"mapel":"Bahasa Indonesia","kkm":75,"nilai":89,"predikat":"B"},{"mapel":"Bahasa Inggris","kkm":75,"nilai":85,"predikat":"B"}]'::jsonb,
    94, 'A', 'Hafal Juz 30, Juz 29, dan Juz 1–3 dengan tajwid sangat baik',
    'Sangat Baik (Mumtaz)', 'Ananda Ahmad Zayd menunjukkan perkembangan akhlak dan hafalan yang sangat membanggakan. Pertahankan istiqamah murajaah.',
    89.14, 'B', 'DITERBITKAN'
  ),
  (
    '88888888-8888-4888-8888-000000000002', 'RPR-202612-002', '22222222-2222-4222-8222-000000000002',
    '2026/2027', 'Ganjil', 'TK',
    '[{"mapel":"Nilai Agama & Moral","kkm":70,"nilai":95,"predikat":"A"},{"mapel":"Motorik Halus & Kasar","kkm":70,"nilai":90,"predikat":"A"},{"mapel":"Kognitif & Berhitung Awal","kkm":70,"nilai":88,"predikat":"B"},{"mapel":"Bahasa & Komunikasi","kkm":70,"nilai":91,"predikat":"A"}]'::jsonb,
    92, 'A', 'Hafal 12 Surat Pendek & Doa Sehari-hari',
    'Sangat Baik', 'Ananda Aisyah ceria, mudah bersosialisasi, dan antusias mengikuti hafalan doa harian.',
    91.20, 'A', 'DITERBITKAN'
  )
ON CONFLICT (id) DO NOTHING;

-- 11. Agenda Kegiatan & Galeri Dokumentasi
INSERT INTO public.agenda_kegiatan (
  id, judul, deskripsi, kategori, jenjang_target, tanggal_mulai, tanggal_selesai, lokasi, is_publik
) VALUES
  (
    '99999999-9999-4999-8999-000000000001', 'Wisuda Tahfidz & Akhirussanah 2026/2027',
    'Pelepasan santri lulusan TK, TPA, SMP, dan SMA serta pemberian syahadah hafalan Al-Qur''an.',
    'PESANTREN', 'SEMUA', NOW() + INTERVAL '20 days', NOW() + INTERVAL '20 days' + INTERVAL '5 hours',
    'Masjid Jami'' & Aula Utama SIMA''HAD', true
  ),
  (
    '99999999-9999-4999-8999-000000000002', 'Pekan Ujian Tengah Semester & Setoran Hafalan',
    'Evaluasi capaian akademik formal dan setoran tahfidz semester ganjil.',
    'KELAS', 'SMP & SMA', NOW() + INTERVAL '7 days', NOW() + INTERVAL '12 days',
    'Gedung Sekolah Terpadu', true
  ),
  (
    '99999999-9999-4999-8999-000000000003', 'Pramuka & Outbound Santri Cinta Alam',
    'Pembinaan karakter kepemimpinan, kemandirian, dan kerja sama tim di alam terbuka.',
    'EKSTRAKURIKULER', 'SMP', NOW() + INTERVAL '14 days', NOW() + INTERVAL '14 days' + INTERVAL '6 hours',
    'Bumi Perkemahan Pesantren', true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.galeri_kegiatan (
  id, judul, ringkasan, konten, gambar_url, kategori, tanggal_kegiatan, is_publik
) VALUES
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
    'Halaqah Tahfidz Pagi di Masjid Jami'' Pesantren',
    'Santri SMP dan SMA mengikuti setoran hafalan Al-Qur''an ba''da Subuh bersama para asatidz.',
    'Program unggulan tahfidz harian dilaksanakan setiap ba''da Subuh dan Maghrib dengan bimbingan musyrif bersanad.',
    'https://images.unsplash.com/photo-1584551246679-0daf3d275d0f?auto=format&fit=crop&w=900&q=80',
    'Tahfidz', CURRENT_DATE - 5, true
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-000000000002',
    'Pembelajaran Sains & Laboratorium Terpadu',
    'Praktikum IPA santri SMA di laboratorium sains pesantren dengan metode eksperimen aktif.',
    'Integrasi ilmu syar''i dan sains modern membekali santri siap bersaing di perguruan tinggi unggulan.',
    'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=900&q=80',
    'Akademik', CURRENT_DATE - 9, true
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-000000000003',
    'Kegiatan Kreativitas & Edukasi TK-TPA Islam',
    'Keceriaan santri cilik TK dan TPA dalam belajar huruf hijaiyah dan motorik kreatif.',
    'Pendekatan bermain sambil belajar menanamkan kecintaan terhadap Al-Qur''an sejak usia dini.',
    'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=80',
    'TK & TPA', CURRENT_DATE - 12, true
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-000000000004',
    'Kajian Kitab Kuning & Muhadhoroh 3 Bahasa',
    'Latihan pidato Bahasa Arab, Inggris, dan Indonesia serta pendalaman kitab turats.',
    'Setiap malam Jumat santri melatih retorika dakwah dan penguasaan literatur klasik.',
    'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=900&q=80',
    'Ekstrakurikuler', CURRENT_DATE - 15, true
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-000000000005',
    'Olahraga Sunnah Panahan & Bela Diri Santri',
    'Pembinaan fisik dan ketangkasan santri melalui ekstrakurikuler memanah dan silat.',
    'Menjaga kebugaran jasmani sebagai bagian dari tarbiyah jasadiyah santri asrama.',
    'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80',
    'Ekstrakurikuler', CURRENT_DATE - 20, true
  )
ON CONFLICT (id) DO NOTHING;

-- 12. Periode Libur & Contoh Kunjungan / Kedatangan QRIS
INSERT INTO public.periode_libur (id, nama_libur, tanggal_mulai, batas_kembali, is_aktif) VALUES
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-000000000001',
    'Libur Tengah Semester Ganjil 2026',
    NOW() - INTERVAL '3 days',
    NOW() + INTERVAL '4 hours',
    true
  )
ON CONFLICT (id) DO NOTHING;

-- Contoh kunjungan aktif yang melewati batas 1 jam untuk pengujian pengingat 10 menit
INSERT INTO public.kunjungan_wali (
  id, kode_kunjungan, santri_id, nama_pengunjung, hubungan, jam_masuk, batas_waktu, status, reminder_count, metode_scan
) VALUES (
  'cccccccc-cccc-4ccc-8ccc-000000000001',
  'KNJ-202612-001',
  '22222222-2222-4222-8222-000000000001',
  'Bapak Hendra Wijaya',
  'Ayah Kandung',
  NOW() - INTERVAL '75 minutes',
  NOW() - INTERVAL '15 minutes',
  'LEWAT_BATAS',
  2,
  'QRIS'
)
ON CONFLICT (id) DO NOTHING;

-- 13. Helper Function untuk menautkan akun demo jika sudah dibuat di auth.users
CREATE OR REPLACE FUNCTION public.link_demo_accounts()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID;
  v_guru_id UUID;
  v_wali_id UUID;
BEGIN
  SELECT id INTO v_admin_id FROM auth.users WHERE email = 'admin@pesantren.com' LIMIT 1;
  SELECT id INTO v_guru_id FROM auth.users WHERE email = 'guru@pesantren.com' LIMIT 1;
  SELECT id INTO v_wali_id FROM auth.users WHERE email = 'wali@pesantren.com' LIMIT 1;

  IF v_admin_id IS NOT NULL THEN
    INSERT INTO public.profiles (id, email, nama_lengkap, role, no_hp)
    VALUES (v_admin_id, 'admin@pesantren.com', 'Admin Tata Usaha SIMA''HAD', 'ADMIN', '6281100000001')
    ON CONFLICT (id) DO UPDATE SET role = 'ADMIN', nama_lengkap = 'Admin Tata Usaha SIMA''HAD';
  END IF;

  IF v_guru_id IS NOT NULL THEN
    INSERT INTO public.profiles (id, email, nama_lengkap, role, no_hp)
    VALUES (v_guru_id, 'guru@pesantren.com', 'Ustadz Ahmad Fauzi (Wali Kelas)', 'GURU', '6281100000002')
    ON CONFLICT (id) DO UPDATE SET role = 'GURU', nama_lengkap = 'Ustadz Ahmad Fauzi (Wali Kelas)';
    UPDATE public.kelas SET wali_kelas_id = v_guru_id WHERE id IN (
      '11111111-1111-4111-8111-000000000001',
      '11111111-1111-4111-8111-000000000003'
    );
  END IF;

  IF v_wali_id IS NOT NULL THEN
    INSERT INTO public.profiles (id, email, nama_lengkap, role, no_hp)
    VALUES (v_wali_id, 'wali@pesantren.com', 'Bapak Hendra Wijaya (Wali Santri)', 'WALI', '6281211112222')
    ON CONFLICT (id) DO UPDATE SET role = 'WALI', nama_lengkap = 'Bapak Hendra Wijaya (Wali Santri)';
    UPDATE public.santri SET wali_id = v_wali_id WHERE id IN (
      '22222222-2222-4222-8222-000000000001',
      '22222222-2222-4222-8222-000000000002'
    );
    UPDATE public.kunjungan_wali SET wali_id = v_wali_id WHERE santri_id IN (
      '22222222-2222-4222-8222-000000000001',
      '22222222-2222-4222-8222-000000000002'
    );
  END IF;
END;
$$;

SELECT public.link_demo_accounts();

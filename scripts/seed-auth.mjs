/**
 * SIMA'HAD — Script Auto-Seed Akun Demo Supabase Auth (ADMIN, GURU, WALI)
 * Jalankan: node scripts/seed-auth.mjs
 * Memerlukan .env.local dengan NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY
 */
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('ERROR: NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO_USERS = [
  {
    email: 'admin@pesantren.com',
    password: process.env.DEMO_ADMIN_PASSWORD || 'SimahadAdmin2026!',
    nama_lengkap: "Admin Tata Usaha SIMA'HAD",
    role: 'ADMIN',
    no_hp: '6281100000001',
  },
  {
    email: 'guru@pesantren.com',
    password: process.env.DEMO_GURU_PASSWORD || 'SimahadGuru2026!',
    nama_lengkap: 'Ustadz Ahmad Fauzi (Wali Kelas)',
    role: 'GURU',
    no_hp: '6281100000002',
  },
  {
    email: 'wali@pesantren.com',
    password: process.env.DEMO_WALI_PASSWORD || 'SimahadWali2026!',
    nama_lengkap: 'Bapak Hendra Wijaya (Wali Santri)',
    role: 'WALI',
    no_hp: '6281211112222',
  },
];

async function main() {
  console.log("Memulai pembuatan akun demo SIMA'HAD...");
  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 200 });
  if (listErr) throw listErr;

  for (const userSpec of DEMO_USERS) {
    let existing = listData.users.find((u) => u.email?.toLowerCase() === userSpec.email.toLowerCase());
    if (!existing) {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: userSpec.email,
        password: userSpec.password,
        email_confirm: true,
        user_metadata: { nama_lengkap: userSpec.nama_lengkap },
      });
      if (createErr) throw createErr;
      existing = created.user;
      console.log(`+ Akun dibuat: ${userSpec.email} (${userSpec.role})`);
    } else {
      console.log(`= Akun sudah ada: ${userSpec.email}`);
    }

    const { error: profErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: existing.id,
          email: userSpec.email,
          nama_lengkap: userSpec.nama_lengkap,
          role: userSpec.role,
          no_hp: userSpec.no_hp,
        },
        { onConflict: 'id' }
      );
    if (profErr) throw profErr;
  }

  const { error: linkErr } = await supabase.rpc('link_demo_accounts');
  if (linkErr) {
    console.warn('Peringatan link_demo_accounts:', linkErr.message);
  } else {
    console.log('✓ Santri demo & kelas berhasil ditautkan ke akun Guru & Wali.');
  }
  console.log('Selesai! Akun siap diuji.');
}

main().catch((err) => {
  console.error('Gagal seeding auth:', err);
  process.exit(1);
});

# Panduan Setup Neon Database & Deploy ke Vercel

Dokumen ini menjelaskan cara menghubungkan **Sistem Manajemen ZIS TPQ / Pesantren Ulul Albab** ke **Neon Database (Serverless PostgreSQL)** dan men-deploy ke **Vercel**.

## 1. Struktur Folder Project

```text
├── .env.example          # Template variabel lingkungan (DATABASE_URL, APP_URL)
├── schema.sql            # DDL PostgreSQL (tabel, foreign key, index, constraint)
├── seed.sql              # Data dummy realistis (4 user, 6 donatur, 8 ZIS masuk, 5 penyaluran)
├── lib/
│   └── db.js             # Koneksi Neon Serverless (@neondatabase/serverless) + helper parameterized query
├── server.ts             # Server Express API + Vite dev middleware (port 3000)
├── index.html            # Entry HTML dengan Plus Jakarta Sans & Amiri
├── src/
│   ├── App.tsx           # Aplikasi utama (Login 1-Klik, Dashboard, Transaksi, Penyaluran, Kalkulator)
│   ├── components/       # Komponen modular (KuitansiModal, ChartPerPos, ZakatCalculator, dll.)
│   ├── types.ts          # Definisi tipe TypeScript
│   └── index.css         # Konfigurasi Tailwind v4 + CSS variables Light/Dark + @media print
└── package.json
```

## 2. Setup Neon Database (Serverless PostgreSQL)

1. Buat akun atau login ke [Neon Console](https://console.neon.tech).
2. Buat project baru (misal: `zis-ulul-albab`, region **Singapore** `ap-southeast-1` agar latensi rendah dari Indonesia).
3. Salin **Connection String** dari menu **Connection Details** (format: `postgresql://USER:PASSWORD@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`).
4. Buka **SQL Editor** di Neon Console:
   - Paste seluruh isi `schema.sql` lalu klik **Run**.
   - Paste seluruh isi `seed.sql` lalu klik **Run**.
5. Verifikasi dengan query: `SELECT role, username FROM users;` dan `SELECT kode_kuitansi, jenis_dana, nominal FROM transaksi_zis_masuk;`.

## 3. Menjalankan Secara Lokal / Preview

1. Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
2. Isi `DATABASE_URL` pada `.env` (jangan pernah commit `.env` ke Git atau menaruhnya di variabel `VITE_*`).
3. Jalankan:
   ```bash
   npm install
   npm run dev
   ```
   *(Catatan: Apabila `DATABASE_URL` belum diisi saat mode pratinjau cepat, server secara otomatis menggunakan store data bawaan yang identik dengan `seed.sql` agar UI dan seluruh fitur tetap dapat diuji langsung. Begitu `DATABASE_URL` tersedia, seluruh query berjalan langsung ke Neon PostgreSQL secara real-time.)*

## 4. Deploy ke Vercel

1. Push repository ke GitHub/GitLab.
2. Buka [Vercel Dashboard](https://vercel.com) → **Add New Project** → pilih repository ini.
3. Pada bagian **Environment Variables**, tambahkan:
   - `DATABASE_URL` = Connection string Neon PostgreSQL Anda.
   - `SESSION_SECRET` = String acak panjang (misal output `openssl rand -hex 32`) untuk penandatanganan token sesi.
4. Klik **Deploy**. Pastikan koneksi SSL Neon (`?sslmode=require`) tetap aktif pada `DATABASE_URL`.

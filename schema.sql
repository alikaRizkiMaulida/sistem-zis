-- =============================================================================
-- SKEMA DATABASE POSTGRESQL (NEON SERVERLESS)
-- Sistem Manajemen Zakat, Infaq, dan Shadaqah (ZIS)
-- TPQ / Pesantren Ulul Albab — Yayasan Adrikma Ulul Albab, Cileungsi - Bogor
-- =============================================================================

-- 1. Tabel Pengguna & Role Akses (RBAC)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nama_lengkap VARCHAR(150) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'amil', 'kepsek', 'donatur')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 2. Tabel Donatur / Muzakki
CREATE TABLE IF NOT EXISTS donatur (
  id SERIAL PRIMARY KEY,
  nama_donatur VARCHAR(150) NOT NULL,
  tipe VARCHAR(20) NOT NULL CHECK (tipe IN ('perorangan', 'instansi', 'hamba_allah')),
  no_wa VARCHAR(30),
  alamat TEXT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_donatur_user_id ON donatur(user_id);
CREATE INDEX IF NOT EXISTS idx_donatur_tipe ON donatur(tipe);

-- 3. Tabel Penerimaan Dana ZIS (Transaksi Masuk)
CREATE TABLE IF NOT EXISTS transaksi_zis_masuk (
  id SERIAL PRIMARY KEY,
  kode_kuitansi VARCHAR(32) NOT NULL UNIQUE,
  donatur_id INTEGER NOT NULL REFERENCES donatur(id) ON DELETE RESTRICT,
  jenis_dana VARCHAR(20) NOT NULL CHECK (jenis_dana IN ('zakat_fitrah', 'zakat_maal', 'infaq', 'shadaqah')),
  nominal NUMERIC(15, 2) NOT NULL CHECK (nominal > 0),
  metode_bayar VARCHAR(20) NOT NULL CHECK (metode_bayar IN ('tunai', 'transfer_bank', 'qris')),
  keterangan TEXT,
  dicatat_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
  tanggal_transaksi DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_zis_masuk_jenis_tanggal ON transaksi_zis_masuk(jenis_dana, tanggal_transaksi DESC);
CREATE INDEX IF NOT EXISTS idx_zis_masuk_donatur ON transaksi_zis_masuk(donatur_id);
CREATE INDEX IF NOT EXISTS idx_zis_masuk_tanggal ON transaksi_zis_masuk(tanggal_transaksi DESC);

-- 4. Tabel Penyaluran Dana ZIS (Pengeluaran ke Mustahik / Program)
CREATE TABLE IF NOT EXISTS penyaluran_zis (
  id SERIAL PRIMARY KEY,
  kode_penyaluran VARCHAR(32) NOT NULL UNIQUE,
  nama_penerima VARCHAR(180) NOT NULL,
  asnaf_kategori VARCHAR(30) NOT NULL CHECK (
    asnaf_kategori IN (
      'fakir_miskin',
      'fisabilillah',
      'gharim',
      'ibnu_sabil',
      'beasiswa_santri',
      'operasional_tpq'
    )
  ),
  sumber_dana VARCHAR(20) NOT NULL CHECK (sumber_dana IN ('zakat_fitrah', 'zakat_maal', 'infaq', 'shadaqah')),
  nominal NUMERIC(15, 2) NOT NULL CHECK (nominal > 0),
  keterangan TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu_acc' CHECK (status IN ('menunggu_acc', 'disetujui', 'disalurkan')),
  disetujui_oleh INTEGER REFERENCES users(id) ON DELETE SET NULL,
  tanggal_penyaluran DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_penyaluran_sumber_status ON penyaluran_zis(sumber_dana, status);
CREATE INDEX IF NOT EXISTS idx_penyaluran_tanggal ON penyaluran_zis(tanggal_penyaluran DESC);

-- =============================================================================
-- SEED DATA REALISTIS (SIAP PASTE KE NEON SQL EDITOR)
-- Sistem Manajemen ZIS TPQ / Pesantren Ulul Albab
-- =============================================================================

BEGIN;

TRUNCATE TABLE penyaluran_zis, transaksi_zis_masuk, donatur, users RESTART IDENTITY CASCADE;

-- 1. Akun User Demo (Password ter-hash menggunakan scrypt)
-- Akun Demo:
--   admin   / admin123
--   amil    / amil123
--   kepsek  / kepsek123
--   donatur / donatur123
INSERT INTO users (username, password_hash, nama_lengkap, role) VALUES
  ('admin',   'scrypt$dffdaaa7ffca3490c12201365afa2b09$c4052e1a5a896f468e3ad5981a55a8035fe5df2b0cadee74dfa641268f489624b18bf94f6761771fefb1c2b157f01c805c6a3dfbca7f2725e56fe1c3aed5e34d', 'Administrator Yayasan Ulul Albab', 'admin'),
  ('amil',    'scrypt$1447f8f338f131effc46b5413be31457$64c9170d5925fdb4c52a49d61948b83a1fa2c0955fd32645c4ea387592e55194ade77aebe34b4c2170af451a74f7628647f905c31f365b30437902bab5e80b65', 'Ust. Ahmad Fauzi (Amil / Bendahara)', 'amil'),
  ('kepsek',  'scrypt$8f449c571e03e10dcaf568f219da4368$b6e213891795b53b28ef6f6b72108a00d50affe49f88951abfc740cd899b669844682457cbe6322c6dc9a38e3dcacc9b060f3adcdb2aff666f5765b714d3ff63', 'KH. Muhammad Ridwan (Pengasuh)', 'kepsek'),
  ('donatur', 'scrypt$5268f5ecd99dc818f98ac3220e7a5166$edce765381dda67d58c8865c57cdd81d5868120ae07437fbcbaaa5ef237296cfe7c8d054d6e35f92fa4597d486f7c94315851be83f31951c1fb8bf8cf9f6d528', 'Bpk. Hendra Wijaya', 'donatur');

-- 2. Data 6 Donatur / Muzakki
INSERT INTO donatur (nama_donatur, tipe, no_wa, alamat, user_id) VALUES
  ('Bpk. Hendra Wijaya',         'perorangan',  '6281234567890', 'Perum Harvest City Cluster Sakura Blok B2, Cileungsi, Bogor', 4),
  ('Ibu Siti Aminah',            'perorangan',  '6281398765432', 'Jl. Raya Narogong Km 19, Cileungsi, Bogor', NULL),
  ('Hamba Allah',                'hamba_allah', NULL,            'Anonim (Tanpa Identitas)', NULL),
  ('Keluarga Besar Bpk. Rahmat', 'perorangan',  '6285611223344', 'Metland Transyogi Cluster Eboni No. 14, Cileungsi', NULL),
  ('PT Berkah Mandiri',          'instansi',    '6282199887766', 'Kawasan Industri Cileungsi Kidul Kav. 8, Bogor', NULL),
  ('Ibu Dewi Sartika',           'perorangan',  '6287755443322', 'Kota Wisata Cibubur Zona Amerika, Gunung Putri, Bogor', NULL);

-- 3. Data 8 Transaksi ZIS Masuk
INSERT INTO transaksi_zis_masuk (kode_kuitansi, donatur_id, jenis_dana, nominal, metode_bayar, keterangan, dicatat_oleh, tanggal_transaksi) VALUES
  ('ZIS-2026-0001', 1, 'zakat_maal',   12500000, 'transfer_bank', 'Zakat Maal tahunan 2,5% atas simpanan usaha', 2, '2026-03-02'),
  ('ZIS-2026-0002', 2, 'zakat_fitrah',  450000,  'tunai',         'Zakat Fitrah keluarga (10 jiwa @ Rp45.000)', 2, '2026-03-08'),
  ('ZIS-2026-0003', 3, 'infaq',         3500000,  'qris',          'Infaq pembangunan ruang kelas TPQ lantai 2', 2, '2026-03-10'),
  ('ZIS-2026-0004', 4, 'zakat_fitrah',  720000,  'transfer_bank', 'Zakat Fitrah Keluarga Besar Bpk. Rahmat (16 jiwa)', 2, '2026-03-14'),
  ('ZIS-2026-0005', 5, 'zakat_maal',   18000000, 'transfer_bank', 'Zakat Maal perusahaan kuartal I', 2, '2026-03-18'),
  ('ZIS-2026-0006', 6, 'shadaqah',      2250000,  'qris',          'Shadaqah untuk program buka puasa & sahur santri yatim', 2, '2026-03-21'),
  ('ZIS-2026-0007', 1, 'infaq',         5000000,  'transfer_bank', 'Infaq rutin bulanan operasional pengajar TPQ', 2, '2026-03-25'),
  ('ZIS-2026-0008', 3, 'shadaqah',      1750000,  'tunai',         'Shadaqah jariyah pengadaan Al-Quran & Iqra', 2, '2026-03-29');

-- 4. Data 5 Penyaluran ZIS ke Mustahik & Program
INSERT INTO penyaluran_zis (kode_penyaluran, nama_penerima, asnaf_kategori, sumber_dana, nominal, keterangan, status, disetujui_oleh, tanggal_penyaluran) VALUES
  ('SLR-2026-0001', 'Santunan Fakir Miskin Cileungsi (45 KK)',   'fakir_miskin',    'zakat_fitrah',  900000,  'Paket beras 10 kg & sembako untuk dhuafa sekitar TPQ', 'disalurkan',   3, '2026-03-16'),
  ('SLR-2026-0002', 'Beasiswa Santri Tahfidz Ulul Albab',          'beasiswa_santri', 'zakat_maal',   8500000,  'Beasiswa mukim & kitab untuk 17 santri yatim/dhuafa',   'disalurkan',   3, '2026-03-20'),
  ('SLR-2026-0003', 'Pengadaan Mushaf Al-Qur''an & Buku Iqra',     'fisabilillah',    'shadaqah',     1500000,  'Pembelian 60 mushaf Al-Quran standar Utsmani',          'disetujui',    3, '2026-03-27'),
  ('SLR-2026-0004', 'Bantuan Operasional TPQ & Kafalah Ustadz',    'operasional_tpq', 'infaq',        3200000,  'Kafalah 8 guru ngaji TPQ dan perawatan ruang kelas',    'disalurkan',   3, '2026-03-28'),
  ('SLR-2026-0005', 'Bantuan Pelunasan Utang Keluarga Dhuafa',     'gharim',          'zakat_maal',   3000000,  'Verifikasi pengajuan bantuan gharim warga Cileungsi',   'menunggu_acc', NULL, '2026-03-30');

COMMIT;

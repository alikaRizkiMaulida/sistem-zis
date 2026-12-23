import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { isNeonConfigured, sql } from './lib/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

// Ephemeral or deterministic fallback secret for signing session tokens when SESSION_SECRET is unset
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : process.env.DATABASE_URL
    ? crypto
        .createHmac('sha256', 'zis-ulul-albab-session-v1')
        .update(process.env.DATABASE_URL)
        .digest('hex')
    : crypto.randomBytes(32).toString('hex');

const VALID_ROLES = ['admin', 'amil', 'kepsek', 'donatur'] as const;
const VALID_DONATUR_TIPE = ['perorangan', 'instansi', 'hamba_allah'] as const;
const VALID_JENIS_DANA = ['zakat_fitrah', 'zakat_maal', 'infaq', 'shadaqah'] as const;
const VALID_METODE_BAYAR = ['tunai', 'transfer_bank', 'qris'] as const;
const VALID_ASNAF = [
  'fakir_miskin',
  'fisabilillah',
  'gharim',
  'ibnu_sabil',
  'beasiswa_santri',
  'operasional_tpq',
] as const;
const VALID_PENYALURAN_STATUS = ['menunggu_acc', 'disetujui', 'disalurkan'] as const;

type Role = (typeof VALID_ROLES)[number];
type DonaturTipe = (typeof VALID_DONATUR_TIPE)[number];
type JenisDana = (typeof VALID_JENIS_DANA)[number];
type MetodeBayar = (typeof VALID_METODE_BAYAR)[number];
type AsnafKategori = (typeof VALID_ASNAF)[number];
type PenyaluranStatus = (typeof VALID_PENYALURAN_STATUS)[number];

interface AuthUser {
  id: number;
  username: string;
  nama_lengkap: string;
  role: Role;
}

interface StoredUser extends AuthUser {
  password_hash: string;
  created_at: string;
}

interface StoredDonatur {
  id: number;
  nama_donatur: string;
  tipe: DonaturTipe;
  no_wa: string | null;
  alamat: string | null;
  user_id: number | null;
  created_at: string;
}

interface StoredTransaksiMasuk {
  id: number;
  kode_kuitansi: string;
  donatur_id: number;
  jenis_dana: JenisDana;
  nominal: number;
  metode_bayar: MetodeBayar;
  keterangan: string | null;
  dicatat_oleh: number | null;
  tanggal_transaksi: string;
  created_at: string;
}

interface StoredPenyaluran {
  id: number;
  kode_penyaluran: string;
  nama_penerima: string;
  asnaf_kategori: AsnafKategori;
  sumber_dana: JenisDana;
  nominal: number;
  keterangan: string | null;
  status: PenyaluranStatus;
  disetujui_oleh: number | null;
  tanggal_penyaluran: string;
  created_at: string;
}

interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

// -----------------------------------------------------------------------------
// Password Hashing & Token Helpers (scrypt + HMAC-SHA256)
// -----------------------------------------------------------------------------
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(user: AuthUser): string {
  const payload = {
    id: user.id,
    username: user.username,
    nama_lengkap: user.nama_lengkap,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24, // 24 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): AuthUser | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    if (!VALID_ROLES.includes(payload.role)) return null;
    return {
      id: Number(payload.id),
      username: String(payload.username),
      nama_lengkap: String(payload.nama_lengkap),
      role: payload.role,
    };
  } catch {
    return null;
  }
}

// -----------------------------------------------------------------------------
// In-Memory Seed Store (digunakan saat DATABASE_URL belum dikonfigurasi di preview)
// -----------------------------------------------------------------------------
function createInitialStore() {
  const users: StoredUser[] = [
    {
      id: 1,
      username: 'admin',
      password_hash:
        'scrypt$dffdaaa7ffca3490c12201365afa2b09$c4052e1a5a896f468e3ad5981a55a8035fe5df2b0cadee74dfa641268f489624b18bf94f6761771fefb1c2b157f01c805c6a3dfbca7f2725e56fe1c3aed5e34d',
      nama_lengkap: 'Administrator Yayasan Ulul Albab',
      role: 'admin',
      created_at: '2026-03-01T08:00:00.000Z',
    },
    {
      id: 2,
      username: 'amil',
      password_hash:
        'scrypt$1447f8f338f131effc46b5413be31457$64c9170d5925fdb4c52a49d61948b83a1fa2c0955fd32645c4ea387592e55194ade77aebe34b4c2170af451a74f7628647f905c31f365b30437902bab5e80b65',
      nama_lengkap: 'Ust. Ahmad Fauzi (Amil / Bendahara)',
      role: 'amil',
      created_at: '2026-03-01T08:00:00.000Z',
    },
    {
      id: 3,
      username: 'kepsek',
      password_hash:
        'scrypt$8f449c571e03e10dcaf568f219da4368$b6e213891795b53b28ef6f6b72108a00d50affe49f88951abfc740cd899b669844682457cbe6322c6dc9a38e3dcacc9b060f3adcdb2aff666f5765b714d3ff63',
      nama_lengkap: 'KH. Muhammad Ridwan (Pengasuh)',
      role: 'kepsek',
      created_at: '2026-03-01T08:00:00.000Z',
    },
    {
      id: 4,
      username: 'donatur',
      password_hash:
        'scrypt$5268f5ecd99dc818f98ac3220e7a5166$edce765381dda67d58c8865c57cdd81d5868120ae07437fbcbaaa5ef237296cfe7c8d054d6e35f92fa4597d486f7c94315851be83f31951c1fb8bf8cf9f6d528',
      nama_lengkap: 'Bpk. Hendra Wijaya',
      role: 'donatur',
      created_at: '2026-03-01T08:00:00.000Z',
    },
  ];

  const donatur: StoredDonatur[] = [
    {
      id: 1,
      nama_donatur: 'Bpk. Hendra Wijaya',
      tipe: 'perorangan',
      no_wa: '6281234567890',
      alamat: 'Perum Harvest City Cluster Sakura Blok B2, Cileungsi, Bogor',
      user_id: 4,
      created_at: '2026-03-01T09:00:00.000Z',
    },
    {
      id: 2,
      nama_donatur: 'Ibu Siti Aminah',
      tipe: 'perorangan',
      no_wa: '6281398765432',
      alamat: 'Jl. Raya Narogong Km 19, Cileungsi, Bogor',
      user_id: null,
      created_at: '2026-03-02T09:00:00.000Z',
    },
    {
      id: 3,
      nama_donatur: 'Hamba Allah',
      tipe: 'hamba_allah',
      no_wa: null,
      alamat: 'Anonim (Tanpa Identitas)',
      user_id: null,
      created_at: '2026-03-03T09:00:00.000Z',
    },
    {
      id: 4,
      nama_donatur: 'Keluarga Besar Bpk. Rahmat',
      tipe: 'perorangan',
      no_wa: '6285611223344',
      alamat: 'Metland Transyogi Cluster Eboni No. 14, Cileungsi',
      user_id: null,
      created_at: '2026-03-04T09:00:00.000Z',
    },
    {
      id: 5,
      nama_donatur: 'PT Berkah Mandiri',
      tipe: 'instansi',
      no_wa: '6282199887766',
      alamat: 'Kawasan Industri Cileungsi Kidul Kav. 8, Bogor',
      user_id: null,
      created_at: '2026-03-05T09:00:00.000Z',
    },
    {
      id: 6,
      nama_donatur: 'Ibu Dewi Sartika',
      tipe: 'perorangan',
      no_wa: '6287755443322',
      alamat: 'Kota Wisata Cibubur Zona Amerika, Gunung Putri, Bogor',
      user_id: null,
      created_at: '2026-03-06T09:00:00.000Z',
    },
  ];

  const transaksiMasuk: StoredTransaksiMasuk[] = [
    {
      id: 1,
      kode_kuitansi: 'ZIS-2026-0001',
      donatur_id: 1,
      jenis_dana: 'zakat_maal',
      nominal: 12500000,
      metode_bayar: 'transfer_bank',
      keterangan: 'Zakat Maal tahunan 2,5% atas simpanan usaha',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-02',
      created_at: '2026-03-02T10:15:00.000Z',
    },
    {
      id: 2,
      kode_kuitansi: 'ZIS-2026-0002',
      donatur_id: 2,
      jenis_dana: 'zakat_fitrah',
      nominal: 450000,
      metode_bayar: 'tunai',
      keterangan: 'Zakat Fitrah keluarga (10 jiwa @ Rp45.000)',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-08',
      created_at: '2026-03-08T11:20:00.000Z',
    },
    {
      id: 3,
      kode_kuitansi: 'ZIS-2026-0003',
      donatur_id: 3,
      jenis_dana: 'infaq',
      nominal: 3500000,
      metode_bayar: 'qris',
      keterangan: 'Infaq pembangunan ruang kelas TPQ lantai 2',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-10',
      created_at: '2026-03-10T14:05:00.000Z',
    },
    {
      id: 4,
      kode_kuitansi: 'ZIS-2026-0004',
      donatur_id: 4,
      jenis_dana: 'zakat_fitrah',
      nominal: 720000,
      metode_bayar: 'transfer_bank',
      keterangan: 'Zakat Fitrah Keluarga Besar Bpk. Rahmat (16 jiwa)',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-14',
      created_at: '2026-03-14T09:45:00.000Z',
    },
    {
      id: 5,
      kode_kuitansi: 'ZIS-2026-0005',
      donatur_id: 5,
      jenis_dana: 'zakat_maal',
      nominal: 18000000,
      metode_bayar: 'transfer_bank',
      keterangan: 'Zakat Maal perusahaan kuartal I',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-18',
      created_at: '2026-03-18T13:30:00.000Z',
    },
    {
      id: 6,
      kode_kuitansi: 'ZIS-2026-0006',
      donatur_id: 6,
      jenis_dana: 'shadaqah',
      nominal: 2250000,
      metode_bayar: 'qris',
      keterangan: 'Shadaqah untuk program buka puasa & sahur santri yatim',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-21',
      created_at: '2026-03-21T16:10:00.000Z',
    },
    {
      id: 7,
      kode_kuitansi: 'ZIS-2026-0007',
      donatur_id: 1,
      jenis_dana: 'infaq',
      nominal: 5000000,
      metode_bayar: 'transfer_bank',
      keterangan: 'Infaq rutin bulanan operasional pengajar TPQ',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-25',
      created_at: '2026-03-25T10:00:00.000Z',
    },
    {
      id: 8,
      kode_kuitansi: 'ZIS-2026-0008',
      donatur_id: 3,
      jenis_dana: 'shadaqah',
      nominal: 1750000,
      metode_bayar: 'tunai',
      keterangan: 'Shadaqah jariyah pengadaan Al-Quran & Iqra',
      dicatat_oleh: 2,
      tanggal_transaksi: '2026-03-29',
      created_at: '2026-03-29T15:40:00.000Z',
    },
  ];

  const penyaluran: StoredPenyaluran[] = [
    {
      id: 1,
      kode_penyaluran: 'SLR-2026-0001',
      nama_penerima: 'Santunan Fakir Miskin Cileungsi (45 KK)',
      asnaf_kategori: 'fakir_miskin',
      sumber_dana: 'zakat_fitrah',
      nominal: 900000,
      keterangan: 'Paket beras 10 kg & sembako untuk dhuafa sekitar TPQ',
      status: 'disalurkan',
      disetujui_oleh: 3,
      tanggal_penyaluran: '2026-03-16',
      created_at: '2026-03-16T09:00:00.000Z',
    },
    {
      id: 2,
      kode_penyaluran: 'SLR-2026-0002',
      nama_penerima: 'Beasiswa Santri Tahfidz Ulul Albab',
      asnaf_kategori: 'beasiswa_santri',
      sumber_dana: 'zakat_maal',
      nominal: 8500000,
      keterangan: 'Beasiswa mukim & kitab untuk 17 santri yatim/dhuafa',
      status: 'disalurkan',
      disetujui_oleh: 3,
      tanggal_penyaluran: '2026-03-20',
      created_at: '2026-03-20T11:30:00.000Z',
    },
    {
      id: 3,
      kode_penyaluran: 'SLR-2026-0003',
      nama_penerima: "Pengadaan Mushaf Al-Qur'an & Buku Iqra",
      asnaf_kategori: 'fisabilillah',
      sumber_dana: 'shadaqah',
      nominal: 1500000,
      keterangan: 'Pembelian 60 mushaf Al-Quran standar Utsmani',
      status: 'disetujui',
      disetujui_oleh: 3,
      tanggal_penyaluran: '2026-03-27',
      created_at: '2026-03-27T13:15:00.000Z',
    },
    {
      id: 4,
      kode_penyaluran: 'SLR-2026-0004',
      nama_penerima: 'Bantuan Operasional TPQ & Kafalah Ustadz',
      asnaf_kategori: 'operasional_tpq',
      sumber_dana: 'infaq',
      nominal: 3200000,
      keterangan: 'Kafalah 8 guru ngaji TPQ dan perawatan ruang kelas',
      status: 'disalurkan',
      disetujui_oleh: 3,
      tanggal_penyaluran: '2026-03-28',
      created_at: '2026-03-28T15:00:00.000Z',
    },
    {
      id: 5,
      kode_penyaluran: 'SLR-2026-0005',
      nama_penerima: 'Bantuan Pelunasan Utang Keluarga Dhuafa',
      asnaf_kategori: 'gharim',
      sumber_dana: 'zakat_maal',
      nominal: 3000000,
      keterangan: 'Verifikasi pengajuan bantuan gharim warga Cileungsi',
      status: 'menunggu_acc',
      disetujui_oleh: null,
      tanggal_penyaluran: '2026-03-30',
      created_at: '2026-03-30T10:00:00.000Z',
    },
  ];

  return {
    users,
    donatur,
    transaksiMasuk,
    penyaluran,
    seq: { users: 5, donatur: 7, masuk: 9, penyaluran: 6 },
  };
}

let memoryStore = createInitialStore();

// -----------------------------------------------------------------------------
// Validation & Formatting Helpers
// -----------------------------------------------------------------------------
function normalizeWa(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function isIsoDate(val?: string | null): val is string {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}$/.test(val));
}

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// -----------------------------------------------------------------------------
// Auth & RBAC Middleware
// -----------------------------------------------------------------------------
function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const user = verifySessionToken(token);
    if (user) req.user = user;
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan login terlebih dahulu.' });
    return;
  }
  const token = header.slice(7).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login ulang.' });
    return;
  }
  req.user = user;
  next();
}

function requireRoles(...roles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk tindakan ini.' });
      return;
    }
    next();
  };
}

// -----------------------------------------------------------------------------
// Balance & Stats Aggregation (Shared logic for Neon & Memory Store)
// -----------------------------------------------------------------------------
async function computeStats() {
  const posList: JenisDana[] = ['zakat_fitrah', 'zakat_maal', 'infaq', 'shadaqah'];

  if (isNeonConfigured()) {
    const masukRows = await sql`
      SELECT jenis_dana, COALESCE(SUM(nominal), 0)::numeric AS total, COUNT(*)::int AS jumlah
      FROM transaksi_zis_masuk
      GROUP BY jenis_dana
    `;
    const keluarRows = await sql`
      SELECT
        sumber_dana,
        COALESCE(SUM(CASE WHEN status IN ('disetujui', 'disalurkan') THEN nominal ELSE 0 END), 0)::numeric AS total_disetujui,
        COALESCE(SUM(CASE WHEN status = 'disalurkan' THEN nominal ELSE 0 END), 0)::numeric AS total_disalurkan,
        COALESCE(SUM(CASE WHEN status = 'menunggu_acc' THEN nominal ELSE 0 END), 0)::numeric AS total_menunggu,
        COUNT(*)::int AS jumlah
      FROM penyaluran_zis
      GROUP BY sumber_dana
    `;

    const masukMap = new Map(masukRows.map((r: Record<string, unknown>) => [String(r.jenis_dana), r]));
    const keluarMap = new Map(keluarRows.map((r: Record<string, unknown>) => [String(r.sumber_dana), r]));

    const perPos = posList.map((pos) => {
      const m = masukMap.get(pos) as Record<string, unknown> | undefined;
      const k = keluarMap.get(pos) as Record<string, unknown> | undefined;
      const masuk = Number(m?.total || 0);
      const disalurkanReal = Number(k?.total_disalurkan || 0);
      const disetujuiDanDisalurkan = Number(k?.total_disetujui || 0);
      const menungguAcc = Number(k?.total_menunggu || 0);
      return {
        jenis_dana: pos,
        total_masuk: masuk,
        total_disalurkan: disetujuiDanDisalurkan,
        total_disalurkan_real: disalurkanReal,
        total_menunggu_acc: menungguAcc,
        saldo_bersih: masuk - disetujuiDanDisalurkan,
        saldo_tersedia: masuk - disetujuiDanDisalurkan - menungguAcc,
        jumlah_transaksi_masuk: Number(m?.jumlah || 0),
        jumlah_penyaluran: Number(k?.jumlah || 0),
      };
    });

    const totals = perPos.reduce(
      (acc, item) => ({
        total_masuk: acc.total_masuk + item.total_masuk,
        total_disalurkan: acc.total_disalurkan + item.total_disalurkan,
        total_disalurkan_real: acc.total_disalurkan_real + item.total_disalurkan_real,
        total_menunggu_acc: acc.total_menunggu_acc + item.total_menunggu_acc,
        saldo_bersih: acc.saldo_bersih + item.saldo_bersih,
        saldo_tersedia: acc.saldo_tersedia + item.saldo_tersedia,
      }),
      {
        total_masuk: 0,
        total_disalurkan: 0,
        total_disalurkan_real: 0,
        total_menunggu_acc: 0,
        saldo_bersih: 0,
        saldo_tersedia: 0,
      }
    );

    const [counts] = await sql`
      SELECT
        (SELECT COUNT(*)::int FROM donatur) AS total_donatur,
        (SELECT COUNT(*)::int FROM transaksi_zis_masuk) AS total_transaksi_masuk,
        (SELECT COUNT(*)::int FROM penyaluran_zis) AS total_penyaluran,
        (SELECT COUNT(*)::int FROM penyaluran_zis WHERE status = 'menunggu_acc') AS antrean_acc
    `;

    return { per_pos: perPos, totals, counts };
  }

  // Fallback in-memory calculation
  const perPos = posList.map((pos) => {
    const masukItems = memoryStore.transaksiMasuk.filter((t) => t.jenis_dana === pos);
    const keluarItems = memoryStore.penyaluran.filter((p) => p.sumber_dana === pos);
    const masuk = masukItems.reduce((sum, t) => sum + Number(t.nominal), 0);
    const disalurkanReal = keluarItems
      .filter((p) => p.status === 'disalurkan')
      .reduce((sum, p) => sum + Number(p.nominal), 0);
    const disetujuiDanDisalurkan = keluarItems
      .filter((p) => p.status === 'disetujui' || p.status === 'disalurkan')
      .reduce((sum, p) => sum + Number(p.nominal), 0);
    const menungguAcc = keluarItems
      .filter((p) => p.status === 'menunggu_acc')
      .reduce((sum, p) => sum + Number(p.nominal), 0);

    return {
      jenis_dana: pos,
      total_masuk: masuk,
      total_disalurkan: disetujuiDanDisalurkan,
      total_disalurkan_real: disalurkanReal,
      total_menunggu_acc: menungguAcc,
      saldo_bersih: masuk - disetujuiDanDisalurkan,
      saldo_tersedia: masuk - disetujuiDanDisalurkan - menungguAcc,
      jumlah_transaksi_masuk: masukItems.length,
      jumlah_penyaluran: keluarItems.length,
    };
  });

  const totals = perPos.reduce(
    (acc, item) => ({
      total_masuk: acc.total_masuk + item.total_masuk,
      total_disalurkan: acc.total_disalurkan + item.total_disalurkan,
      total_disalurkan_real: acc.total_disalurkan_real + item.total_disalurkan_real,
      total_menunggu_acc: acc.total_menunggu_acc + item.total_menunggu_acc,
      saldo_bersih: acc.saldo_bersih + item.saldo_bersih,
      saldo_tersedia: acc.saldo_tersedia + item.saldo_tersedia,
    }),
    {
      total_masuk: 0,
      total_disalurkan: 0,
      total_disalurkan_real: 0,
      total_menunggu_acc: 0,
      saldo_bersih: 0,
      saldo_tersedia: 0,
    }
  );

  return {
    per_pos: perPos,
    totals,
    counts: {
      total_donatur: memoryStore.donatur.length,
      total_transaksi_masuk: memoryStore.transaksiMasuk.length,
      total_penyaluran: memoryStore.penyaluran.length,
      antrean_acc: memoryStore.penyaluran.filter((p) => p.status === 'menunggu_acc').length,
    },
  };
}

// -----------------------------------------------------------------------------
// Auto-Bootstrap Schema & Seed Data for Empty Neon PostgreSQL Databases
// -----------------------------------------------------------------------------
async function seedNeonFromInitialStore() {
  const initial = createInitialStore();
  for (const u of initial.users) {
    await sql`
      INSERT INTO users (id, username, password_hash, nama_lengkap, role)
      VALUES (${u.id}, ${u.username}, ${u.password_hash}, ${u.nama_lengkap}, ${u.role})
      ON CONFLICT (id) DO NOTHING
    `;
  }
  for (const d of initial.donatur) {
    await sql`
      INSERT INTO donatur (id, nama_donatur, tipe, no_wa, alamat, user_id)
      VALUES (${d.id}, ${d.nama_donatur}, ${d.tipe}, ${d.no_wa}, ${d.alamat}, ${d.user_id})
      ON CONFLICT (id) DO NOTHING
    `;
  }
  for (const t of initial.transaksiMasuk) {
    await sql`
      INSERT INTO transaksi_zis_masuk (id, kode_kuitansi, donatur_id, jenis_dana, nominal, metode_bayar, keterangan, dicatat_oleh, tanggal_transaksi)
      VALUES (${t.id}, ${t.kode_kuitansi}, ${t.donatur_id}, ${t.jenis_dana}, ${t.nominal}, ${t.metode_bayar}, ${t.keterangan}, ${t.dicatat_oleh}, ${t.tanggal_transaksi}::date)
      ON CONFLICT (id) DO NOTHING
    `;
  }
  for (const p of initial.penyaluran) {
    await sql`
      INSERT INTO penyaluran_zis (id, kode_penyaluran, nama_penerima, asnaf_kategori, sumber_dana, nominal, keterangan, status, disetujui_oleh, tanggal_penyaluran)
      VALUES (${p.id}, ${p.kode_penyaluran}, ${p.nama_penerima}, ${p.asnaf_kategori}, ${p.sumber_dana}, ${p.nominal}, ${p.keterangan}, ${p.status}, ${p.disetujui_oleh}, ${p.tanggal_penyaluran}::date)
      ON CONFLICT (id) DO NOTHING
    `;
  }
  await sql`SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id), 1) FROM users))`;
  await sql`SELECT setval('donatur_id_seq', (SELECT COALESCE(MAX(id), 1) FROM donatur))`;
  await sql`SELECT setval('transaksi_zis_masuk_id_seq', (SELECT COALESCE(MAX(id), 1) FROM transaksi_zis_masuk))`;
  await sql`SELECT setval('penyaluran_zis_id_seq', (SELECT COALESCE(MAX(id), 1) FROM penyaluran_zis))`;
}

let neonInitDone = false;
let neonInitPromise: Promise<void> | null = null;

async function ensureNeonReady(): Promise<void> {
  if (!isNeonConfigured() || neonInitDone) return;
  if (neonInitPromise) return neonInitPromise;

  neonInitPromise = (async () => {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          username VARCHAR(64) NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          nama_lengkap VARCHAR(150) NOT NULL,
          role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'amil', 'kepsek', 'donatur')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`;

      await sql`
        CREATE TABLE IF NOT EXISTS donatur (
          id SERIAL PRIMARY KEY,
          nama_donatur VARCHAR(150) NOT NULL,
          tipe VARCHAR(20) NOT NULL CHECK (tipe IN ('perorangan', 'instansi', 'hamba_allah')),
          no_wa VARCHAR(30),
          alamat TEXT,
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_donatur_user_id ON donatur(user_id)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_donatur_tipe ON donatur(tipe)`;

      await sql`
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
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_zis_masuk_jenis_tanggal ON transaksi_zis_masuk(jenis_dana, tanggal_transaksi DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_zis_masuk_donatur ON transaksi_zis_masuk(donatur_id)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_zis_masuk_tanggal ON transaksi_zis_masuk(tanggal_transaksi DESC)`;

      await sql`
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
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_penyaluran_sumber_status ON penyaluran_zis(sumber_dana, status)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_penyaluran_tanggal ON penyaluran_zis(tanggal_penyaluran DESC)`;

      const existingUsers = await sql`SELECT COUNT(*)::int AS cnt FROM users`;
      if (Number(existingUsers[0]?.cnt || 0) === 0) {
        await seedNeonFromInitialStore();
        console.log('Neon PostgreSQL tables & initial ZIS Ulul Albab seed initialized.');
      }

      neonInitDone = true;
    } catch (err) {
      neonInitPromise = null;
      throw err;
    }
  })();

  return neonInitPromise;
}

// -----------------------------------------------------------------------------
// Express Application Setup (Shared between Local Dev & Vercel Serverless)
// -----------------------------------------------------------------------------
export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: isNeonConfigured() ? 'neon' : 'preview_memory' });
  });

  // Ensure Neon tables & seed are ready before handling data API requests
  app.use('/api', async (_req, res, next) => {
    if (!isNeonConfigured() || neonInitDone) {
      next();
      return;
    }
    try {
      await ensureNeonReady();
      next();
    } catch (err) {
      console.error('Neon schema initialization error:', err);
      res.status(500).json({ error: 'Gagal menyiapkan skema database Neon PostgreSQL.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 1. AUTHENTICATION ROUTES
  // ---------------------------------------------------------------------------
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const username = sanitizeText(req.body?.username, 64).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!username || !password) {
        res.status(400).json({ error: 'Username dan password wajib diisi.' });
        return;
      }

      let foundUser: StoredUser | undefined;
      if (isNeonConfigured()) {
        const rows = await sql`
          SELECT id, username, password_hash, nama_lengkap, role, created_at
          FROM users
          WHERE LOWER(username) = ${username}
          LIMIT 1
        `;
        if (rows.length > 0) {
          foundUser = rows[0] as StoredUser;
        }
      } else {
        foundUser = memoryStore.users.find((u) => u.username.toLowerCase() === username);
      }

      if (!foundUser || !verifyPassword(password, foundUser.password_hash)) {
        res.status(401).json({ error: 'Username atau password tidak sesuai.' });
        return;
      }

      const authUser: AuthUser = {
        id: Number(foundUser.id),
        username: foundUser.username,
        nama_lengkap: foundUser.nama_lengkap,
        role: foundUser.role,
      };
      const token = createSessionToken(authUser);

      res.json({ token, user: authUser });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Gagal memproses login.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // ---------------------------------------------------------------------------
  // 2. STATS & TRANSPARENCY ROUTE (Accessible for Public / All Authenticated)
  // ---------------------------------------------------------------------------
  app.get('/api/stats', optionalAuth, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const stats = await computeStats();
      res.json(stats);
    } catch (err) {
      console.error('Stats error:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan statistik dana.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. DONATUR ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/donatur', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.user!;
      if (isNeonConfigured()) {
        if (user.role === 'donatur') {
          const rows = await sql`
            SELECT id, nama_donatur, tipe, no_wa, alamat, user_id, created_at
            FROM donatur
            WHERE user_id = ${user.id}
            ORDER BY id DESC
          `;
          res.json({ donatur: rows });
          return;
        }
        const rows = await sql`
          SELECT id, nama_donatur, tipe, no_wa, alamat, user_id, created_at
          FROM donatur
          ORDER BY nama_donatur ASC
        `;
        res.json({ donatur: rows });
        return;
      }

      if (user.role === 'donatur') {
        const list = memoryStore.donatur.filter((d) => d.user_id === user.id);
        res.json({ donatur: list });
        return;
      }
      const list = [...memoryStore.donatur].sort((a, b) =>
        a.nama_donatur.localeCompare(b.nama_donatur, 'id')
      );
      res.json({ donatur: list });
    } catch (err) {
      console.error('Get donatur error:', err);
      res.status(500).json({ error: 'Gagal memuat data donatur.' });
    }
  });

  app.post(
    '/api/donatur',
    requireAuth,
    requireRoles('admin', 'amil'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const nama_donatur = sanitizeText(req.body?.nama_donatur, 150);
        const tipe = req.body?.tipe as DonaturTipe;
        const no_wa = normalizeWa(sanitizeText(req.body?.no_wa, 30));
        const alamat = sanitizeText(req.body?.alamat, 300) || null;
        const user_id = req.body?.user_id ? Number(req.body.user_id) : null;

        if (!nama_donatur) {
          res.status(400).json({ error: 'Nama donatur wajib diisi.' });
          return;
        }
        if (!VALID_DONATUR_TIPE.includes(tipe)) {
          res.status(400).json({ error: 'Tipe donatur tidak valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const [created] = await sql`
            INSERT INTO donatur (nama_donatur, tipe, no_wa, alamat, user_id)
            VALUES (${nama_donatur}, ${tipe}, ${no_wa}, ${alamat}, ${user_id})
            RETURNING id, nama_donatur, tipe, no_wa, alamat, user_id, created_at
          `;
          res.status(201).json({ donatur: created });
          return;
        }

        const created: StoredDonatur = {
          id: memoryStore.seq.donatur++,
          nama_donatur,
          tipe,
          no_wa,
          alamat,
          user_id,
          created_at: new Date().toISOString(),
        };
        memoryStore.donatur.push(created);
        res.status(201).json({ donatur: created });
      } catch (err) {
        console.error('Create donatur error:', err);
        res.status(500).json({ error: 'Gagal menyimpan data donatur.' });
      }
    }
  );

  app.patch(
    '/api/donatur/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID donatur tidak valid.' });
          return;
        }
        const nama_donatur = sanitizeText(req.body?.nama_donatur, 150);
        const tipe = req.body?.tipe as DonaturTipe;
        const no_wa = normalizeWa(sanitizeText(req.body?.no_wa, 30));
        const alamat = sanitizeText(req.body?.alamat, 300) || null;

        if (!nama_donatur || !VALID_DONATUR_TIPE.includes(tipe)) {
          res.status(400).json({ error: 'Nama dan tipe donatur wajib valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const rows = await sql`
            UPDATE donatur
            SET nama_donatur = ${nama_donatur}, tipe = ${tipe}, no_wa = ${no_wa}, alamat = ${alamat}
            WHERE id = ${id}
            RETURNING id, nama_donatur, tipe, no_wa, alamat, user_id, created_at
          `;
          if (rows.length === 0) {
            res.status(404).json({ error: 'Donatur tidak ditemukan.' });
            return;
          }
          res.json({ donatur: rows[0] });
          return;
        }

        const idx = memoryStore.donatur.findIndex((d) => d.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'Donatur tidak ditemukan.' });
          return;
        }
        memoryStore.donatur[idx] = {
          ...memoryStore.donatur[idx],
          nama_donatur,
          tipe,
          no_wa,
          alamat,
        };
        res.json({ donatur: memoryStore.donatur[idx] });
      } catch (err) {
        console.error('Update donatur error:', err);
        res.status(500).json({ error: 'Gagal memperbarui data donatur.' });
      }
    }
  );

  app.delete(
    '/api/donatur/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID donatur tidak valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const linked = await sql`
            SELECT COUNT(*)::int AS cnt FROM transaksi_zis_masuk WHERE donatur_id = ${id}
          `;
          if (Number(linked[0]?.cnt || 0) > 0) {
            res.status(409).json({
              error: 'Donatur tidak dapat dihapus karena masih memiliki riwayat transaksi.',
            });
            return;
          }
          const deleted = await sql`DELETE FROM donatur WHERE id = ${id} RETURNING id`;
          if (deleted.length === 0) {
            res.status(404).json({ error: 'Donatur tidak ditemukan.' });
            return;
          }
          res.json({ deleted: true, id });
          return;
        }

        const hasTx = memoryStore.transaksiMasuk.some((t) => t.donatur_id === id);
        if (hasTx) {
          res.status(409).json({
            error: 'Donatur tidak dapat dihapus karena masih memiliki riwayat transaksi.',
          });
          return;
        }
        const before = memoryStore.donatur.length;
        memoryStore.donatur = memoryStore.donatur.filter((d) => d.id !== id);
        if (memoryStore.donatur.length === before) {
          res.status(404).json({ error: 'Donatur tidak ditemukan.' });
          return;
        }
        res.json({ deleted: true, id });
      } catch (err) {
        console.error('Delete donatur error:', err);
        res.status(500).json({ error: 'Gagal menghapus data donatur.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // 4. USER MANAGEMENT ROUTES (KHUSUS ADMIN)
  // ---------------------------------------------------------------------------
  app.get(
    '/api/users',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        if (isNeonConfigured()) {
          const rows = await sql`
            SELECT id, username, nama_lengkap, role, created_at
            FROM users
            ORDER BY id ASC
          `;
          res.json({ users: rows });
          return;
        }
        const safeUsers = memoryStore.users.map(({ password_hash: _ph, ...u }) => u);
        res.json({ users: safeUsers });
      } catch (err) {
        console.error('Get users error:', err);
        res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
      }
    }
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const username = sanitizeText(req.body?.username, 64).toLowerCase();
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        const nama_lengkap = sanitizeText(req.body?.nama_lengkap, 150);
        const role = req.body?.role as Role;

        if (!username || !/^[a-z0-9._-]{3,40}$/.test(username)) {
          res.status(400).json({ error: 'Username minimal 3 karakter (huruf kecil, angka, titik/garis bawah).' });
          return;
        }
        if (password.length < 6) {
          res.status(400).json({ error: 'Password minimal 6 karakter.' });
          return;
        }
        if (!nama_lengkap || !VALID_ROLES.includes(role)) {
          res.status(400).json({ error: 'Nama lengkap dan role wajib valid.' });
          return;
        }

        const password_hash = hashPassword(password);

        if (isNeonConfigured()) {
          const existing = await sql`SELECT id FROM users WHERE LOWER(username) = ${username}`;
          if (existing.length > 0) {
            res.status(409).json({ error: 'Username sudah digunakan.' });
            return;
          }
          const [created] = await sql`
            INSERT INTO users (username, password_hash, nama_lengkap, role)
            VALUES (${username}, ${password_hash}, ${nama_lengkap}, ${role})
            RETURNING id, username, nama_lengkap, role, created_at
          `;
          res.status(201).json({ user: created });
          return;
        }

        if (memoryStore.users.some((u) => u.username.toLowerCase() === username)) {
          res.status(409).json({ error: 'Username sudah digunakan.' });
          return;
        }

        const created: StoredUser = {
          id: memoryStore.seq.users++,
          username,
          password_hash,
          nama_lengkap,
          role,
          created_at: new Date().toISOString(),
        };
        memoryStore.users.push(created);
        const { password_hash: _ph, ...safeUser } = created;
        res.status(201).json({ user: safeUser });
      } catch (err) {
        console.error('Create user error:', err);
        res.status(500).json({ error: 'Gagal menambahkan pengguna.' });
      }
    }
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID pengguna tidak valid.' });
          return;
        }
        if (req.user?.id === id) {
          res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang aktif.' });
          return;
        }

        if (isNeonConfigured()) {
          const deleted = await sql`DELETE FROM users WHERE id = ${id} RETURNING id`;
          if (deleted.length === 0) {
            res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
            return;
          }
          res.json({ deleted: true, id });
          return;
        }

        const before = memoryStore.users.length;
        memoryStore.users = memoryStore.users.filter((u) => u.id !== id);
        if (memoryStore.users.length === before) {
          res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
          return;
        }
        res.json({ deleted: true, id });
      } catch (err) {
        console.error('Delete user error:', err);
        res.status(500).json({ error: 'Gagal menghapus pengguna.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // 5. TRANSAKSI ZIS MASUK ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/zis/masuk', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const jenisRaw = sanitizeText(req.query.jenis_dana, 30);
      const startRaw = sanitizeText(req.query.start_date, 20);
      const endRaw = sanitizeText(req.query.end_date, 20);

      const jenisFilter = VALID_JENIS_DANA.includes(jenisRaw as JenisDana) ? jenisRaw : null;
      const startDate = isIsoDate(startRaw) ? startRaw : null;
      const endDate = isIsoDate(endRaw) ? endRaw : null;

      const user = req.user;
      const isStaff = user && ['admin', 'amil', 'kepsek'].includes(user.role);

      let rows: Record<string, unknown>[];
      if (isNeonConfigured()) {
        rows = await sql`
          SELECT
            t.id,
            t.kode_kuitansi,
            t.donatur_id,
            d.nama_donatur,
            d.tipe AS donatur_tipe,
            d.no_wa AS donatur_wa,
            d.alamat AS donatur_alamat,
            d.user_id AS donatur_user_id,
            t.jenis_dana,
            t.nominal::numeric AS nominal,
            t.metode_bayar,
            t.keterangan,
            t.dicatat_oleh,
            u.nama_lengkap AS pencatat_nama,
            TO_CHAR(t.tanggal_transaksi, 'YYYY-MM-DD') AS tanggal_transaksi,
            t.created_at
          FROM transaksi_zis_masuk t
          JOIN donatur d ON d.id = t.donatur_id
          LEFT JOIN users u ON u.id = t.dicatat_oleh
          WHERE (${jenisFilter}::text IS NULL OR t.jenis_dana = ${jenisFilter})
            AND (${startDate}::date IS NULL OR t.tanggal_transaksi >= ${startDate}::date)
            AND (${endDate}::date IS NULL OR t.tanggal_transaksi <= ${endDate}::date)
          ORDER BY t.tanggal_transaksi DESC, t.id DESC
        `;
      } else {
        rows = memoryStore.transaksiMasuk
          .filter((t) => {
            if (jenisFilter && t.jenis_dana !== jenisFilter) return false;
            if (startDate && t.tanggal_transaksi < startDate) return false;
            if (endDate && t.tanggal_transaksi > endDate) return false;
            return true;
          })
          .sort((a, b) => {
            if (a.tanggal_transaksi !== b.tanggal_transaksi) {
              return b.tanggal_transaksi.localeCompare(a.tanggal_transaksi);
            }
            return b.id - a.id;
          })
          .map((t) => {
            const d = memoryStore.donatur.find((item) => item.id === t.donatur_id);
            const u = memoryStore.users.find((item) => item.id === t.dicatat_oleh);
            return {
              id: t.id,
              kode_kuitansi: t.kode_kuitansi,
              donatur_id: t.donatur_id,
              nama_donatur: d?.nama_donatur || 'Hamba Allah',
              donatur_tipe: d?.tipe || 'hamba_allah',
              donatur_wa: d?.no_wa || null,
              donatur_alamat: d?.alamat || null,
              donatur_user_id: d?.user_id || null,
              jenis_dana: t.jenis_dana,
              nominal: t.nominal,
              metode_bayar: t.metode_bayar,
              keterangan: t.keterangan,
              dicatat_oleh: t.dicatat_oleh,
              pencatat_nama: u?.nama_lengkap || 'Amil ZIS Ulul Albab',
              tanggal_transaksi: t.tanggal_transaksi,
              created_at: t.created_at,
            };
          });
      }

      // Masking privasi untuk non-staff (Donatur / Publik)
      const formatted = rows.map((row) => {
        const isOwn = Boolean(user && Number(row.donatur_user_id) === user.id);
        const nominalNum = Number(row.nominal);
        if (isStaff || isOwn) {
          return {
            ...row,
            nominal: nominalNum,
            is_own: isOwn,
          };
        }
        const maskedName =
          row.donatur_tipe === 'hamba_allah' ? 'Hamba Allah' : 'Muzakki / Donatur Terdaftar';
        return {
          id: row.id,
          kode_kuitansi: row.kode_kuitansi,
          donatur_id: row.donatur_id,
          nama_donatur: maskedName,
          donatur_tipe: row.donatur_tipe,
          donatur_wa: null,
          donatur_alamat: null,
          donatur_user_id: null,
          jenis_dana: row.jenis_dana,
          nominal: nominalNum,
          metode_bayar: row.metode_bayar,
          keterangan: row.keterangan,
          dicatat_oleh: row.dicatat_oleh,
          pencatat_nama: row.pencatat_nama,
          tanggal_transaksi: row.tanggal_transaksi,
          created_at: row.created_at,
          is_own: false,
        };
      });

      res.json({ transaksi: formatted });
    } catch (err) {
      console.error('Get zis masuk error:', err);
      res.status(500).json({ error: 'Gagal memuat transaksi penerimaan ZIS.' });
    }
  });

  app.post(
    '/api/zis/masuk',
    requireAuth,
    requireRoles('admin', 'amil'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const donatur_id = Number(req.body?.donatur_id);
        const jenis_dana = req.body?.jenis_dana as JenisDana;
        const nominal = Number(req.body?.nominal);
        const metode_bayar = req.body?.metode_bayar as MetodeBayar;
        const keterangan = sanitizeText(req.body?.keterangan, 500) || null;
        const tanggal_transaksi = isIsoDate(req.body?.tanggal_transaksi)
          ? req.body.tanggal_transaksi
          : new Date().toISOString().slice(0, 10);

        if (!Number.isInteger(donatur_id) || donatur_id <= 0) {
          res.status(400).json({ error: 'Silakan pilih donatur yang valid.' });
          return;
        }
        if (!VALID_JENIS_DANA.includes(jenis_dana)) {
          res.status(400).json({ error: 'Jenis dana ZIS tidak valid.' });
          return;
        }
        if (!Number.isFinite(nominal) || nominal <= 0) {
          res.status(400).json({ error: 'Nominal harus lebih besar dari Rp 0.' });
          return;
        }
        if (!VALID_METODE_BAYAR.includes(metode_bayar)) {
          res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
          return;
        }

        const year = tanggal_transaksi.slice(0, 4);

        if (isNeonConfigured()) {
          const dRows = await sql`SELECT id FROM donatur WHERE id = ${donatur_id} LIMIT 1`;
          if (dRows.length === 0) {
            res.status(404).json({ error: 'Donatur tidak ditemukan.' });
            return;
          }

          const seqRows = await sql`
            SELECT COALESCE(MAX(id), 0)::int + 1 AS next_num FROM transaksi_zis_masuk
          `;
          const nextNum = Number(seqRows[0]?.next_num || 1);
          const kode_kuitansi = `ZIS-${year}-${String(nextNum).padStart(4, '0')}`;

          const [created] = await sql`
            INSERT INTO transaksi_zis_masuk (
              kode_kuitansi, donatur_id, jenis_dana, nominal, metode_bayar, keterangan, dicatat_oleh, tanggal_transaksi
            ) VALUES (
              ${kode_kuitansi}, ${donatur_id}, ${jenis_dana}, ${nominal}, ${metode_bayar}, ${keterangan}, ${req.user!.id}, ${tanggal_transaksi}::date
            )
            RETURNING id, kode_kuitansi, donatur_id, jenis_dana, nominal::numeric AS nominal, metode_bayar, keterangan, dicatat_oleh, TO_CHAR(tanggal_transaksi, 'YYYY-MM-DD') AS tanggal_transaksi, created_at
          `;
          res.status(201).json({ transaksi: { ...created, nominal: Number(created.nominal) } });
          return;
        }

        const dExists = memoryStore.donatur.find((d) => d.id === donatur_id);
        if (!dExists) {
          res.status(404).json({ error: 'Donatur tidak ditemukan.' });
          return;
        }

        const nextId = memoryStore.seq.masuk++;
        const kode_kuitansi = `ZIS-${year}-${String(nextId).padStart(4, '0')}`;
        const created: StoredTransaksiMasuk = {
          id: nextId,
          kode_kuitansi,
          donatur_id,
          jenis_dana,
          nominal,
          metode_bayar,
          keterangan,
          dicatat_oleh: req.user!.id,
          tanggal_transaksi,
          created_at: new Date().toISOString(),
        };
        memoryStore.transaksiMasuk.push(created);
        res.status(201).json({ transaksi: created });
      } catch (err) {
        console.error('Create zis masuk error:', err);
        res.status(500).json({ error: 'Gagal menyimpan penerimaan dana ZIS.' });
      }
    }
  );

  app.patch(
    '/api/zis/masuk/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const jenis_dana = req.body?.jenis_dana as JenisDana;
        const nominal = Number(req.body?.nominal);
        const metode_bayar = req.body?.metode_bayar as MetodeBayar;
        const keterangan = sanitizeText(req.body?.keterangan, 500) || null;
        const tanggal_transaksi = isIsoDate(req.body?.tanggal_transaksi)
          ? req.body.tanggal_transaksi
          : null;

        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID transaksi tidak valid.' });
          return;
        }
        if (!VALID_JENIS_DANA.includes(jenis_dana) || !VALID_METODE_BAYAR.includes(metode_bayar)) {
          res.status(400).json({ error: 'Jenis dana atau metode bayar tidak valid.' });
          return;
        }
        if (!Number.isFinite(nominal) || nominal <= 0 || !tanggal_transaksi) {
          res.status(400).json({ error: 'Nominal (> 0) dan tanggal wajib valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const rows = await sql`
            UPDATE transaksi_zis_masuk
            SET jenis_dana = ${jenis_dana},
                nominal = ${nominal},
                metode_bayar = ${metode_bayar},
                keterangan = ${keterangan},
                tanggal_transaksi = ${tanggal_transaksi}::date
            WHERE id = ${id}
            RETURNING id, kode_kuitansi, donatur_id, jenis_dana, nominal::numeric AS nominal, metode_bayar, keterangan, dicatat_oleh, TO_CHAR(tanggal_transaksi, 'YYYY-MM-DD') AS tanggal_transaksi, created_at
          `;
          if (rows.length === 0) {
            res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
            return;
          }
          res.json({ transaksi: { ...rows[0], nominal: Number(rows[0].nominal) } });
          return;
        }

        const idx = memoryStore.transaksiMasuk.findIndex((t) => t.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
          return;
        }
        memoryStore.transaksiMasuk[idx] = {
          ...memoryStore.transaksiMasuk[idx],
          jenis_dana,
          nominal,
          metode_bayar,
          keterangan,
          tanggal_transaksi,
        };
        res.json({ transaksi: memoryStore.transaksiMasuk[idx] });
      } catch (err) {
        console.error('Update zis masuk error:', err);
        res.status(500).json({ error: 'Gagal memperbarui transaksi ZIS.' });
      }
    }
  );

  app.delete(
    '/api/zis/masuk/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID transaksi tidak valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const deleted = await sql`DELETE FROM transaksi_zis_masuk WHERE id = ${id} RETURNING id`;
          if (deleted.length === 0) {
            res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
            return;
          }
          res.json({ deleted: true, id });
          return;
        }

        const before = memoryStore.transaksiMasuk.length;
        memoryStore.transaksiMasuk = memoryStore.transaksiMasuk.filter((t) => t.id !== id);
        if (memoryStore.transaksiMasuk.length === before) {
          res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
          return;
        }
        res.json({ deleted: true, id });
      } catch (err) {
        console.error('Delete zis masuk error:', err);
        res.status(500).json({ error: 'Gagal menghapus transaksi penerimaan.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // 6. PENYALURAN ZIS ROUTES
  // ---------------------------------------------------------------------------
  app.get('/api/zis/penyaluran', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const sumberRaw = sanitizeText(req.query.sumber_dana, 30);
      const statusRaw = sanitizeText(req.query.status, 30);

      const sumberFilter = VALID_JENIS_DANA.includes(sumberRaw as JenisDana) ? sumberRaw : null;
      const statusFilter = VALID_PENYALURAN_STATUS.includes(statusRaw as PenyaluranStatus)
        ? statusRaw
        : null;

      if (isNeonConfigured()) {
        const rows = await sql`
          SELECT
            p.id,
            p.kode_penyaluran,
            p.nama_penerima,
            p.asnaf_kategori,
            p.sumber_dana,
            p.nominal::numeric AS nominal,
            p.keterangan,
            p.status,
            p.disetujui_oleh,
            u.nama_lengkap AS penyetuju_nama,
            TO_CHAR(p.tanggal_penyaluran, 'YYYY-MM-DD') AS tanggal_penyaluran,
            p.created_at
          FROM penyaluran_zis p
          LEFT JOIN users u ON u.id = p.disetujui_oleh
          WHERE (${sumberFilter}::text IS NULL OR p.sumber_dana = ${sumberFilter})
            AND (${statusFilter}::text IS NULL OR p.status = ${statusFilter})
          ORDER BY p.tanggal_penyaluran DESC, p.id DESC
        `;
        res.json({
          penyaluran: rows.map((r: Record<string, unknown>) => ({
            ...r,
            nominal: Number(r.nominal),
          })),
        });
        return;
      }

      const list = memoryStore.penyaluran
        .filter((p) => {
          if (sumberFilter && p.sumber_dana !== sumberFilter) return false;
          if (statusFilter && p.status !== statusFilter) return false;
          return true;
        })
        .sort((a, b) => {
          if (a.tanggal_penyaluran !== b.tanggal_penyaluran) {
            return b.tanggal_penyaluran.localeCompare(a.tanggal_penyaluran);
          }
          return b.id - a.id;
        })
        .map((p) => {
          const u = memoryStore.users.find((item) => item.id === p.disetujui_oleh);
          return {
            ...p,
            penyetuju_nama: u?.nama_lengkap || null,
          };
        });

      res.json({ penyaluran: list });
    } catch (err) {
      console.error('Get penyaluran error:', err);
      res.status(500).json({ error: 'Gagal memuat data penyaluran ZIS.' });
    }
  });

  app.post(
    '/api/zis/penyaluran',
    requireAuth,
    requireRoles('admin', 'amil'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const nama_penerima = sanitizeText(req.body?.nama_penerima, 180);
        const asnaf_kategori = req.body?.asnaf_kategori as AsnafKategori;
        const sumber_dana = req.body?.sumber_dana as JenisDana;
        const nominal = Number(req.body?.nominal);
        const keterangan = sanitizeText(req.body?.keterangan, 500) || null;
        const tanggal_penyaluran = isIsoDate(req.body?.tanggal_penyaluran)
          ? req.body.tanggal_penyaluran
          : new Date().toISOString().slice(0, 10);

        if (!nama_penerima) {
          res.status(400).json({ error: 'Nama penerima / program wajib diisi.' });
          return;
        }
        if (!VALID_ASNAF.includes(asnaf_kategori)) {
          res.status(400).json({ error: 'Kategori asnaf / program tidak valid.' });
          return;
        }
        if (!VALID_JENIS_DANA.includes(sumber_dana)) {
          res.status(400).json({ error: 'Sumber pos dana tidak valid.' });
          return;
        }
        if (!Number.isFinite(nominal) || nominal <= 0) {
          res.status(400).json({ error: 'Nominal penyaluran harus lebih besar dari Rp 0.' });
          return;
        }

        // Validasi saldo pos dana di sisi server sebelum menyimpan
        const stats = await computeStats();
        const posStat = stats.per_pos.find((item) => item.jenis_dana === sumber_dana);
        const saldoTersedia = posStat ? posStat.saldo_tersedia : 0;

        if (nominal > saldoTersedia) {
          res.status(400).json({
            error: `Saldo tersedia pada pos dana ini tidak mencukupi. Saldo tersedia: Rp ${saldoTersedia.toLocaleString('id-ID')}.`,
          });
          return;
        }

        const year = tanggal_penyaluran.slice(0, 4);

        if (isNeonConfigured()) {
          const seqRows = await sql`
            SELECT COALESCE(MAX(id), 0)::int + 1 AS next_num FROM penyaluran_zis
          `;
          const nextNum = Number(seqRows[0]?.next_num || 1);
          const kode_penyaluran = `SLR-${year}-${String(nextNum).padStart(4, '0')}`;

          const [created] = await sql`
            INSERT INTO penyaluran_zis (
              kode_penyaluran, nama_penerima, asnaf_kategori, sumber_dana, nominal, keterangan, status, disetujui_oleh, tanggal_penyaluran
            ) VALUES (
              ${kode_penyaluran}, ${nama_penerima}, ${asnaf_kategori}, ${sumber_dana}, ${nominal}, ${keterangan}, 'menunggu_acc', NULL, ${tanggal_penyaluran}::date
            )
            RETURNING id, kode_penyaluran, nama_penerima, asnaf_kategori, sumber_dana, nominal::numeric AS nominal, keterangan, status, disetujui_oleh, TO_CHAR(tanggal_penyaluran, 'YYYY-MM-DD') AS tanggal_penyaluran, created_at
          `;
          res.status(201).json({ penyaluran: { ...created, nominal: Number(created.nominal) } });
          return;
        }

        const nextId = memoryStore.seq.penyaluran++;
        const kode_penyaluran = `SLR-${year}-${String(nextId).padStart(4, '0')}`;
        const created: StoredPenyaluran = {
          id: nextId,
          kode_penyaluran,
          nama_penerima,
          asnaf_kategori,
          sumber_dana,
          nominal,
          keterangan,
          status: 'menunggu_acc',
          disetujui_oleh: null,
          tanggal_penyaluran,
          created_at: new Date().toISOString(),
        };
        memoryStore.penyaluran.push(created);
        res.status(201).json({ penyaluran: created });
      } catch (err) {
        console.error('Create penyaluran error:', err);
        res.status(500).json({ error: 'Gagal mengajukan penyaluran dana ZIS.' });
      }
    }
  );

  app.patch(
    '/api/zis/penyaluran/:id/status',
    requireAuth,
    requireRoles('kepsek', 'admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        const status = req.body?.status as PenyaluranStatus;

        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID penyaluran tidak valid.' });
          return;
        }
        if (!VALID_PENYALURAN_STATUS.includes(status)) {
          res.status(400).json({ error: 'Status penyaluran tidak valid.' });
          return;
        }

        const approverId = status === 'menunggu_acc' ? null : req.user!.id;

        if (isNeonConfigured()) {
          const rows = await sql`
            UPDATE penyaluran_zis
            SET status = ${status},
                disetujui_oleh = ${approverId}
            WHERE id = ${id}
            RETURNING id, kode_penyaluran, nama_penerima, asnaf_kategori, sumber_dana, nominal::numeric AS nominal, keterangan, status, disetujui_oleh, TO_CHAR(tanggal_penyaluran, 'YYYY-MM-DD') AS tanggal_penyaluran, created_at
          `;
          if (rows.length === 0) {
            res.status(404).json({ error: 'Data penyaluran tidak ditemukan.' });
            return;
          }
          res.json({ penyaluran: { ...rows[0], nominal: Number(rows[0].nominal) } });
          return;
        }

        const idx = memoryStore.penyaluran.findIndex((p) => p.id === id);
        if (idx === -1) {
          res.status(404).json({ error: 'Data penyaluran tidak ditemukan.' });
          return;
        }
        memoryStore.penyaluran[idx] = {
          ...memoryStore.penyaluran[idx],
          status,
          disetujui_oleh: approverId,
        };
        res.json({ penyaluran: memoryStore.penyaluran[idx] });
      } catch (err) {
        console.error('Patch status penyaluran error:', err);
        res.status(500).json({ error: 'Gagal memperbarui status penyaluran.' });
      }
    }
  );

  app.delete(
    '/api/zis/penyaluran/:id',
    requireAuth,
    requireRoles('admin'),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
          res.status(400).json({ error: 'ID penyaluran tidak valid.' });
          return;
        }

        if (isNeonConfigured()) {
          const deleted = await sql`DELETE FROM penyaluran_zis WHERE id = ${id} RETURNING id`;
          if (deleted.length === 0) {
            res.status(404).json({ error: 'Data penyaluran tidak ditemukan.' });
            return;
          }
          res.json({ deleted: true, id });
          return;
        }

        const before = memoryStore.penyaluran.length;
        memoryStore.penyaluran = memoryStore.penyaluran.filter((p) => p.id !== id);
        if (memoryStore.penyaluran.length === before) {
          res.status(404).json({ error: 'Data penyaluran tidak ditemukan.' });
          return;
        }
        res.json({ deleted: true, id });
      } catch (err) {
        console.error('Delete penyaluran error:', err);
        res.status(500).json({ error: 'Gagal menghapus data penyaluran.' });
      }
    }
  );

  // ---------------------------------------------------------------------------
  // 7. ADMIN RESET DEMO DATA
  // ---------------------------------------------------------------------------
  app.post(
    '/api/admin/reset-demo',
    requireAuth,
    requireRoles('admin'),
    async (_req: AuthenticatedRequest, res: Response) => {
      try {
        if (isNeonConfigured()) {
          await ensureNeonReady();
          await sql`TRUNCATE TABLE penyaluran_zis, transaksi_zis_masuk, donatur, users RESTART IDENTITY CASCADE`;
          await seedNeonFromInitialStore();
          res.json({ reset: true });
          return;
        }

        memoryStore = createInitialStore();
        res.json({ reset: true });
      } catch (err) {
        console.error('Reset demo error:', err);
        res.status(500).json({ error: 'Gagal mereset data demo.' });
      }
    }
  );

  return app;
}

async function startServer() {
  if (isNeonConfigured()) {
    try {
      await ensureNeonReady();
    } catch (err) {
      console.error('Initial Neon bootstrap warning (will retry on first request):', err);
    }
  }

  const app = createApiApp();

  // ---------------------------------------------------------------------------
  // Vite Middleware (Dev) or Static Assets (Production Standalone)
  // ---------------------------------------------------------------------------
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server ZIS Ulul Albab berjalan pada http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  startServer();
}

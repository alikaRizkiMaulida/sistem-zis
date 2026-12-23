export type Role = 'admin' | 'amil' | 'kepsek' | 'donatur';
export type DonaturTipe = 'perorangan' | 'instansi' | 'hamba_allah';
export type JenisDana = 'zakat_fitrah' | 'zakat_maal' | 'infaq' | 'shadaqah';
export type MetodeBayar = 'tunai' | 'transfer_bank' | 'qris';
export type AsnafKategori =
  | 'fakir_miskin'
  | 'fisabilillah'
  | 'gharim'
  | 'ibnu_sabil'
  | 'beasiswa_santri'
  | 'operasional_tpq';
export type PenyaluranStatus = 'menunggu_acc' | 'disetujui' | 'disalurkan';

export interface AuthUser {
  id: number;
  username: string;
  nama_lengkap: string;
  role: Role;
  created_at?: string;
}

export interface Donatur {
  id: number;
  nama_donatur: string;
  tipe: DonaturTipe;
  no_wa: string | null;
  alamat: string | null;
  user_id: number | null;
  created_at: string;
}

export interface TransaksiMasuk {
  id: number;
  kode_kuitansi: string;
  donatur_id: number;
  nama_donatur: string;
  donatur_tipe: DonaturTipe;
  donatur_wa: string | null;
  donatur_alamat: string | null;
  jenis_dana: JenisDana;
  nominal: number;
  metode_bayar: MetodeBayar;
  keterangan: string | null;
  dicatat_oleh: number | null;
  pencatat_nama: string | null;
  tanggal_transaksi: string;
  created_at: string;
  is_own?: boolean;
}

export interface Penyaluran {
  id: number;
  kode_penyaluran: string;
  nama_penerima: string;
  asnaf_kategori: AsnafKategori;
  sumber_dana: JenisDana;
  nominal: number;
  keterangan: string | null;
  status: PenyaluranStatus;
  disetujui_oleh: number | null;
  penyetuju_nama: string | null;
  tanggal_penyaluran: string;
  created_at: string;
}

export interface PosStat {
  jenis_dana: JenisDana;
  total_masuk: number;
  total_disalurkan: number;
  total_disalurkan_real: number;
  total_menunggu_acc: number;
  saldo_bersih: number;
  saldo_tersedia: number;
  jumlah_transaksi_masuk: number;
  jumlah_penyaluran: number;
}

export interface StatsResponse {
  per_pos: PosStat[];
  totals: {
    total_masuk: number;
    total_disalurkan: number;
    total_disalurkan_real: number;
    total_menunggu_acc: number;
    saldo_bersih: number;
    saldo_tersedia: number;
  };
  counts: {
    total_donatur: number;
    total_transaksi_masuk: number;
    total_penyaluran: number;
    antrean_acc: number;
  };
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin Yayasan',
  amil: 'Amil / Bendahara',
  kepsek: 'Kepsek / Pengasuh',
  donatur: 'Donatur / Publik',
};

export const JENIS_DANA_META: Record<
  JenisDana,
  { label: string; shortLabel: string; colorHex: string; dotClass: string; textClass: string }
> = {
  zakat_fitrah: {
    label: 'Zakat Fitrah',
    shortLabel: 'Z. Fitrah',
    colorHex: '#16A34A',
    dotClass: 'bg-[#16A34A]',
    textClass: 'text-[#16A34A] dark:text-emerald-400',
  },
  zakat_maal: {
    label: 'Zakat Maal',
    shortLabel: 'Z. Maal',
    colorHex: '#16A34A',
    dotClass: 'bg-[#16A34A]',
    textClass: 'text-[#16A34A] dark:text-emerald-400',
  },
  infaq: {
    label: 'Infaq',
    shortLabel: 'Infaq',
    colorHex: '#2563EB',
    dotClass: 'bg-[#2563EB]',
    textClass: 'text-[#2563EB] dark:text-blue-400',
  },
  shadaqah: {
    label: 'Shadaqah',
    shortLabel: 'Shadaqah',
    colorHex: '#D97706',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#D97706] dark:text-amber-400',
  },
};

export const METODE_BAYAR_LABELS: Record<MetodeBayar, string> = {
  tunai: 'Tunai',
  transfer_bank: 'Transfer Bank',
  qris: 'QRIS',
};

export const ASNAF_LABELS: Record<AsnafKategori, string> = {
  fakir_miskin: 'Fakir & Miskin',
  fisabilillah: 'Fisabilillah',
  gharim: 'Gharim (Terlilit Utang)',
  ibnu_sabil: 'Ibnu Sabil (Musafir)',
  beasiswa_santri: 'Beasiswa Santri Tahfidz',
  operasional_tpq: 'Operasional TPQ & Kafalah',
};

export const STATUS_PENYALURAN_META: Record<
  PenyaluranStatus,
  { label: string; textClass: string }
> = {
  menunggu_acc: {
    label: 'Menunggu ACC',
    textClass: 'text-[#D97706] dark:text-amber-400',
  },
  disetujui: {
    label: 'Disetujui Pengasuh',
    textClass: 'text-[#2563EB] dark:text-blue-400',
  },
  disalurkan: {
    label: 'Sudah Disalurkan',
    textClass: 'text-[#16A34A] dark:text-emerald-400',
  },
};

export const DONATUR_TIPE_LABELS: Record<DonaturTipe, string> = {
  perorangan: 'Perorangan',
  instansi: 'Instansi / Perusahaan',
  hamba_allah: 'Hamba Allah (Anonim)',
};

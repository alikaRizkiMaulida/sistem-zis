import { JENIS_DANA_META, METODE_BAYAR_LABELS, type TransaksiMasuk } from '../types';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatTanggal(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function terbilangSatuan(n: number): string {
  const kata = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];
  if (n < 12) return kata[n];
  if (n < 20) return `${terbilangSatuan(n - 10)} Belas`;
  if (n < 100) return `${terbilangSatuan(Math.floor(n / 10))} Puluh ${terbilangSatuan(n % 10)}`.trim();
  if (n < 200) return `Seratus ${terbilangSatuan(n - 100)}`.trim();
  if (n < 1000) return `${terbilangSatuan(Math.floor(n / 100))} Ratus ${terbilangSatuan(n % 100)}`.trim();
  if (n < 2000) return `Seribu ${terbilangSatuan(n - 1000)}`.trim();
  if (n < 1_000_000)
    return `${terbilangSatuan(Math.floor(n / 1000))} Ribu ${terbilangSatuan(n % 1000)}`.trim();
  if (n < 1_000_000_000)
    return `${terbilangSatuan(Math.floor(n / 1_000_000))} Juta ${terbilangSatuan(n % 1_000_000)}`.trim();
  if (n < 1_000_000_000_000)
    return `${terbilangSatuan(Math.floor(n / 1_000_000_000))} Miliar ${terbilangSatuan(n % 1_000_000_000)}`.trim();
  return `${terbilangSatuan(Math.floor(n / 1_000_000_000_000))} Triliun ${terbilangSatuan(n % 1_000_000_000_000)}`.trim();
}

export function terbilangRupiah(amount: number): string {
  const num = Math.floor(Math.abs(amount));
  if (num === 0) return 'Nol Rupiah';
  return `${terbilangSatuan(num).replace(/\s+/g, ' ').trim()} Rupiah`;
}

export function buildWaKuitansiUrl(tx: TransaksiMasuk): string {
  const cleanDigits = (tx.donatur_wa || '').replace(/\D/g, '');
  const jenisLabel = JENIS_DANA_META[tx.jenis_dana].label;
  const metodeLabel = METODE_BAYAR_LABELS[tx.metode_bayar];

  const message = [
    'Assalamu’alaikum warahmatullahi wabarakatuh,',
    '',
    `Yth. *${tx.nama_donatur}*,`,
    `Jazakumullahu khairan katsiran atas amanah *${jenisLabel}* yang telah ditunaikan melalui *TPQ / Pesantren Ulul Albab (Yayasan Adrikma Ulul Albab, Cileungsi - Bogor)*.`,
    '',
    `*KUITANSI DIGITAL RESMI*`,
    `No. Kuitansi : ${tx.kode_kuitansi}`,
    `Tanggal      : ${formatTanggal(tx.tanggal_transaksi)}`,
    `Pos Dana     : ${jenisLabel}`,
    `Nominal      : ${formatRupiah(tx.nominal)}`,
    `Metode       : ${metodeLabel}`,
    tx.keterangan ? `Catatan      : ${tx.keterangan}` : '',
    '',
    `_“Ajarakallahu fima a'thaita, wa baraka fima abqaita, wa ja'alahu laka thahuran.”_`,
    '(Semoga Allah memberi pahala atas apa yang engkau berikan, memberkahi apa yang masih tersisa, dan menjadikannya penyuci bagimu.)',
    '',
    'Wassalamu’alaikum warahmatullahi wabarakatuh,',
    'Amil ZIS Ulul Albab',
  ]
    .filter(Boolean)
    .join('\n');

  const encoded = encodeURIComponent(message);
  if (cleanDigits) {
    return `https://wa.me/${cleanDigits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const escapeCell = (cell: string | number | null): string => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

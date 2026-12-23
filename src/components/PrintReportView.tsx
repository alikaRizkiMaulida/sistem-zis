import React from 'react';
import {
  ASNAF_LABELS,
  JENIS_DANA_META,
  STATUS_PENYALURAN_META,
  type Penyaluran,
  type StatsResponse,
  type TransaksiMasuk,
} from '../types';
import { formatRupiah, formatTanggal } from '../utils/format';

interface PrintReportViewProps {
  stats: StatsResponse | null;
  transaksi: TransaksiMasuk[];
  penyaluran: Penyaluran[];
  printedBy: string;
}

export const PrintReportView: React.FC<PrintReportViewProps> = ({
  stats,
  transaksi,
  penyaluran,
  printedBy,
}) => {
  if (!stats) return null;

  return (
    <div id="print-laporan-area" className="print-only p-6 bg-white text-[#1E293B]">
      <div className="border-b-2 border-[#1E3A52] pb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-[#C9A24B]">
            LAPORAN TRANSPARANSI KEUANGAN ZIS RESMI
          </p>
          <h1 className="text-xl font-extrabold text-[#1E3A52]">
            TPQ / Pesantren Ulul Albab — Yayasan Adrikma Ulul Albab
          </h1>
          <p className="text-xs text-slate-600">Cileungsi, Kabupaten Bogor, Jawa Barat</p>
        </div>
        <div className="text-right text-xs text-slate-600">
          <p>Dicetak oleh: {printedBy}</p>
          <p>Tanggal Cetak: {formatTanggal(new Date().toISOString().slice(0, 10))}</p>
        </div>
      </div>

      {/* Ringkasan Saldo Per Pos */}
      <h2 className="text-sm font-bold mt-6 mb-2 text-[#1E3A52]">
        1. Rekapitulasi Saldo Terpisah per Pos Syar&apos;i
      </h2>
      <table className="w-full text-xs border-collapse border border-slate-300">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="p-2 border border-slate-300">Pos Dana</th>
            <th className="p-2 border border-slate-300 text-right">Total Masuk</th>
            <th className="p-2 border border-slate-300 text-right">Disetujui &amp; Disalurkan</th>
            <th className="p-2 border border-slate-300 text-right">Menunggu ACC</th>
            <th className="p-2 border border-slate-300 text-right">Saldo Bersih</th>
          </tr>
        </thead>
        <tbody>
          {stats.per_pos.map((p) => (
            <tr key={p.jenis_dana}>
              <td className="p-2 border border-slate-300 font-semibold">
                {JENIS_DANA_META[p.jenis_dana].label}
              </td>
              <td className="p-2 border border-slate-300 text-right tabular-nums">
                {formatRupiah(p.total_masuk)}
              </td>
              <td className="p-2 border border-slate-300 text-right tabular-nums">
                {formatRupiah(p.total_disalurkan)}
              </td>
              <td className="p-2 border border-slate-300 text-right tabular-nums">
                {formatRupiah(p.total_menunggu_acc)}
              </td>
              <td className="p-2 border border-slate-300 text-right font-bold tabular-nums">
                {formatRupiah(p.saldo_bersih)}
              </td>
            </tr>
          ))}
          <tr className="bg-slate-50 font-bold">
            <td className="p-2 border border-slate-300">TOTAL KESELURUHAN</td>
            <td className="p-2 border border-slate-300 text-right tabular-nums">
              {formatRupiah(stats.totals.total_masuk)}
            </td>
            <td className="p-2 border border-slate-300 text-right tabular-nums">
              {formatRupiah(stats.totals.total_disalurkan)}
            </td>
            <td className="p-2 border border-slate-300 text-right tabular-nums">
              {formatRupiah(stats.totals.total_menunggu_acc)}
            </td>
            <td className="p-2 border border-slate-300 text-right tabular-nums">
              {formatRupiah(stats.totals.saldo_bersih)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Rincian Penerimaan */}
      <h2 className="text-sm font-bold mt-6 mb-2 text-[#1E3A52]">
        2. Daftar Penerimaan ZIS ({transaksi.length} Transaksi)
      </h2>
      <table className="w-full text-xs border-collapse border border-slate-300">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="p-2 border border-slate-300">Kuitansi</th>
            <th className="p-2 border border-slate-300">Tanggal</th>
            <th className="p-2 border border-slate-300">Donatur</th>
            <th className="p-2 border border-slate-300">Pos Dana</th>
            <th className="p-2 border border-slate-300 text-right">Nominal</th>
          </tr>
        </thead>
        <tbody>
          {transaksi.map((t) => (
            <tr key={t.id}>
              <td className="p-2 border border-slate-300 font-mono-code">{t.kode_kuitansi}</td>
              <td className="p-2 border border-slate-300">{formatTanggal(t.tanggal_transaksi)}</td>
              <td className="p-2 border border-slate-300">{t.nama_donatur}</td>
              <td className="p-2 border border-slate-300">{JENIS_DANA_META[t.jenis_dana].label}</td>
              <td className="p-2 border border-slate-300 text-right tabular-nums">
                {formatRupiah(t.nominal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Rincian Penyaluran */}
      <h2 className="text-sm font-bold mt-6 mb-2 text-[#1E3A52]">
        3. Daftar Penyaluran kepada Mustahik &amp; Program ({penyaluran.length} Program)
      </h2>
      <table className="w-full text-xs border-collapse border border-slate-300">
        <thead>
          <tr className="bg-slate-100 text-left">
            <th className="p-2 border border-slate-300">Kode</th>
            <th className="p-2 border border-slate-300">Penerima / Program</th>
            <th className="p-2 border border-slate-300">Asnaf</th>
            <th className="p-2 border border-slate-300">Status</th>
            <th className="p-2 border border-slate-300 text-right">Nominal</th>
          </tr>
        </thead>
        <tbody>
          {penyaluran.map((p) => (
            <tr key={p.id}>
              <td className="p-2 border border-slate-300 font-mono-code">{p.kode_penyaluran}</td>
              <td className="p-2 border border-slate-300">{p.nama_penerima}</td>
              <td className="p-2 border border-slate-300">{ASNAF_LABELS[p.asnaf_kategori]}</td>
              <td className="p-2 border border-slate-300">{STATUS_PENYALURAN_META[p.status].label}</td>
              <td className="p-2 border border-slate-300 text-right tabular-nums">
                {formatRupiah(p.nominal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

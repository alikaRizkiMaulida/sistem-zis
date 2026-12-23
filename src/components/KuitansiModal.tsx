import React from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { JENIS_DANA_META, METODE_BAYAR_LABELS, type TransaksiMasuk } from '../types';
import {
  buildWaKuitansiUrl,
  formatRupiah,
  formatTanggal,
  terbilangRupiah,
} from '../utils/format';

interface KuitansiModalProps {
  transaksi: TransaksiMasuk | null;
  onClose: () => void;
}

export const KuitansiModal: React.FC<KuitansiModalProps> = ({ transaksi, onClose }) => {
  if (!transaksi) return null;

  const jenisLabel = JENIS_DANA_META[transaksi.jenis_dana].label;
  const metodeLabel = METODE_BAYAR_LABELS[transaksi.metode_bayar];
  const waUrl = buildWaKuitansiUrl(transaksi);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#073630]/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kuitansi-title"
    >
      <div className="w-full max-w-2xl rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] overflow-hidden my-auto shadow-2xl">
        {/* Toolbar Aksi Modal (disembunyikan saat print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19]">
          <div>
            <h2 id="kuitansi-title" className="text-base font-bold text-[#073630] dark:text-white">
              Kuitansi Digital ZIS
            </h2>
            <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] font-mono-code">
              {transaksi.kode_kuitansi}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D7A65] hover:bg-[#073630] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim Kuitansi &amp; Doa ke WA Donatur</span>
            </a>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Kuitansi</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#E2EAE6] dark:border-[#213B35] text-[#5F736E] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1C3832] flex items-center justify-center cursor-pointer"
              aria-label="Tutup modal kuitansi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Area Kuitansi Siap Cetak */}
        <div id="print-kuitansi-area" className="print-surface p-6 sm:p-8 bg-white text-[#0F2420]">
          {/* Kop Yayasan */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-[#073630]">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#073630] text-[#67D5B5] flex items-center justify-center font-extrabold text-lg shrink-0">
                UA
              </div>
              <div>
                <p className="text-xs font-semibold text-[#0D7A65] tracking-wide">
                  UNIT PENGUMPUL ZAKAT, INFAQ &amp; SHADAQAH
                </p>
                <h3 className="text-lg font-extrabold text-[#073630]">
                  TPQ / Pesantren Ulul Albab
                </h3>
                <p className="text-xs text-slate-600">
                  Yayasan Adrikma Ulul Albab · Cileungsi, Kabupaten Bogor, Jawa Barat
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500">Nomor Kuitansi</p>
              <p className="font-mono-code font-bold text-sm text-[#073630]">
                {transaksi.kode_kuitansi}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {formatTanggal(transaksi.tanggal_transaksi)}
              </p>
            </div>
          </div>

          {/* Detail Pembayaran */}
          <div className="mt-6 space-y-3 text-sm">
            <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-100">
              <span className="col-span-4 text-slate-500">Telah Diterima Dari</span>
              <span className="col-span-8 font-bold text-[#073630]">
                {transaksi.nama_donatur}
              </span>
            </div>
            {transaksi.donatur_alamat && (
              <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-100">
                <span className="col-span-4 text-slate-500">Alamat</span>
                <span className="col-span-8 text-slate-700">{transaksi.donatur_alamat}</span>
              </div>
            )}
            <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-100">
              <span className="col-span-4 text-slate-500">Pos Dana Syar&apos;i</span>
              <span className="col-span-8 font-semibold text-[#0D7A65]">{jenisLabel}</span>
            </div>
            <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-100">
              <span className="col-span-4 text-slate-500">Metode Pembayaran</span>
              <span className="col-span-8 font-medium">{metodeLabel}</span>
            </div>
            <div className="grid grid-cols-12 gap-2 py-2 border-b border-slate-100">
              <span className="col-span-4 text-slate-500">Keterangan</span>
              <span className="col-span-8 text-slate-700">
                {transaksi.keterangan || 'Penunaian amanah dana ZIS'}
              </span>
            </div>
          </div>

          {/* Box Nominal & Terbilang */}
          <div className="mt-5 p-4 rounded-2xl bg-[#E4F6EF]/60 border border-[#BFE8D9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Terbilang</p>
              <p className="text-sm font-semibold italic text-[#073630] mt-0.5">
                &ldquo;{terbilangRupiah(transaksi.nominal)}&rdquo;
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-xs text-slate-500">Jumlah Diterima</p>
              <p className="text-2xl font-extrabold tabular-nums text-[#0D7A65]">
                {formatRupiah(transaksi.nominal)}
              </p>
            </div>
          </div>

          {/* Doa Penerimaan Zakat */}
          <div className="mt-6 p-4 rounded-2xl border border-[#C9A24B]/40 bg-[#C9A24B]/5 text-center">
            <p className="font-arabic text-xl sm:text-2xl text-[#073630] leading-relaxed" dir="rtl">
              آجَرَكَ اللَّهُ فِيمَا أَعْطَيْتَ، وَبَارَكَ فِيمَا أَبْقَيْتَ وَجَعَلَهُ اللَّهُ لَكَ طَهُورًا
            </p>
            <p className="text-xs text-slate-600 mt-1.5">
              Semoga Allah memberikan pahala atas apa yang engkau berikan, memberkahi apa yang masih tersisa, dan menjadikannya penyuci bagimu.
            </p>
          </div>

          {/* Tanda Tangan Amil */}
          <div className="mt-7 flex items-end justify-between text-xs text-slate-600">
            <div>
              <p>Dokumen ini diterbitkan secara elektronik dan sah tanpa tanda tangan basah.</p>
              <p className="mt-0.5 text-slate-400">
                Sistem ZIS Yayasan Adrikma Ulul Albab
              </p>
            </div>
            <div className="text-center min-w-[180px]">
              <p>Cileungsi, {formatTanggal(transaksi.tanggal_transaksi)}</p>
              <p className="mt-1 font-semibold text-[#073630]">Amil / Bendahara ZIS</p>
              <div className="h-10" />
              <p className="font-semibold underline text-[#0F2420]">
                {transaksi.pencatat_nama || 'Ust. Ahmad Fauzi'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Calculator, CheckCircle2, Info } from 'lucide-react';
import { formatRupiah } from '../utils/format';

interface ZakatCalculatorProps {
  canRecordZakat?: boolean;
  onPrefillZakatMaal?: (nominal: number, catatan: string) => void;
}

export const ZakatCalculator: React.FC<ZakatCalculatorProps> = ({
  canRecordZakat,
  onPrefillZakatMaal,
}) => {
  const [tabungan, setTabungan] = useState<string>('85000000');
  const [emasInvestasi, setEmasInvestasi] = useState<string>('65000000');
  const [hutangJatuhTempo, setHutangJatuhTempo] = useState<string>('10000000');
  const [hargaEmasPerGram, setHargaEmasPerGram] = useState<string>('1500000');

  const nTabungan = Math.max(0, Number(tabungan) || 0);
  const nEmas = Math.max(0, Number(emasInvestasi) || 0);
  const nHutang = Math.max(0, Number(hutangJatuhTempo) || 0);
  const nHargaEmas = Math.max(0, Number(hargaEmasPerGram) || 0);

  const nisab = 85 * nHargaEmas;
  const hartaBersih = Math.max(0, nTabungan + nEmas - nHutang);
  const wajibZakat = hartaBersih >= nisab && nisab > 0;
  const estimasiZakat = wajibZakat ? Math.round(hartaBersih * 0.025) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Form Input Harta */}
      <div className="lg:col-span-7 rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
          <span className="w-10 h-10 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#0D7A65] dark:text-[#67D5B5] flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#073630] dark:text-white">
              Kalkulator Zakat Maal (2,5%)
            </h2>
            <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
              Mengacu pada nisab 85 gram emas dan masa kepemilikan genap 1 tahun (haul).
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="calc-tabungan" className="block text-xs font-semibold mb-1.5">
              Tabungan, Deposito &amp; Uang Tunai (Rp)
            </label>
            <input
              id="calc-tabungan"
              type="number"
              min="0"
              step="100000"
              value={tabungan}
              onChange={(e) => setTabungan(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
            />
          </div>

          <div>
            <label htmlFor="calc-emas" className="block text-xs font-semibold mb-1.5">
              Nilai Emas, Saham &amp; Aset Usaha (Rp)
            </label>
            <input
              id="calc-emas"
              type="number"
              min="0"
              step="100000"
              value={emasInvestasi}
              onChange={(e) => setEmasInvestasi(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
            />
          </div>

          <div>
            <label htmlFor="calc-hutang" className="block text-xs font-semibold mb-1.5">
              Hutang Jatuh Tempo / Kewajiban (Rp)
            </label>
            <input
              id="calc-hutang"
              type="number"
              min="0"
              step="100000"
              value={hutangJatuhTempo}
              onChange={(e) => setHutangJatuhTempo(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
            />
          </div>

          <div>
            <label htmlFor="calc-harga-emas" className="block text-xs font-semibold mb-1.5">
              Acuan Harga Emas / Gram (Rp)
            </label>
            <input
              id="calc-harga-emas"
              type="number"
              min="0"
              step="10000"
              value={hargaEmasPerGram}
              onChange={(e) => setHargaEmasPerGram(e.target.value)}
              className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
            />
          </div>
        </div>

        <div className="mt-5 p-4 rounded-2xl bg-[#FAFBF9] dark:bg-[#0E1C19] border border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1] flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[#0D7A65] dark:text-[#67D5B5] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Rumus Syar&apos;i:{' '}
            <strong className="text-[#073630] dark:text-white">
              Zakat = 2,5% × (Total Harta − Hutang Jatuh Tempo)
            </strong>{' '}
            apabila total harta bersih telah mencapai atau melampaui Nisab (85 gram emas).
          </p>
        </div>
      </div>

      {/* Hasil Perhitungan */}
      <div className="lg:col-span-5 rounded-[22px] bg-[#073630] text-white p-6 flex flex-col justify-between space-y-5">
        <div>
          <p className="text-xs text-emerald-100/75">Harta Bersih Kena Zakat</p>
          <p className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
            {formatRupiah(hartaBersih)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 py-4 border-y border-white/15">
          <div>
            <p className="text-xs text-emerald-100/75">Batas Nisab (85 gr)</p>
            <p className="text-sm font-bold tabular-nums mt-1">{formatRupiah(nisab)}</p>
          </div>
          <div>
            <p className="text-xs text-emerald-100/75">Status Kewajiban</p>
            <p
              className={`text-sm font-bold mt-1 flex items-center gap-1.5 ${
                wajibZakat ? 'text-[#67D5B5]' : 'text-[#F07D5A]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{wajibZakat ? 'Wajib Zakat' : 'Belum Nisab'}</span>
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-emerald-100/75">Estimasi Zakat Maal (2,5%)</p>
          <p className="text-3xl font-extrabold tabular-nums text-[#67D5B5] mt-1">
            {formatRupiah(estimasiZakat)}
          </p>
          {!wajibZakat && (
            <p className="text-xs text-emerald-100/75 mt-2">
              Harta belum mencapai nisab, namun Anda tetap dianjurkan menunaikan Infaq atau Shadaqah sesuai kemampuan.
            </p>
          )}
        </div>

        {canRecordZakat && wajibZakat && onPrefillZakatMaal && (
          <button
            type="button"
            onClick={() =>
              onPrefillZakatMaal(
                estimasiZakat,
                `Zakat Maal 2,5% dari harta bersih ${formatRupiah(hartaBersih)}`
              )
            }
            className="w-full min-h-[44px] py-2.5 px-5 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Catat ke Penerimaan Zakat Maal
          </button>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { TrendingUp } from 'lucide-react';
import { JENIS_DANA_META, type PosStat } from '../types';
import { formatRupiah } from '../utils/format';

interface ChartPerPosProps {
  perPos: PosStat[];
  totalMasuk: number;
}

export const ChartPerPos: React.FC<ChartPerPosProps> = ({ perPos, totalMasuk }) => {
  const maxVal = Math.max(1, ...perPos.map((p) => p.total_masuk));

  return (
    <div className="rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 flex flex-col justify-between h-full shadow-[0_2px_12px_rgba(7,54,48,0.03)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#0F2420] dark:text-[#ECF5F2]">
            Penghimpunan per Pos Dana
          </p>
          <p className="text-2xl sm:text-[28px] font-extrabold tabular-nums tracking-tight text-[#073630] dark:text-white mt-1.5">
            {formatRupiah(totalMasuk)}
          </p>
          <p className="text-xs font-medium text-[#0D7A65] dark:text-[#67D5B5] mt-1">
            ↑ Pemisahan dana sesuai pos syar&apos;i
          </p>
        </div>

        <span className="w-9 h-9 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#0D7A65] dark:text-[#67D5B5] flex items-center justify-center shrink-0">
          <TrendingUp className="w-4 h-4" />
        </span>
      </div>

      {/* Vertical Gradient Bar Chart (ala Monthly Revenue pada referensi) */}
      <div className="mt-6 pt-2">
        <div className="grid grid-cols-4 gap-3 sm:gap-5 items-end h-32">
          {perPos.map((item) => {
            const meta = JENIS_DANA_META[item.jenis_dana];
            const heightPct = Math.max(14, Math.round((item.total_masuk / maxVal) * 100));
            return (
              <div
                key={item.jenis_dana}
                className="flex flex-col items-center justify-end h-full group"
                title={`${meta.label}: ${formatRupiah(item.total_masuk)}`}
              >
                <span className="text-[11px] font-semibold tabular-nums text-[#5F736E] dark:text-[#8FA8A1] mb-1.5 truncate max-w-full">
                  {item.total_masuk >= 1_000_000
                    ? `${(item.total_masuk / 1_000_000).toFixed(1)}jt`
                    : `${Math.round(item.total_masuk / 1000)}rb`}
                </span>
                <div className="w-full max-w-[54px] flex-1 flex items-end">
                  <div
                    className="w-full rounded-t-xl transition-all duration-300 bg-gradient-to-t from-[#0B6E5B] via-[#1FA385] to-[#67D5B5] group-hover:brightness-105"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-[#5F736E] dark:text-[#8FA8A1] mt-2 whitespace-nowrap">
                  {meta.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

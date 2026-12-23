import React, { useState } from 'react';
import {
  ArrowRight,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { StatsResponse } from '../types';
import { formatRupiah } from '../utils/format';

interface LoginViewProps {
  onLogin: (username: string, password: string) => Promise<void>;
  stats: StatsResponse | null;
  darkMode: boolean;
  onToggleTheme: () => void;
  authError: string | null;
  isSubmitting: boolean;
}

const DEMO_ACCOUNTS = [
  {
    username: 'admin',
    password: 'admin123',
    label: 'Login sebagai Admin',
    sub: 'Kontrol penuh & kelola data',
  },
  {
    username: 'amil',
    password: 'amil123',
    label: 'Login sebagai Amil / Bendahara',
    sub: 'Input ZIS, ajukan penyaluran, kuitansi',
  },
  {
    username: 'kepsek',
    password: 'kepsek123',
    label: 'Login sebagai Kepsek / Pengasuh',
    sub: 'Dashboard eksekutif & ACC penyaluran',
  },
  {
    username: 'donatur',
    password: 'donatur123',
    label: 'Login sebagai Donatur / Publik',
    sub: 'Transparansi, kuitansi & kalkulator',
  },
] as const;

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  stats,
  darkMode,
  onToggleTheme,
  authError,
  isSubmitting,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    await onLogin(username.trim(), password);
  };

  const handleQuickLogin = async (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    await onLogin(u, p);
  };

  return (
    <div className="min-h-screen canvas-ambient bg-[#E6EFEA] dark:bg-[#081210] text-[#0F2420] dark:text-[#ECF5F2] py-4 sm:py-8 px-3 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-6xl rounded-[28px] bg-[#FAFBF9] dark:bg-[#0E1C19] border border-white/80 dark:border-[#213B35] shadow-[0_24px_60px_rgba(7,54,48,0.09)] p-5 sm:p-8 space-y-8">
        {/* Top Bar Minimal */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0D7A65] to-[#67D5B5] text-white flex items-center justify-center font-extrabold text-sm shadow-sm shrink-0">
              UA
            </div>
            <div className="min-w-0">
              <p className="font-extrabold text-base sm:text-lg tracking-tight truncate text-[#073630] dark:text-white">
                ZIS ULUL ALBAB
              </p>
              <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] truncate">
                Manajemen Zakat, Infaq &amp; Shadaqah
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-10 h-10 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-[#1C3832] transition-colors shrink-0 cursor-pointer"
            aria-label="Ubah tema tampilan"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-[#F07D5A]" />
            ) : (
              <Moon className="w-4 h-4 text-[#073630]" />
            )}
          </button>
        </header>

        {/* Main Split Content */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Kolom Kiri: Forest Teal Hero + Transparansi Publik */}
          <section className="lg:col-span-7 flex flex-col gap-5">
            <div className="rounded-[24px] bg-[#073630] text-white p-6 sm:p-8 islamic-pattern flex-1 flex flex-col justify-between">
              <div>
                <p
                  className="font-arabic text-2xl sm:text-3xl text-[#67D5B5] leading-relaxed text-right"
                  dir="rtl"
                >
                  خُذْ مِنْ أَمْوَالِهِمْ صَدَقَةً تُطَهِّرُهُمْ وَتُزَكِّيهِم بِهَا
                </p>
                <p className="text-xs text-emerald-100/75 mt-1 text-right">
                  QS. At-Taubah: 103 — Ambillah zakat dari sebagian harta mereka untuk menyucikan mereka.
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-white/15">
                <span className="inline-block px-3 py-1 rounded-full bg-[#67D5B5]/15 text-[#67D5B5] text-xs font-semibold">
                  Yayasan Adrikma Ulul Albab · Cileungsi, Bogor
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight text-balance">
                  Portal Amanah Zakat, Infaq &amp; Shadaqah TPQ / Pesantren Ulul Albab
                </h1>
                <p className="text-sm text-emerald-50/80 mt-2.5 leading-relaxed max-w-2xl">
                  Pencatatan dana umat yang terpisah sesuai pos syar&apos;i, kuitansi digital otomatis, persetujuan pengasuh, dan laporan transparansi real-time.
                </p>
              </div>
            </div>

            {/* Ringkasan Transparansi Publik (Soft Blush + Crisp Card) */}
            <div className="rounded-[22px] bg-gradient-to-br from-[#FFF7F4] to-[#FDECE6] dark:from-[#1B2220] dark:to-[#172623] border border-[#F6D7CD] dark:border-[#213B35] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#F3CBC0]/60 dark:border-[#213B35]">
                <div>
                  <h2 className="text-sm font-bold text-[#073630] dark:text-white">
                    Ringkasan Transparansi Publik
                  </h2>
                  <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    Rekapitulasi amanah dana umat secara real-time
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 dark:bg-[#142622] text-xs font-semibold text-[#0D7A65] dark:text-[#67D5B5]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Terverifikasi Syar&apos;i
                </span>
              </div>

              {stats ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4">
                  <div>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">Total Penghimpunan</p>
                    <p className="text-xl font-extrabold tabular-nums text-[#0D7A65] dark:text-[#67D5B5] mt-1">
                      {formatRupiah(stats.totals.total_masuk)}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-0.5">
                      {stats.counts.total_transaksi_masuk} kuitansi · {stats.counts.total_donatur} donatur
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">Disetujui &amp; Disalurkan</p>
                    <p className="text-xl font-extrabold tabular-nums text-[#DC2626] dark:text-rose-400 mt-1">
                      {formatRupiah(stats.totals.total_disalurkan)}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-0.5">
                      {stats.counts.total_penyaluran} program mustahik
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">Saldo Bersih Terjaga</p>
                    <p className="text-xl font-extrabold tabular-nums text-[#073630] dark:text-white mt-1">
                      {formatRupiah(stats.totals.saldo_bersih)}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-0.5">
                      Terpisah per pos ZIS
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-5 text-sm text-[#5F736E] dark:text-[#8FA8A1] flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  Memuat ringkasan dana publik...
                </div>
              )}
            </div>
          </section>

          {/* Kolom Kanan: Login Form + Akses Cepat 1-Klik */}
          <section className="lg:col-span-5">
            <div className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 sm:p-7 h-full flex flex-col justify-between shadow-[0_4px_20px_rgba(7,54,48,0.04)]">
              <div>
                <h2 className="text-xl font-extrabold text-[#073630] dark:text-white">
                  Masuk ke Sistem ZIS
                </h2>
                <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-1">
                  Gunakan akun Anda atau klik salah satu akses cepat demo di bawah.
                </p>

                {authError && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-2xl bg-[#FDECE6] dark:bg-rose-950/50 border border-[#F3CBC0] dark:border-rose-800 text-xs font-medium text-[#C0392B] dark:text-rose-300"
                  >
                    {authError}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                  <div>
                    <label htmlFor="login-username" className="block text-xs font-semibold mb-1.5">
                      Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#5F736E] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Contoh: amil"
                        autoComplete="username"
                        required
                        className="w-full pl-11 pr-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#5F736E] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password"
                        autoComplete="current-password"
                        required
                        className="w-full pl-11 pr-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] py-2.5 px-5 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>

              {/* Panel Akses Cepat 1-Klik */}
              <div className="mt-6 pt-5 border-t border-[#E2EAE6] dark:border-[#213B35]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#5F736E] dark:text-[#8FA8A1] flex items-center gap-1.5 mb-3">
                  <UserCheck className="w-4 h-4 text-[#0D7A65] dark:text-[#67D5B5]" />
                  Akses Cepat Login (Demo 1-Klik)
                </h3>

                <div className="grid grid-cols-1 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleQuickLogin(acc.username, acc.password)}
                      className="w-full text-left px-4 py-2.5 rounded-2xl border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] hover:border-[#0D7A65] hover:bg-[#E4F6EF]/60 dark:hover:bg-[#1C3832] transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold truncate text-[#073630] dark:text-white">
                          {acc.label}
                        </p>
                        <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1] truncate">
                          {acc.sub}
                        </p>
                      </div>
                      <span className="font-mono-code text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#073630] text-[#67D5B5] shrink-0">
                        {acc.username}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

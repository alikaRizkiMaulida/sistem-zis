import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  LayoutGrid,
  List,
  LogOut,
  MessageCircle,
  Moon,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sun,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ChartPerPos } from './components/ChartPerPos';
import { KuitansiModal } from './components/KuitansiModal';
import { LoginView } from './components/LoginView';
import { PrintReportView } from './components/PrintReportView';
import { ZakatCalculator } from './components/ZakatCalculator';
import {
  ASNAF_LABELS,
  DONATUR_TIPE_LABELS,
  JENIS_DANA_META,
  METODE_BAYAR_LABELS,
  ROLE_LABELS,
  STATUS_PENYALURAN_META,
  type AsnafKategori,
  type AuthUser,
  type Donatur,
  type DonaturTipe,
  type JenisDana,
  type MetodeBayar,
  type Penyaluran,
  type PenyaluranStatus,
  type Role,
  type StatsResponse,
  type TransaksiMasuk,
} from './types';
import {
  buildWaKuitansiUrl,
  exportToCsv,
  formatRupiah,
  formatTanggal,
} from './utils/format';

type TabKey = 'ringkasan' | 'masuk' | 'penyaluran' | 'kalkulator' | 'master' | 'donasi_saya';
type ViewMode = 'split' | 'table';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function App() {
  // Light / Dark Mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ulul_albab_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    try {
      localStorage.setItem('ulul_albab_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  // Auth State (Bearer token held strictly in React memory)
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<TabKey>('ringkasan');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [ringkasanFocus, setRingkasanFocus] = useState<'masuk' | 'penyaluran'>('masuk');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Core Data
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [donaturList, setDonaturList] = useState<Donatur[]>([]);
  const [transaksiList, setTransaksiList] = useState<TransaksiMasuk[]>([]);
  const [penyaluranList, setPenyaluranList] = useState<Penyaluran[]>([]);
  const [usersList, setUsersList] = useState<AuthUser[]>([]);

  // Master-Detail Selected IDs
  const [selectedMasukId, setSelectedMasukId] = useState<number | null>(null);
  const [selectedKeluarId, setSelectedKeluarId] = useState<number | null>(null);
  const [selectedPosCard, setSelectedPosCard] = useState<JenisDana | ''>('');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterJenisMasuk, setFilterJenisMasuk] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');
  const [filterSumberKeluar, setFilterSumberKeluar] = useState<string>('');
  const [filterStatusKeluar, setFilterStatusKeluar] = useState<string>('');

  // Modals & Drawers
  const [activeKuitansi, setActiveKuitansi] = useState<TransaksiMasuk | null>(null);
  const [showInputMasukForm, setShowInputMasukForm] = useState<boolean>(true);
  const [showInputKeluarForm, setShowInputKeluarForm] = useState<boolean>(true);

  // Form Penerimaan ZIS
  const [showQuickDonatur, setShowQuickDonatur] = useState(false);
  const [quickDonaturNama, setQuickDonaturNama] = useState('');
  const [quickDonaturTipe, setQuickDonaturTipe] = useState<DonaturTipe>('perorangan');
  const [quickDonaturWa, setQuickDonaturWa] = useState('');
  const [quickDonaturAlamat, setQuickDonaturAlamat] = useState('');

  const [inDonaturId, setInDonaturId] = useState<string>('');
  const [inJenisDana, setInJenisDana] = useState<JenisDana>('zakat_maal');
  const [inNominal, setInNominal] = useState<string>('');
  const [inMetodeBayar, setInMetodeBayar] = useState<MetodeBayar>('transfer_bank');
  const [inTanggal, setInTanggal] = useState<string>(TODAY_ISO);
  const [inKeterangan, setInKeterangan] = useState<string>('');
  const [isSavingMasuk, setIsSavingMasuk] = useState(false);

  const [editingTx, setEditingTx] = useState<TransaksiMasuk | null>(null);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<number | null>(null);

  // Form Penyaluran ZIS
  const [outPenerima, setOutPenerima] = useState('');
  const [outAsnaf, setOutAsnaf] = useState<AsnafKategori>('fakir_miskin');
  const [outSumber, setOutSumber] = useState<JenisDana>('zakat_maal');
  const [outNominal, setOutNominal] = useState('');
  const [outTanggal, setOutTanggal] = useState(TODAY_ISO);
  const [outKeterangan, setOutKeterangan] = useState('');
  const [isSavingKeluar, setIsSavingKeluar] = useState(false);
  const [confirmDeleteKeluarId, setConfirmDeleteKeluarId] = useState<number | null>(null);

  // Master Donatur & Users
  const [newDonaturNama, setNewDonaturNama] = useState('');
  const [newDonaturTipe, setNewDonaturTipe] = useState<DonaturTipe>('perorangan');
  const [newDonaturWa, setNewDonaturWa] = useState('');
  const [newDonaturAlamat, setNewDonaturAlamat] = useState('');
  const [editingDonatur, setEditingDonatur] = useState<Donatur | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newUserRole, setNewUserRole] = useState<Role>('amil');
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}, overrideToken?: string | null): Promise<T> => {
      const activeToken = overrideToken !== undefined ? overrideToken : token;
      const headers = new Headers(options.headers || {});
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Gagal terhubung ke API (${res.status}).`);
      }
      return data as T;
    },
    [token]
  );

  const loadPublicStats = useCallback(async () => {
    try {
      const data = await apiFetch<StatsResponse>('/api/stats', {}, null);
      setStats(data);
    } catch {
      // Ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    loadPublicStats();
  }, [loadPublicStats]);

  const loadDashboardData = useCallback(
    async (authUser: AuthUser, activeToken: string) => {
      setIsLoadingData(true);
      try {
        const masukParams = new URLSearchParams();
        if (filterJenisMasuk) masukParams.set('jenis_dana', filterJenisMasuk);
        if (filterStartDate) masukParams.set('start_date', filterStartDate);
        if (filterEndDate) masukParams.set('end_date', filterEndDate);

        const keluarParams = new URLSearchParams();
        if (filterSumberKeluar) keluarParams.set('sumber_dana', filterSumberKeluar);
        if (filterStatusKeluar) keluarParams.set('status', filterStatusKeluar);

        const requests: Promise<unknown>[] = [
          apiFetch<StatsResponse>('/api/stats', {}, activeToken),
          apiFetch<{ donatur: Donatur[] }>('/api/donatur', {}, activeToken),
          apiFetch<{ transaksi: TransaksiMasuk[] }>(
            `/api/zis/masuk?${masukParams.toString()}`,
            {},
            activeToken
          ),
          apiFetch<{ penyaluran: Penyaluran[] }>(
            `/api/zis/penyaluran?${keluarParams.toString()}`,
            {},
            activeToken
          ),
        ];

        if (authUser.role === 'admin') {
          requests.push(apiFetch<{ users: AuthUser[] }>('/api/users', {}, activeToken));
        }

        const results = await Promise.all(requests);
        setStats(results[0] as StatsResponse);
        const donaturs = (results[1] as { donatur: Donatur[] }).donatur;
        setDonaturList(donaturs);
        if (!inDonaturId && donaturs.length > 0) {
          setInDonaturId(String(donaturs[0].id));
        }
        const txList = (results[2] as { transaksi: TransaksiMasuk[] }).transaksi;
        setTransaksiList(txList);
        const slrList = (results[3] as { penyaluran: Penyaluran[] }).penyaluran;
        setPenyaluranList(slrList);

        if (authUser.role === 'admin' && results[4]) {
          setUsersList((results[4] as { users: AuthUser[] }).users);
        } else {
          setUsersList([]);
        }
      } catch (err) {
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal memuat data.',
        });
      } finally {
        setIsLoadingData(false);
      }
    },
    [
      apiFetch,
      filterEndDate,
      filterJenisMasuk,
      filterStartDate,
      filterStatusKeluar,
      filterSumberKeluar,
      inDonaturId,
    ]
  );

  useEffect(() => {
    if (currentUser && token) {
      loadDashboardData(currentUser, token);
    }
  }, [currentUser, token, loadDashboardData]);

  // Client-side search & pos filter on displayed lists
  const filteredMasuk = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transaksiList.filter((t) => {
      if (selectedPosCard && activeTab === 'ringkasan' && t.jenis_dana !== selectedPosCard) {
        return false;
      }
      if (!q) return true;
      return (
        t.kode_kuitansi.toLowerCase().includes(q) ||
        t.nama_donatur.toLowerCase().includes(q) ||
        (t.keterangan || '').toLowerCase().includes(q)
      );
    });
  }, [transaksiList, searchQuery, selectedPosCard, activeTab]);

  const filteredKeluar = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return penyaluranList.filter((p) => {
      if (selectedPosCard && activeTab === 'ringkasan' && p.sumber_dana !== selectedPosCard) {
        return false;
      }
      if (!q) return true;
      return (
        p.kode_penyaluran.toLowerCase().includes(q) ||
        p.nama_penerima.toLowerCase().includes(q) ||
        (p.keterangan || '').toLowerCase().includes(q)
      );
    });
  }, [penyaluranList, searchQuery, selectedPosCard, activeTab]);

  // Auto-select first item for Master-Detail inspector
  const activeMasukItem = useMemo(() => {
    if (filteredMasuk.length === 0) return null;
    return filteredMasuk.find((t) => t.id === selectedMasukId) || filteredMasuk[0];
  }, [filteredMasuk, selectedMasukId]);

  const activeKeluarItem = useMemo(() => {
    if (filteredKeluar.length === 0) return null;
    return filteredKeluar.find((p) => p.id === selectedKeluarId) || filteredKeluar[0];
  }, [filteredKeluar, selectedKeluarId]);

  // Login / Logout
  const handleLogin = async (username: string, password: string) => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        },
        null
      );
      setToken(res.token);
      setCurrentUser(res.user);
      setActiveTab('ringkasan');
      setRingkasanFocus(res.user.role === 'kepsek' ? 'penyaluran' : 'masuk');
      setNotice({
        type: 'success',
        text: `Assalamu'alaikum, ${res.user.nama_lengkap} (${ROLE_LABELS[res.user.role]}).`,
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setCurrentUser(null);
    setDonaturList([]);
    setTransaksiList([]);
    setPenyaluranList([]);
    setUsersList([]);
    setActiveKuitansi(null);
    setNotice(null);
    setAuthError(null);
    loadPublicStats();
  };

  const refreshAll = async () => {
    if (currentUser && token) {
      await loadDashboardData(currentUser, token);
    }
  };

  const role = currentUser?.role;
  const isStaff = role === 'admin' || role === 'amil' || role === 'kepsek';
  const canInputZis = role === 'admin' || role === 'amil';
  const canApprovePenyaluran = role === 'kepsek' || role === 'admin';
  const canExport = role === 'admin' || role === 'kepsek';
  const isAdmin = role === 'admin';

  const selectedPosStat = useMemo(
    () => stats?.per_pos.find((p) => p.jenis_dana === outSumber),
    [stats, outSumber]
  );

  const navItems: { key: TabKey; label: string }[] = useMemo(() => {
    if (role === 'admin') {
      return [
        { key: 'ringkasan', label: 'Ringkasan' },
        { key: 'masuk', label: 'Penerimaan ZIS' },
        { key: 'penyaluran', label: 'Penyaluran' },
        { key: 'kalkulator', label: 'Kalkulator' },
        { key: 'master', label: 'Admin & Akun' },
      ];
    }
    if (role === 'amil') {
      return [
        { key: 'ringkasan', label: 'Ringkasan' },
        { key: 'masuk', label: 'Input ZIS Masuk' },
        { key: 'penyaluran', label: 'Ajukan Penyaluran' },
        { key: 'kalkulator', label: 'Kalkulator' },
        { key: 'master', label: 'Data Donatur' },
      ];
    }
    if (role === 'kepsek') {
      return [
        { key: 'ringkasan', label: 'Dashboard Eksekutif' },
        { key: 'penyaluran', label: 'Persetujuan ACC' },
        { key: 'masuk', label: 'Laporan Penerimaan' },
        { key: 'kalkulator', label: 'Kalkulator' },
      ];
    }
    return [
      { key: 'ringkasan', label: 'Transparansi Publik' },
      { key: 'donasi_saya', label: 'Donasi Saya' },
      { key: 'kalkulator', label: 'Kalkulator Zakat' },
    ];
  }, [role]);

  const pendingApprovals = useMemo(
    () => penyaluranList.filter((p) => p.status === 'menunggu_acc'),
    [penyaluranList]
  );

  const ownDonations = useMemo(
    () => transaksiList.filter((t) => t.is_own),
    [transaksiList]
  );

  // CRUD Handlers
  const handleQuickCreateDonatur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDonaturNama.trim()) return;
    try {
      const res = await apiFetch<{ donatur: Donatur }>('/api/donatur', {
        method: 'POST',
        body: JSON.stringify({
          nama_donatur: quickDonaturNama.trim(),
          tipe: quickDonaturTipe,
          no_wa: quickDonaturWa.trim() || null,
          alamat: quickDonaturAlamat.trim() || null,
        }),
      });
      setDonaturList((prev) => [res.donatur, ...prev]);
      setInDonaturId(String(res.donatur.id));
      setQuickDonaturNama('');
      setQuickDonaturWa('');
      setQuickDonaturAlamat('');
      setShowQuickDonatur(false);
      setNotice({ type: 'success', text: `Donatur "${res.donatur.nama_donatur}" ditambahkan.` });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menambah donatur.' });
    }
  };

  const handleCreateMasuk = async (e: React.FormEvent) => {
    e.preventDefault();
    const nominalVal = Number(inNominal);
    if (!inDonaturId || !Number.isFinite(nominalVal) || nominalVal <= 0) {
      setNotice({ type: 'error', text: 'Pilih donatur dan masukkan nominal lebih dari Rp 0.' });
      return;
    }
    setIsSavingMasuk(true);
    try {
      const res = await apiFetch<{ transaksi: { id: number; kode_kuitansi: string } }>(
        '/api/zis/masuk',
        {
          method: 'POST',
          body: JSON.stringify({
            donatur_id: Number(inDonaturId),
            jenis_dana: inJenisDana,
            nominal: nominalVal,
            metode_bayar: inMetodeBayar,
            tanggal_transaksi: inTanggal,
            keterangan: inKeterangan.trim() || null,
          }),
        }
      );
      setInNominal('');
      setInKeterangan('');
      setSelectedMasukId(res.transaksi.id);
      await refreshAll();
      setNotice({
        type: 'success',
        text: `Penerimaan ZIS dicatat dengan nomor kuitansi ${res.transaksi.kode_kuitansi}.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan transaksi.' });
    } finally {
      setIsSavingMasuk(false);
    }
  };

  const handleUpdateMasuk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    try {
      await apiFetch(`/api/zis/masuk/${editingTx.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          jenis_dana: editingTx.jenis_dana,
          nominal: Number(editingTx.nominal),
          metode_bayar: editingTx.metode_bayar,
          tanggal_transaksi: editingTx.tanggal_transaksi,
          keterangan: editingTx.keterangan,
        }),
      });
      setEditingTx(null);
      await refreshAll();
      setNotice({ type: 'success', text: 'Transaksi penerimaan berhasil diperbarui.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal memperbarui transaksi.' });
    }
  };

  const handleDeleteMasuk = async (id: number) => {
    try {
      await apiFetch(`/api/zis/masuk/${id}`, { method: 'DELETE' });
      setConfirmDeleteTxId(null);
      if (selectedMasukId === id) setSelectedMasukId(null);
      await refreshAll();
      setNotice({ type: 'success', text: 'Transaksi penerimaan dihapus.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus transaksi.' });
    }
  };

  const handleCreatePenyaluran = async (e: React.FormEvent) => {
    e.preventDefault();
    const nominalVal = Number(outNominal);
    if (!outPenerima.trim() || !Number.isFinite(nominalVal) || nominalVal <= 0) {
      setNotice({ type: 'error', text: 'Nama penerima dan nominal (> Rp 0) wajib diisi.' });
      return;
    }
    if (selectedPosStat && nominalVal > selectedPosStat.saldo_tersedia) {
      setNotice({
        type: 'error',
        text: `Nominal melebihi saldo tersedia pos ${JENIS_DANA_META[outSumber].label} (${formatRupiah(selectedPosStat.saldo_tersedia)}).`,
      });
      return;
    }
    setIsSavingKeluar(true);
    try {
      const res = await apiFetch<{ penyaluran: { id: number; kode_penyaluran: string } }>(
        '/api/zis/penyaluran',
        {
          method: 'POST',
          body: JSON.stringify({
            nama_penerima: outPenerima.trim(),
            asnaf_kategori: outAsnaf,
            sumber_dana: outSumber,
            nominal: nominalVal,
            tanggal_penyaluran: outTanggal,
            keterangan: outKeterangan.trim() || null,
          }),
        }
      );
      setOutPenerima('');
      setOutNominal('');
      setOutKeterangan('');
      setSelectedKeluarId(res.penyaluran.id);
      await refreshAll();
      setNotice({
        type: 'success',
        text: `Pengajuan penyaluran ${res.penyaluran.kode_penyaluran} dikirim dengan status Menunggu ACC.`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal mengajukan penyaluran.' });
    } finally {
      setIsSavingKeluar(false);
    }
  };

  const handleUpdatePenyaluranStatus = async (id: number, status: PenyaluranStatus) => {
    try {
      await apiFetch(`/api/zis/penyaluran/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await refreshAll();
      setNotice({
        type: 'success',
        text:
          status === 'disetujui'
            ? 'Penyaluran telah disetujui (ACC).'
            : 'Status penyaluran diperbarui menjadi Sudah Disalurkan.',
      });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal mengubah status penyaluran.' });
    }
  };

  const handleDeletePenyaluran = async (id: number) => {
    try {
      await apiFetch(`/api/zis/penyaluran/${id}`, { method: 'DELETE' });
      setConfirmDeleteKeluarId(null);
      if (selectedKeluarId === id) setSelectedKeluarId(null);
      await refreshAll();
      setNotice({ type: 'success', text: 'Data penyaluran dihapus.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus data penyaluran.' });
    }
  };

  const handleSaveMasterDonatur = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDonatur) {
        await apiFetch(`/api/donatur/${editingDonatur.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            nama_donatur: editingDonatur.nama_donatur,
            tipe: editingDonatur.tipe,
            no_wa: editingDonatur.no_wa,
            alamat: editingDonatur.alamat,
          }),
        });
        setEditingDonatur(null);
        setNotice({ type: 'success', text: 'Data donatur diperbarui.' });
      } else {
        if (!newDonaturNama.trim()) return;
        await apiFetch('/api/donatur', {
          method: 'POST',
          body: JSON.stringify({
            nama_donatur: newDonaturNama.trim(),
            tipe: newDonaturTipe,
            no_wa: newDonaturWa.trim() || null,
            alamat: newDonaturAlamat.trim() || null,
          }),
        });
        setNewDonaturNama('');
        setNewDonaturWa('');
        setNewDonaturAlamat('');
        setNotice({ type: 'success', text: 'Donatur baru ditambahkan.' });
      }
      await refreshAll();
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menyimpan donatur.' });
    }
  };

  const handleDeleteDonatur = async (id: number) => {
    try {
      await apiFetch(`/api/donatur/${id}`, { method: 'DELETE' });
      await refreshAll();
      setNotice({ type: 'success', text: 'Donatur berhasil dihapus.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus donatur.' });
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          username: newUsername.trim(),
          password: newPassword,
          nama_lengkap: newFullName.trim(),
          role: newUserRole,
        }),
      });
      setNewUsername('');
      setNewPassword('');
      setNewFullName('');
      await refreshAll();
      setNotice({ type: 'success', text: 'Pengguna baru berhasil ditambahkan.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menambah pengguna.' });
    }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      await apiFetch(`/api/users/${id}`, { method: 'DELETE' });
      await refreshAll();
      setNotice({ type: 'success', text: 'Akun pengguna dihapus.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal menghapus pengguna.' });
    }
  };

  const handleResetDemo = async () => {
    try {
      await apiFetch('/api/admin/reset-demo', { method: 'POST' });
      setConfirmResetDemo(false);
      await refreshAll();
      setNotice({ type: 'success', text: 'Data dummy berhasil direset ke kondisi awal.' });
    } catch (err) {
      setNotice({ type: 'error', text: err instanceof Error ? err.message : 'Gagal mereset data.' });
    }
  };

  const handleExportMasukCsv = () => {
    exportToCsv(
      `zis-penerimaan-${TODAY_ISO}.csv`,
      ['Kode Kuitansi', 'Tanggal', 'Donatur', 'Jenis Dana', 'Nominal (IDR)', 'Metode Bayar', 'Keterangan'],
      transaksiList.map((t) => [
        t.kode_kuitansi,
        t.tanggal_transaksi,
        t.nama_donatur,
        JENIS_DANA_META[t.jenis_dana].label,
        t.nominal,
        METODE_BAYAR_LABELS[t.metode_bayar],
        t.keterangan || '',
      ])
    );
  };

  const handleExportPenyaluranCsv = () => {
    exportToCsv(
      `zis-penyaluran-${TODAY_ISO}.csv`,
      ['Kode Penyaluran', 'Tanggal', 'Penerima / Program', 'Asnaf', 'Sumber Dana', 'Nominal (IDR)', 'Status', 'Keterangan'],
      penyaluranList.map((p) => [
        p.kode_penyaluran,
        p.tanggal_penyaluran,
        p.nama_penerima,
        ASNAF_LABELS[p.asnaf_kategori],
        JENIS_DANA_META[p.sumber_dana].label,
        p.nominal,
        STATUS_PENYALURAN_META[p.status].label,
        p.keterangan || '',
      ])
    );
  };

  const handlePrintOfficialReport = () => {
    setActiveKuitansi(null);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  if (!currentUser || !token) {
    return (
      <LoginView
        onLogin={handleLogin}
        stats={stats}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        authError={authError}
        isSubmitting={isLoggingIn}
      />
    );
  }

  const pageMeta: Record<TabKey, { title: string; subtitle: string }> = {
    ringkasan: {
      title:
        role === 'kepsek'
          ? 'Dashboard Eksekutif'
          : role === 'donatur'
          ? 'Transparansi Publik ZIS'
          : role === 'amil'
          ? 'Operasional Amil ZIS'
          : 'Dashboard Admin Yayasan',
      subtitle:
        role === 'kepsek'
          ? 'Pengawasan saldo per pos syar’i, otorisasi penyaluran (ACC), dan cetak laporan resmi.'
          : role === 'donatur'
          ? 'Rekap penghimpunan & penyaluran dana umat secara transparan serta riwayat donasi Anda.'
          : role === 'amil'
          ? 'Catat penerimaan ZIS, terbitkan kuitansi digital, kirim WA, dan ajukan penyaluran.'
          : 'Kontrol penuh data donatur, transaksi ZIS, persetujuan, akun pengguna, dan export CSV.',
    },
    masuk: {
      title: role === 'kepsek' ? 'Laporan Penerimaan ZIS' : 'Penerimaan ZIS',
      subtitle:
        role === 'kepsek'
          ? 'Pantau seluruh transaksi masuk dan cetak kuitansi atau export CSV (tanpa hak ubah).'
          : 'Catat zakat, infaq, shadaqah, dan terbitkan kuitansi digital otomatis.',
    },
    penyaluran: {
      title: role === 'kepsek' ? 'Persetujuan Penyaluran (ACC)' : 'Penyaluran Dana',
      subtitle:
        role === 'kepsek'
          ? 'Tinjau pengajuan dari Amil dan berikan persetujuan (ACC) penyaluran dana.'
          : 'Ajukan penyaluran mustahik dengan validasi kecukupan saldo pos dana.',
    },
    kalkulator: {
      title: 'Kalkulator Zakat',
      subtitle: 'Hitung kewajiban Zakat Maal 2,5% berdasarkan acuan nisab 85 gram emas.',
    },
    master: {
      title: isAdmin ? 'Admin, Donatur & Akun' : 'Database Donatur',
      subtitle: isAdmin
        ? 'Kelola donatur, akun pengguna, hak akses, dan reset data demo.'
        : 'Tambah daftar muzakki/donatur baru untuk pencatatan transaksi (tanpa hak edit/hapus).',
    },
    donasi_saya: {
      title: 'Riwayat Donasi Saya',
      subtitle: 'Daftar penunaian ZIS atas akun Anda beserta kuitansi digital resmi.',
    },
  };

  // Hitung rasio penyaluran untuk kartu spline
  const rasioPenyaluran =
    stats && stats.totals.total_masuk > 0
      ? Math.round((stats.totals.total_disalurkan / stats.totals.total_masuk) * 100)
      : 0;

  // Render Master-Detail Split untuk Penerimaan ZIS
  const renderMasukMasterDetail = () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Kiri: Daftar Gelap Deep Forest Teal */}
      <div className="lg:col-span-5 rounded-[24px] bg-[#073630] text-white p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4">
            <h3 className="text-base font-bold">Penerimaan Terbaru</h3>
            <span className="text-xs text-emerald-100/75">
              {filteredMasuk.length} kuitansi
            </span>
          </div>

          {filteredMasuk.length === 0 ? (
            <p className="py-10 text-center text-sm text-emerald-100/70">
              Belum ada transaksi sesuai filter.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
              {filteredMasuk.map((tx) => {
                const isSelected = activeMasukItem?.id === tx.id;
                const posMeta = JENIS_DANA_META[tx.jenis_dana];
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedMasukId(tx.id)}
                    className={`w-full text-left p-3.5 rounded-2xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-[#D8F3E8] text-[#073630] shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                          isSelected
                            ? 'bg-[#073630] text-[#67D5B5]'
                            : 'bg-white/15 text-[#67D5B5]'
                        }`}
                      >
                        {tx.nama_donatur.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-mono-code text-xs font-bold truncate">
                          #{tx.kode_kuitansi}
                        </p>
                        <p
                          className={`text-xs truncate ${
                            isSelected ? 'text-[#28544C]' : 'text-emerald-100/75'
                          }`}
                        >
                          {tx.nama_donatur}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isSelected
                            ? 'bg-white/80 text-[#073630]'
                            : 'bg-white/10 text-[#67D5B5]'
                        }`}
                      >
                        {posMeta.shortLabel}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatRupiah(tx.nominal)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Kanan: Detail Inspector Kuitansi & Stepper */}
      <div className="lg:col-span-7 rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 flex flex-col justify-between shadow-[0_2px_12px_rgba(7,54,48,0.03)]">
        {activeMasukItem ? (
          <>
            <div>
              {/* Header Detail */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-[#E2EAE6] dark:border-[#213B35]">
                <div>
                  <p className="text-xs font-semibold text-[#5F736E] dark:text-[#8FA8A1]">
                    Detail Kuitansi Penerimaan
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1">
                    <h3 className="text-2xl font-extrabold font-mono-code tracking-tight text-[#073630] dark:text-white">
                      #{activeMasukItem.kode_kuitansi}
                    </h3>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E4F6EF] dark:bg-[#1C3832] text-[#0D7A65] dark:text-[#67D5B5]">
                      {JENIS_DANA_META[activeMasukItem.jenis_dana].label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(isStaff || activeMasukItem.is_own) && (
                    <button
                      type="button"
                      onClick={() => setActiveKuitansi(activeMasukItem)}
                      className="px-3.5 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak Kuitansi</span>
                    </button>
                  )}
                  {canInputZis && (
                    <a
                      href={buildWaKuitansiUrl(activeMasukItem)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-9 h-9 rounded-full border border-[#E2EAE6] dark:border-[#213B35] text-[#0D7A65] dark:text-[#67D5B5] hover:bg-[#E4F6EF] dark:hover:bg-[#1C3832] flex items-center justify-center transition-colors"
                      title="Kirim Kuitansi & Doa ke WA Donatur"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                  )}
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(activeMasukItem);
                          setActiveTab('masuk');
                          setViewMode('table');
                        }}
                        className="w-9 h-9 rounded-full border border-[#E2EAE6] dark:border-[#213B35] hover:bg-slate-100 dark:hover:bg-[#1C3832] flex items-center justify-center cursor-pointer"
                        title="Edit Transaksi"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {confirmDeleteTxId === activeMasukItem.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteMasuk(activeMasukItem.id)}
                          className="px-3 py-1.5 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                        >
                          Hapus?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTxId(activeMasukItem.id)}
                          className="w-9 h-9 rounded-full border border-rose-200 dark:border-rose-800 text-[#DC2626] hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                          title="Hapus Transaksi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Info Donatur & Tanggal */}
              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center border-b border-[#E2EAE6] dark:border-[#213B35]">
                <div className="sm:col-span-6 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#073630] text-[#67D5B5] flex items-center justify-center font-bold text-sm shrink-0">
                    {activeMasukItem.nama_donatur.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate text-[#073630] dark:text-white">
                      {activeMasukItem.nama_donatur}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] truncate">
                      {activeMasukItem.donatur_alamat || DONATUR_TIPE_LABELS[activeMasukItem.donatur_tipe]}
                    </p>
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">Tanggal Transaksi</p>
                  <p className="text-xs font-bold mt-0.5">
                    {formatTanggal(activeMasukItem.tanggal_transaksi)}
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">Metode Bayar</p>
                  <p className="text-xs font-bold mt-0.5 text-[#0D7A65] dark:text-[#67D5B5]">
                    {METODE_BAYAR_LABELS[activeMasukItem.metode_bayar]}
                  </p>
                </div>
              </div>

              {/* Tabel Rincian Item */}
              <div className="py-5 space-y-3 text-sm">
                <div className="grid grid-cols-12 text-xs text-[#5F736E] dark:text-[#8FA8A1] pb-2 border-b border-[#E2EAE6] dark:border-[#213B35]">
                  <span className="col-span-6">Pos &amp; Keterangan Amanah</span>
                  <span className="col-span-3 text-right">Pencatat</span>
                  <span className="col-span-3 text-right">Nominal</span>
                </div>
                <div className="grid grid-cols-12 items-start py-1.5">
                  <div className="col-span-6 pr-2">
                    <p className="font-semibold text-[#073630] dark:text-white">
                      {JENIS_DANA_META[activeMasukItem.jenis_dana].label}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-0.5">
                      {activeMasukItem.keterangan || 'Penunaian dana umat TPQ / Pesantren Ulul Albab'}
                    </p>
                  </div>
                  <div className="col-span-3 text-right text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    {activeMasukItem.pencatat_nama || 'Amil ZIS'}
                  </div>
                  <div className="col-span-3 text-right font-bold tabular-nums">
                    {formatRupiah(activeMasukItem.nominal)}
                  </div>
                </div>

                <div className="mt-4 px-4 py-3 rounded-2xl bg-[#E4F6EF] dark:bg-[#1C3832] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#073630] dark:text-[#67D5B5]">
                    Total Dana Diterima
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-[#073630] dark:text-white">
                    {formatRupiah(activeMasukItem.nominal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Horizontal Progress Stepper (ala Payment Activity) */}
            <div className="pt-4 border-t border-[#E2EAE6] dark:border-[#213B35]">
              <div className="flex items-center justify-between mb-4">
                <p className="text-xs font-bold text-[#073630] dark:text-white">
                  Alur Verifikasi Kuitansi
                </p>
                <span className="text-xs font-semibold text-[#0D7A65] dark:text-[#67D5B5]">
                  Tercatat Real-Time
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 relative">
                <div className="flex flex-col items-center text-center">
                  <span className="w-6 h-6 rounded-full bg-[#0D7A65] text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Dicatat Amil</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    {formatTanggal(activeMasukItem.tanggal_transaksi)}
                  </p>
                </div>
                <div className="flex flex-col items-center text-center">
                  <span className="w-6 h-6 rounded-full bg-[#0D7A65] text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Masuk Pos Syar&apos;i</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    {JENIS_DANA_META[activeMasukItem.jenis_dana].shortLabel}
                  </p>
                </div>
                <div className="flex flex-col items-center text-center">
                  <span className="w-6 h-6 rounded-full border-2 border-[#0D7A65] bg-[#E4F6EF] text-[#0D7A65] flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Kuitansi Terbit</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    Siap Cetak / WA
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="py-16 text-center text-sm text-[#5F736E] dark:text-[#8FA8A1]">
            Pilih transaksi di sebelah kiri untuk melihat rincian kuitansi.
          </div>
        )}
      </div>
    </div>
  );

  // Render Master-Detail Split untuk Penyaluran ZIS
  const renderPenyaluranMasterDetail = () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Kiri: Daftar Gelap Penyaluran */}
      <div className="lg:col-span-5 rounded-[24px] bg-[#073630] text-white p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4">
            <h3 className="text-base font-bold">Daftar Penyaluran</h3>
            <span className="text-xs text-emerald-100/75">
              {filteredKeluar.length} program
            </span>
          </div>

          {filteredKeluar.length === 0 ? (
            <p className="py-10 text-center text-sm text-emerald-100/70">
              Belum ada program penyaluran sesuai filter.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
              {filteredKeluar.map((p) => {
                const isSelected = activeKeluarItem?.id === p.id;
                const statusMeta = STATUS_PENYALURAN_META[p.status];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedKeluarId(p.id)}
                    className={`w-full text-left p-3.5 rounded-2xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-[#D8F3E8] text-[#073630] shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                          isSelected
                            ? 'bg-[#073630] text-[#67D5B5]'
                            : 'bg-white/15 text-[#F07D5A]'
                        }`}
                      >
                        {p.nama_penerima.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-mono-code text-xs font-bold truncate">
                          #{p.kode_penyaluran}
                        </p>
                        <p
                          className={`text-xs truncate ${
                            isSelected ? 'text-[#28544C]' : 'text-emerald-100/75'
                          }`}
                        >
                          {p.nama_penerima}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          p.status === 'menunggu_acc'
                            ? 'bg-[#FDECE6] text-[#C0392B]'
                            : p.status === 'disetujui'
                            ? 'bg-[#E0ECFF] text-[#1D4ED8]'
                            : 'bg-[#E4F6EF] text-[#0D7A65]'
                        }`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatRupiah(p.nominal)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Kanan: Detail Inspector Penyaluran + Tombol ACC */}
      <div className="lg:col-span-7 rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 flex flex-col justify-between shadow-[0_2px_12px_rgba(7,54,48,0.03)]">
        {activeKeluarItem ? (
          <>
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-5 border-b border-[#E2EAE6] dark:border-[#213B35]">
                <div>
                  <p className="text-xs font-semibold text-[#5F736E] dark:text-[#8FA8A1]">
                    Detail Program Penyaluran
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1">
                    <h3 className="text-2xl font-extrabold font-mono-code tracking-tight text-[#073630] dark:text-white">
                      #{activeKeluarItem.kode_penyaluran}
                    </h3>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        activeKeluarItem.status === 'menunggu_acc'
                          ? 'bg-[#FDECE6] text-[#C0392B]'
                          : activeKeluarItem.status === 'disetujui'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-[#E4F6EF] text-[#0D7A65]'
                      }`}
                    >
                      {STATUS_PENYALURAN_META[activeKeluarItem.status].label}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canApprovePenyaluran && activeKeluarItem.status === 'menunggu_acc' && (
                    <button
                      type="button"
                      onClick={() => handleUpdatePenyaluranStatus(activeKeluarItem.id, 'disetujui')}
                      className="px-4 py-2 rounded-full bg-[#0D7A65] hover:bg-[#073630] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Setujui Penyaluran (ACC)</span>
                    </button>
                  )}
                  {canApprovePenyaluran && activeKeluarItem.status === 'disetujui' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdatePenyaluranStatus(activeKeluarItem.id, 'disalurkan')
                      }
                      className="px-4 py-2 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-xs font-bold cursor-pointer"
                    >
                      Tandai Sudah Disalurkan
                    </button>
                  )}
                  {isAdmin &&
                    (confirmDeleteKeluarId === activeKeluarItem.id ? (
                      <button
                        type="button"
                        onClick={() => handleDeletePenyaluran(activeKeluarItem.id)}
                        className="px-3 py-1.5 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                      >
                        Hapus?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteKeluarId(activeKeluarItem.id)}
                        className="w-9 h-9 rounded-full border border-rose-200 dark:border-rose-800 text-[#DC2626] hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
                        title="Hapus Penyaluran"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                </div>
              </div>

              <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center border-b border-[#E2EAE6] dark:border-[#213B35]">
                <div className="sm:col-span-6">
                  <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">
                    Mustahik / Penerima Manfaat
                  </p>
                  <p className="font-bold text-sm text-[#073630] dark:text-white mt-0.5">
                    {activeKeluarItem.nama_penerima}
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">Tanggal</p>
                  <p className="text-xs font-bold mt-0.5">
                    {formatTanggal(activeKeluarItem.tanggal_penyaluran)}
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">Sumber Pos</p>
                  <p className="text-xs font-bold mt-0.5 text-[#0D7A65] dark:text-[#67D5B5]">
                    {JENIS_DANA_META[activeKeluarItem.sumber_dana].label}
                  </p>
                </div>
              </div>

              <div className="py-5 space-y-3 text-sm">
                <div className="flex justify-between text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                  <span>Kategori Asnaf / Program</span>
                  <span className="font-bold text-[#073630] dark:text-white">
                    {ASNAF_LABELS[activeKeluarItem.asnaf_kategori]}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                  <span>Keterangan Penyaluran</span>
                  <span className="text-right max-w-md text-[#0F2420] dark:text-slate-200">
                    {activeKeluarItem.keterangan || '-'}
                  </span>
                </div>
                <div className="mt-4 px-4 py-3 rounded-2xl bg-[#FDECE6] dark:bg-rose-950/30 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#B83B23] dark:text-rose-300">
                    Total Dana Disalurkan
                  </span>
                  <span className="text-lg font-extrabold tabular-nums text-[#B83B23] dark:text-rose-300">
                    {formatRupiah(activeKeluarItem.nominal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Stepper Status Persetujuan */}
            <div className="pt-4 border-t border-[#E2EAE6] dark:border-[#213B35]">
              <p className="text-xs font-bold text-[#073630] dark:text-white mb-4">
                Alur Otorisasi Penyaluran
              </p>
              <div className="grid grid-cols-3 gap-2">
                <div className="flex flex-col items-center text-center">
                  <span className="w-6 h-6 rounded-full bg-[#0D7A65] text-white flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Diajukan Amil</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    {formatTanggal(activeKeluarItem.tanggal_penyaluran)}
                  </p>
                </div>

                <div className="flex flex-col items-center text-center">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      activeKeluarItem.status !== 'menunggu_acc'
                        ? 'bg-[#0D7A65] text-white'
                        : 'border-2 border-[#F07D5A] text-[#F07D5A]'
                    }`}
                  >
                    {activeKeluarItem.status !== 'menunggu_acc' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Persetujuan Pengasuh</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    {activeKeluarItem.penyetuju_nama || 'Menunggu ACC'}
                  </p>
                </div>

                <div className="flex flex-col items-center text-center">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      activeKeluarItem.status === 'disalurkan'
                        ? 'bg-[#0D7A65] text-white'
                        : 'border-2 border-slate-300 dark:border-slate-600 text-slate-400'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <p className="text-[11px] font-bold mt-1.5">Disalurkan</p>
                  <p className="text-[10px] text-[#5F736E] dark:text-[#8FA8A1]">
                    {activeKeluarItem.status === 'disalurkan' ? 'Tuntas' : 'Proses'}
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="py-16 text-center text-sm text-[#5F736E] dark:text-[#8FA8A1]">
            Pilih program penyaluran di sebelah kiri untuk melihat rincian.
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen canvas-ambient bg-[#E6EFEA] dark:bg-[#081210] text-[#0F2420] dark:text-[#ECF5F2] py-3 sm:py-6 px-2 sm:px-6">
      {/* MAIN ROUNDED APP SHELL */}
      <div className="no-print max-w-[1320px] mx-auto rounded-[28px] bg-[#FAFBF9] dark:bg-[#0E1C19] border border-white/80 dark:border-[#213B35] shadow-[0_24px_60px_rgba(7,54,48,0.09)] p-4 sm:p-7 space-y-6">
        {/* TOP NAVIGATION BAR (3-Zone Contract ala Referensi Billbay) */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          {/* Zona 1: Brand Mark */}
          <button
            type="button"
            onClick={() => setActiveTab('ringkasan')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0D7A65] to-[#67D5B5] text-white flex items-center justify-center font-extrabold text-sm shadow-sm">
              UA
            </span>
            <span>
              <span className="block font-extrabold text-base tracking-tight text-[#073630] dark:text-white">
                ZIS ULUL ALBAB
              </span>
              <span className="block text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">
                Yayasan Adrikma · Cileungsi
              </span>
            </span>
          </button>

          {/* Zona 2: Dark Forest Teal Pill Nav */}
          <nav className="order-3 lg:order-2 w-full lg:w-auto overflow-x-auto">
            <div className="inline-flex items-center gap-1 p-1.5 rounded-full bg-[#073630] text-white min-w-max">
              {navItems.map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#67D5B5] text-[#062C27] font-bold shadow-xs'
                        : 'text-emerald-50/85 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Zona 3: Role Active & Action Circles */}
          <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] text-xs font-semibold text-[#073630] dark:text-[#67D5B5] whitespace-nowrap">
              <Shield className="w-3.5 h-3.5 text-[#0D7A65] dark:text-[#67D5B5]" />
              {ROLE_LABELS[currentUser.role]}
            </span>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="w-9 h-9 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-[#1C3832] transition-colors cursor-pointer"
              aria-label="Ubah mode terang atau gelap"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-[#F07D5A]" />
              ) : (
                <Moon className="w-4 h-4 text-[#073630]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] hover:border-[#F07D5A] text-xs font-semibold text-[#073630] dark:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Logout atau ganti role demo"
            >
              <LogOut className="w-3.5 h-3.5 text-[#F07D5A]" />
              <span>Ganti Role</span>
            </button>
          </div>
        </header>

        {/* PAGE HEADER ROW */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-3.5">
            {activeTab !== 'ringkasan' ? (
              <button
                type="button"
                onClick={() => setActiveTab('ringkasan')}
                className="w-10 h-10 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-[#1C3832] transition-colors shrink-0 cursor-pointer"
                aria-label="Kembali ke Ringkasan"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={refreshAll}
                className="w-10 h-10 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] flex items-center justify-center hover:bg-slate-50 dark:hover:bg-[#1C3832] transition-colors shrink-0 cursor-pointer"
                aria-label="Segarkan data"
                title="Segarkan Data"
              >
                <RefreshCw className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`} />
              </button>
            )}
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#073630] dark:text-white">
                {pageMeta[activeTab].title}
              </h1>
              <p className="text-xs sm:text-sm text-[#5F736E] dark:text-[#8FA8A1] mt-0.5">
                {pageMeta[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={handlePrintOfficialReport}
                  className="px-4 py-2.5 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] hover:border-[#0D7A65] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Laporan</span>
                </button>
                <button
                  type="button"
                  onClick={
                    activeTab === 'penyaluran' ? handleExportPenyaluranCsv : handleExportMasukCsv
                  }
                  className="px-4 py-2.5 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] hover:border-[#0D7A65] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </>
            )}

            {canInputZis && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('masuk');
                  setShowInputMasukForm(true);
                }}
                className="px-5 py-2.5 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat ZIS Masuk</span>
              </button>
            )}

            {role === 'donatur' && (
              <button
                type="button"
                onClick={() => setActiveTab('kalkulator')}
                className="px-5 py-2.5 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                <span>Hitung Zakat Maal</span>
              </button>
            )}
          </div>
        </div>

        {/* NOTIFIKASI INLINE */}
        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs sm:text-sm ${
              notice.type === 'success'
                ? 'bg-[#E4F6EF] dark:bg-[#1C3832] border-[#BFE8D9] dark:border-[#28544C] text-[#073630] dark:text-[#67D5B5]'
                : 'bg-[#FDECE6] dark:bg-rose-950/40 border-[#F3CBC0] dark:border-rose-800 text-[#B83B23] dark:text-rose-300'
            }`}
          >
            <span className="font-medium">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-1 rounded-full hover:bg-black/5 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ===================================================================
            TAB 1: RINGKASAN (2x2 BENTO GRID + PANEL KHUSUS ROLE + MASTER-DETAIL)
           =================================================================== */}
        {activeTab === 'ringkasan' && stats && (
          <div className="space-y-6">
            {/* 2x2 BENTO ANALYTICS GRID */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Kartu 1 (Kiri Atas): Soft Blush Coral — Penyaluran & Antrean ACC */}
              <div className="lg:col-span-6 rounded-[22px] bg-gradient-to-br from-[#FFF7F4] to-[#FDECE6] dark:from-[#1E201E] dark:to-[#182220] border border-[#F6D7CD] dark:border-[#213B35] p-6 relative overflow-hidden flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#073630] dark:text-white">
                      Penyaluran &amp; Antrean ACC
                    </p>
                    <p className="text-2xl sm:text-[28px] font-extrabold tabular-nums tracking-tight text-[#073630] dark:text-white mt-1.5">
                      {formatRupiah(stats.totals.total_disalurkan)}
                    </p>
                    <p className="text-xs font-semibold text-[#D94E34] dark:text-[#F07D5A] mt-1">
                      ↑ {stats.counts.antrean_acc} pengajuan menunggu ACC ({formatRupiah(stats.totals.total_menunggu_acc)})
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (role === 'donatur') {
                        setRingkasanFocus('penyaluran');
                      } else {
                        setActiveTab('penyaluran');
                      }
                    }}
                    className="w-9 h-9 rounded-full border border-[#F07D5A]/40 bg-white/80 dark:bg-[#142622] text-[#D94E34] flex items-center justify-center shrink-0 hover:bg-white cursor-pointer"
                    title="Lihat Daftar Penyaluran"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-6 flex items-end justify-between gap-4 relative z-10">
                  <div className="space-y-1.5 text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    <p className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-[#073630] dark:text-[#67D5B5]" />
                      <span>
                        <strong className="text-[#073630] dark:text-white">
                          {stats.counts.total_penyaluran}
                        </strong>{' '}
                        program penyaluran mustahik
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-[#073630] dark:text-[#67D5B5]" />
                      <span>
                        <strong className="text-[#073630] dark:text-white">
                          {stats.counts.total_donatur}
                        </strong>{' '}
                        donatur / muzakki aktif
                      </span>
                    </p>
                  </div>

                  {/* Kaligrafi ayat halus di pojok */}
                  <p
                    className="font-arabic text-lg sm:text-xl text-[#073630]/70 dark:text-[#67D5B5]/80 text-right leading-none"
                    dir="rtl"
                  >
                    خُذْ مِنْ أَمْوَالِهِمْ صَدَقَةً
                  </p>
                </div>
              </div>

              {/* Kartu 2 (Kanan Atas): Grafik Batang Vertikal Penghimpunan */}
              <div className="lg:col-span-6">
                <ChartPerPos perPos={stats.per_pos} totalMasuk={stats.totals.total_masuk} />
              </div>

              {/* Kartu 3 (Kiri Bawah): Rasio Penyaluran + Smooth SVG Area Spline */}
              <div className="lg:col-span-6 rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 flex flex-col justify-between shadow-[0_2px_12px_rgba(7,54,48,0.03)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F2420] dark:text-[#ECF5F2]">
                      Efektivitas Penyaluran Dana
                    </p>
                    <div className="flex items-baseline gap-2 mt-1.5">
                      <p className="text-2xl sm:text-[28px] font-extrabold tabular-nums text-[#073630] dark:text-white">
                        {rasioPenyaluran}%
                      </p>
                      <span className="text-sm font-medium text-[#5F736E] dark:text-[#8FA8A1]">
                        tersalurkan
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#0D7A65] dark:text-[#67D5B5] mt-1">
                      {stats.counts.total_transaksi_masuk} kuitansi penerimaan tercatat
                    </p>
                  </div>

                  <span className="w-9 h-9 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#0D7A65] dark:text-[#67D5B5] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                </div>

                {/* Smooth SVG Area Spline ala Average Payment Time */}
                <div className="mt-4 relative">
                  <svg viewBox="0 0 360 88" className="w-full h-24 overflow-visible">
                    <defs>
                      <linearGradient id="zisSplineFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#67D5B5" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#67D5B5" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 12 42 C 58 26, 95 46, 145 36 C 195 26, 238 56, 285 60 C 312 62, 332 52, 348 48 L 348 84 L 12 84 Z"
                      fill="url(#zisSplineFill)"
                    />
                    <path
                      d="M 12 42 C 58 26, 95 46, 145 36 C 195 26, 238 56, 285 60 C 312 62, 332 52, 348 48"
                      fill="none"
                      stroke="#0D7A65"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    {[
                      { cx: 12, cy: 42 },
                      { cx: 118, cy: 40 },
                      { cx: 224, cy: 46 },
                      { cx: 348, cy: 48 },
                    ].map((pt, i) => (
                      <circle
                        key={i}
                        cx={pt.cx}
                        cy={pt.cy}
                        r="4.5"
                        fill="#FFFFFF"
                        stroke="#0D7A65"
                        strokeWidth="2.5"
                      />
                    ))}
                  </svg>
                  <span className="absolute right-1 top-1 px-3 py-1 rounded-full bg-[#073630] text-white text-[11px] font-bold tabular-nums shadow-sm">
                    {rasioPenyaluran}% Amanah
                  </span>
                  <div className="flex justify-between text-[11px] text-[#5F736E] dark:text-[#8FA8A1] px-1">
                    <span>Z. Fitrah</span>
                    <span>Z. Maal</span>
                    <span>Infaq</span>
                    <span>Shadaqah</span>
                  </div>
                </div>
              </div>

              {/* Kartu 4 (Kanan Bawah): Saldo Bersih & Pos Dana Selector Strip (ala Payout Balance) */}
              <div className="lg:col-span-6 rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 flex flex-col justify-between shadow-[0_2px_12px_rgba(7,54,48,0.03)]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F2420] dark:text-[#ECF5F2]">
                      Saldo Bersih Terjaga
                    </p>
                    <p className="text-2xl sm:text-[28px] font-extrabold tabular-nums tracking-tight text-[#073630] dark:text-white mt-1.5">
                      {formatRupiah(stats.totals.saldo_bersih)}
                    </p>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] mt-1">
                      Siap diajukan: <strong className="tabular-nums">{formatRupiah(stats.totals.saldo_tersedia)}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (role === 'donatur') {
                        setActiveTab('donasi_saya');
                      } else {
                        setActiveTab('penyaluran');
                      }
                    }}
                    className="px-4 py-2.5 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {role === 'donatur'
                        ? 'Donasi Saya'
                        : canInputZis
                        ? 'Ajukan Penyaluran'
                        : 'Tinjau & ACC'}
                    </span>
                  </button>
                </div>

                {/* Strip 4 Pos Dana (Klik untuk filter list di bawah) */}
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {stats.per_pos.map((pos) => {
                    const meta = JENIS_DANA_META[pos.jenis_dana];
                    const isPicked = selectedPosCard === pos.jenis_dana;
                    return (
                      <button
                        key={pos.jenis_dana}
                        type="button"
                        onClick={() =>
                          setSelectedPosCard((prev) =>
                            prev === pos.jenis_dana ? '' : pos.jenis_dana
                          )
                        }
                        className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                          isPicked
                            ? 'bg-[#E4F6EF] dark:bg-[#1C3832] border-[#0D7A65] text-[#073630] dark:text-white'
                            : 'bg-[#FAFBF9] dark:bg-[#0E1C19] border-[#E2EAE6] dark:border-[#213B35] hover:border-[#67D5B5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-bold truncate">{meta.shortLabel}</span>
                          {isPicked && (
                            <span className="w-4 h-4 rounded-full bg-[#0D7A65] text-white flex items-center justify-center shrink-0">
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-extrabold tabular-nums mt-1 truncate">
                          {formatRupiah(pos.saldo_bersih)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* PANEL KHUSUS AMIL / ADMIN: AKSI OPERASIONAL CEPAT */}
            {canInputZis && (
              <section className="rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-[#073630] dark:text-white">
                    {isAdmin ? 'Panel Kontrol Admin Yayasan' : 'Aksi Operasional Cepat Amil / Bendahara'}
                  </h2>
                  <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    {isAdmin
                      ? 'Kelola transaksi masuk, otorisasi ACC, database donatur, akun pengguna, dan reset data demo.'
                      : 'Catat penerimaan dana umat, tambah data muzakki baru, atau ajukan penyaluran ke pengasuh.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('masuk');
                      setShowInputMasukForm(true);
                    }}
                    className="px-4 py-2 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Input ZIS Masuk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('penyaluran');
                      setShowInputKeluarForm(true);
                    }}
                    className="px-4 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Ajukan Penyaluran</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('master')}
                    className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] hover:border-[#0D7A65] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isAdmin ? 'Admin & Akun' : 'Data Donatur'}</span>
                  </button>
                </div>
              </section>
            )}

            {/* PANEL KHUSUS PERAN (KEPSEK/ADMIN: ANTREAN ACC | DONATUR: DONASI SAYA) */}
            {canApprovePenyaluran && pendingApprovals.length > 0 && (
              <section className="rounded-[22px] bg-gradient-to-r from-[#FFF7F4] to-[#FDECE6] dark:from-[#1B2220] dark:to-[#172623] border border-[#F6D7CD] dark:border-[#213B35] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#073630] dark:text-white">
                      Antrean Persetujuan Pengasuh ({pendingApprovals.length} pengajuan menunggu ACC)
                    </h2>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      Setujui pengajuan penyaluran dana dari Amil langsung dari sini.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {pendingApprovals.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-white dark:bg-[#142622] border border-[#F3CBC0] dark:border-[#213B35] flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono-code font-bold text-[#D94E34]">
                          #{item.kode_penyaluran} · {JENIS_DANA_META[item.sumber_dana].label}
                        </p>
                        <p className="text-sm font-bold truncate text-[#073630] dark:text-white mt-0.5">
                          {item.nama_penerima}
                        </p>
                        <p className="text-xs font-extrabold tabular-nums text-[#0D7A65] dark:text-[#67D5B5] mt-0.5">
                          {formatRupiah(item.nominal)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleUpdatePenyaluranStatus(item.id, 'disetujui')}
                        className="px-4 py-2 rounded-full bg-[#0D7A65] hover:bg-[#073630] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Setujui (ACC)</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {role === 'donatur' && (
              <section className="rounded-[22px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#073630] dark:text-white">
                      Riwayat Donasi Anda ({ownDonations.length} transaksi)
                    </h2>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      Klik Cetak Kuitansi untuk mengunduh bukti penunaian ZIS Anda.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('donasi_saya')}
                    className="px-3.5 py-1.5 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#073630] dark:text-[#67D5B5] text-xs font-bold cursor-pointer"
                  >
                    Buka Halaman Donasi Saya
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ownDonations.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-4 rounded-2xl bg-[#FAFBF9] dark:bg-[#0E1C19] border border-[#E2EAE6] dark:border-[#213B35] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono-code font-bold text-[#0D7A65] dark:text-[#67D5B5]">
                          #{tx.kode_kuitansi} · {JENIS_DANA_META[tx.jenis_dana].label}
                        </p>
                        <p className="text-sm font-bold text-[#073630] dark:text-white mt-0.5 truncate">
                          {formatRupiah(tx.nominal)}
                        </p>
                        <p className="text-[11px] text-[#5F736E] dark:text-[#8FA8A1]">
                          {formatTanggal(tx.tanggal_transaksi)} · {METODE_BAYAR_LABELS[tx.metode_bayar]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveKuitansi(tx)}
                        className="px-3.5 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Kuitansi</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* FILTER & SEGMENTED BAR ALA BILLBAY */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-bold text-[#073630] dark:text-white inline-flex items-center gap-2">
                    Filter
                    <span className="w-5 h-5 rounded-full bg-[#073630] text-[#67D5B5] text-[11px] flex items-center justify-center">
                      {(selectedPosCard ? 1 : 0) + (searchQuery ? 1 : 0)}
                    </span>
                  </span>

                  <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35]">
                    <button
                      type="button"
                      onClick={() => setRingkasanFocus('masuk')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        ringkasanFocus === 'masuk'
                          ? 'bg-[#073630] text-[#67D5B5]'
                          : 'text-[#5F736E] dark:text-[#8FA8A1]'
                      }`}
                    >
                      {role === 'donatur' ? `Transparansi Masuk (${filteredMasuk.length})` : `Penerimaan (${filteredMasuk.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRingkasanFocus('penyaluran')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        ringkasanFocus === 'penyaluran'
                          ? 'bg-[#073630] text-[#67D5B5]'
                          : 'text-[#5F736E] dark:text-[#8FA8A1]'
                      }`}
                    >
                      {role === 'donatur' ? `Transparansi Salur (${filteredKeluar.length})` : `Penyaluran (${filteredKeluar.length})`}
                    </button>
                  </div>

                  {selectedPosCard && (
                    <button
                      type="button"
                      onClick={() => setSelectedPosCard('')}
                      className="px-3 py-1.5 rounded-full bg-[#E4F6EF] text-[#073630] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{JENIS_DANA_META[selectedPosCard].label}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Search Input Pill */}
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#5F736E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kuitansi, donatur, mustahik..."
                    className="w-full pl-10 pr-4 py-2 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] text-xs focus:outline-none focus:ring-2 focus:ring-[#0D7A65]"
                  />
                </div>
              </div>
            </section>

            {/* SIGNATURE MASTER-DETAIL SPLIT VIEW */}
            {ringkasanFocus === 'masuk' ? renderMasukMasterDetail() : renderPenyaluranMasterDetail()}
          </div>
        )}

        {/* ===================================================================
            TAB KHUSUS DONATUR: DONASI SAYA & TRANSPARANSI PENYALURAN
           =================================================================== */}
        {activeTab === 'donasi_saya' && role === 'donatur' && (
          <div className="space-y-6">
            <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
                <div>
                  <h2 className="text-base font-bold text-[#073630] dark:text-white">
                    Riwayat Penunaian ZIS Milik Anda
                  </h2>
                  <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    Hanya menampilkan transaksi yang tercatat atas akun {currentUser.nama_lengkap}.
                  </p>
                </div>
              </div>

              {ownDonations.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5F736E] dark:text-[#8FA8A1]">
                  Belum ada riwayat donasi atas akun Anda.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                        <th className="py-3 pr-4 font-semibold">Kode Kuitansi</th>
                        <th className="py-3 pr-4 font-semibold">Tanggal</th>
                        <th className="py-3 pr-4 font-semibold">Pos Dana</th>
                        <th className="py-3 pr-4 font-semibold">Metode</th>
                        <th className="py-3 pr-4 font-semibold">Keterangan</th>
                        <th className="py-3 pr-4 font-semibold text-right">Nominal</th>
                        <th className="py-3 font-semibold text-right">Kuitansi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2EAE6]/60 dark:divide-[#213B35]">
                      {ownDonations.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3 pr-4 font-mono-code text-xs font-bold whitespace-nowrap">
                            {tx.kode_kuitansi}
                          </td>
                          <td className="py-3 pr-4 text-xs whitespace-nowrap">
                            {formatTanggal(tx.tanggal_transaksi)}
                          </td>
                          <td className="py-3 pr-4 text-xs font-semibold text-[#0D7A65] dark:text-[#67D5B5] whitespace-nowrap">
                            {JENIS_DANA_META[tx.jenis_dana].label}
                          </td>
                          <td className="py-3 pr-4 text-xs whitespace-nowrap">
                            {METODE_BAYAR_LABELS[tx.metode_bayar]}
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                            {tx.keterangan || '-'}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold tabular-nums whitespace-nowrap">
                            {formatRupiah(tx.nominal)}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setActiveKuitansi(tx)}
                              className="px-3.5 py-1.5 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Cetak Kuitansi</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ===================================================================
            TAB 2: PENERIMAAN ZIS
           =================================================================== */}
        {activeTab === 'masuk' && role !== 'donatur' && (
          <div className="space-y-6">
            {/* Form Input Penerimaan (Amil & Admin) */}
            {canInputZis && (
              <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
                  <div>
                    <h2 className="text-base font-bold text-[#073630] dark:text-white">
                      Input Penerimaan Dana ZIS
                    </h2>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      Nomor kuitansi digital diterbitkan otomatis setelah transaksi disimpan
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickDonatur((s) => !s)}
                      className="px-3.5 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] text-xs font-semibold hover:bg-[#E4F6EF]/60 dark:hover:bg-[#1C3832] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showQuickDonatur ? 'Tutup Form Donatur' : 'Donatur Baru'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowInputMasukForm((s) => !s)}
                      className="px-3.5 py-2 rounded-full bg-[#FAFBF9] dark:bg-[#0E1C19] border border-[#E2EAE6] dark:border-[#213B35] text-xs font-semibold cursor-pointer"
                    >
                      {showInputMasukForm ? 'Sembunyikan Form' : 'Buka Form'}
                    </button>
                  </div>
                </div>

                {showQuickDonatur && (
                  <form
                    onSubmit={handleQuickCreateDonatur}
                    className="mt-4 p-4 rounded-2xl bg-[#FAFBF9] dark:bg-[#0E1C19] border border-[#E2EAE6] dark:border-[#213B35] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                  >
                    <div>
                      <label className="block text-xs font-semibold mb-1">Nama Donatur</label>
                      <input
                        type="text"
                        required
                        value={quickDonaturNama}
                        onChange={(e) => setQuickDonaturNama(e.target.value)}
                        placeholder="Nama lengkap / instansi"
                        className="w-full px-3.5 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Tipe</label>
                      <select
                        value={quickDonaturTipe}
                        onChange={(e) => setQuickDonaturTipe(e.target.value as DonaturTipe)}
                        className="w-full px-3.5 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-sm"
                      >
                        {Object.entries(DONATUR_TIPE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">No. WhatsApp</label>
                      <input
                        type="text"
                        value={quickDonaturWa}
                        onChange={(e) => setQuickDonaturWa(e.target.value)}
                        placeholder="0812xxxx / 62812xxxx"
                        className="w-full px-3.5 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Alamat Singkat</label>
                      <input
                        type="text"
                        value={quickDonaturAlamat}
                        onChange={(e) => setQuickDonaturAlamat(e.target.value)}
                        placeholder="Cileungsi, Bogor"
                        className="w-full px-3.5 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="min-h-[38px] px-4 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-bold cursor-pointer"
                    >
                      Simpan Donatur
                    </button>
                  </form>
                )}

                {showInputMasukForm && (
                  <form
                    onSubmit={handleCreateMasuk}
                    className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
                  >
                    <div className="lg:col-span-2">
                      <label htmlFor="in-donatur" className="block text-xs font-semibold mb-1.5">
                        Donatur / Muzakki
                      </label>
                      <select
                        id="in-donatur"
                        value={inDonaturId}
                        onChange={(e) => setInDonaturId(e.target.value)}
                        required
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      >
                        <option value="">-- Pilih Donatur --</option>
                        {donaturList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nama_donatur} ({DONATUR_TIPE_LABELS[d.tipe]})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="in-jenis" className="block text-xs font-semibold mb-1.5">
                        Pos Dana Syar&apos;i
                      </label>
                      <select
                        id="in-jenis"
                        value={inJenisDana}
                        onChange={(e) => setInJenisDana(e.target.value as JenisDana)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      >
                        {Object.entries(JENIS_DANA_META).map(([k, meta]) => (
                          <option key={k} value={k}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="in-nominal" className="block text-xs font-semibold mb-1.5">
                        Nominal (Rp)
                      </label>
                      <input
                        id="in-nominal"
                        type="number"
                        min="1000"
                        step="1000"
                        required
                        value={inNominal}
                        onChange={(e) => setInNominal(e.target.value)}
                        placeholder="Contoh: 500000"
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums"
                      />
                    </div>

                    <div>
                      <label htmlFor="in-metode" className="block text-xs font-semibold mb-1.5">
                        Metode Bayar
                      </label>
                      <select
                        id="in-metode"
                        value={inMetodeBayar}
                        onChange={(e) => setInMetodeBayar(e.target.value as MetodeBayar)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      >
                        {Object.entries(METODE_BAYAR_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="in-tanggal" className="block text-xs font-semibold mb-1.5">
                        Tanggal Transaksi
                      </label>
                      <input
                        id="in-tanggal"
                        type="date"
                        required
                        value={inTanggal}
                        onChange={(e) => setInTanggal(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-4">
                      <label htmlFor="in-ket" className="block text-xs font-semibold mb-1.5">
                        Catatan / Niat / Peruntukan
                      </label>
                      <input
                        id="in-ket"
                        type="text"
                        value={inKeterangan}
                        onChange={(e) => setInKeterangan(e.target.value)}
                        placeholder="Contoh: Zakat Fitrah 4 jiwa atau Infaq pembangunan ruang kelas"
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <button
                        type="submit"
                        disabled={isSavingMasuk}
                        className="w-full min-h-[42px] px-5 py-2.5 rounded-full bg-[#F07D5A] hover:bg-[#E06844] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isSavingMasuk ? 'Menyimpan...' : 'Simpan & Terbitkan Kuitansi'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* Filter & View Switcher Bar */}
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 flex-1">
                <select
                  value={filterJenisMasuk}
                  onChange={(e) => setFilterJenisMasuk(e.target.value)}
                  className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs font-medium"
                >
                  <option value="">Semua Pos Dana</option>
                  {Object.entries(JENIS_DANA_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={filterStartDate}
                  onChange={(e) => setFilterStartDate(e.target.value)}
                  className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs"
                />
                <input
                  type="date"
                  value={filterEndDate}
                  onChange={(e) => setFilterEndDate(e.target.value)}
                  className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs"
                />
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#5F736E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kuitansi / donatur..."
                    className="w-full pl-9 pr-3 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs"
                  />
                </div>
              </div>

              <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`p-2 rounded-full transition-colors cursor-pointer ${
                    viewMode === 'split'
                      ? 'bg-[#073630] text-[#67D5B5]'
                      : 'text-[#5F736E] dark:text-[#8FA8A1]'
                  }`}
                  title="Tampilan Master-Detail"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-2 rounded-full transition-colors cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[#073630] text-[#67D5B5]'
                      : 'text-[#5F736E] dark:text-[#8FA8A1]'
                  }`}
                  title="Tampilan Tabel Lengkap"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tampilan Split atau Tabel Penuh */}
            {viewMode === 'split' && !editingTx ? (
              renderMasukMasterDetail()
            ) : (
              <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      <th className="py-3 pr-4 font-semibold">Kode Kuitansi</th>
                      <th className="py-3 pr-4 font-semibold">Tanggal</th>
                      <th className="py-3 pr-4 font-semibold">Donatur</th>
                      <th className="py-3 pr-4 font-semibold">Pos Dana</th>
                      <th className="py-3 pr-4 font-semibold">Metode</th>
                      <th className="py-3 pr-4 font-semibold text-right">Nominal</th>
                      <th className="py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAE6]/60 dark:divide-[#213B35]">
                    {filteredMasuk.map((tx) => {
                      const meta = JENIS_DANA_META[tx.jenis_dana];
                      const canReceipt = isStaff || tx.is_own;
                      const isEditingRow = editingTx?.id === tx.id;

                      return (
                        <tr key={tx.id}>
                          <td className="py-3 pr-4 font-mono-code text-xs font-bold whitespace-nowrap">
                            {tx.kode_kuitansi}
                          </td>
                          <td className="py-3 pr-4 text-xs whitespace-nowrap">
                            {isEditingRow ? (
                              <input
                                type="date"
                                value={editingTx.tanggal_transaksi}
                                onChange={(e) =>
                                  setEditingTx({ ...editingTx, tanggal_transaksi: e.target.value })
                                }
                                className="px-2 py-1 rounded border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#0E1C19] text-xs"
                              />
                            ) : (
                              formatTanggal(tx.tanggal_transaksi)
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-semibold">{tx.nama_donatur}</p>
                            {tx.keterangan && (
                              <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] line-clamp-1">
                                {tx.keterangan}
                              </p>
                            )}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            {isEditingRow ? (
                              <select
                                value={editingTx.jenis_dana}
                                onChange={(e) =>
                                  setEditingTx({
                                    ...editingTx,
                                    jenis_dana: e.target.value as JenisDana,
                                  })
                                }
                                className="px-2 py-1 rounded border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#0E1C19] text-xs"
                              >
                                {Object.entries(JENIS_DANA_META).map(([k, m]) => (
                                  <option key={k} value={k}>
                                    {m.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs font-semibold text-[#0D7A65] dark:text-[#67D5B5]">
                                {meta.label}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-xs whitespace-nowrap">
                            {isEditingRow ? (
                              <select
                                value={editingTx.metode_bayar}
                                onChange={(e) =>
                                  setEditingTx({
                                    ...editingTx,
                                    metode_bayar: e.target.value as MetodeBayar,
                                  })
                                }
                                className="px-2 py-1 rounded border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#0E1C19] text-xs"
                              >
                                {Object.entries(METODE_BAYAR_LABELS).map(([k, lbl]) => (
                                  <option key={k} value={k}>
                                    {lbl}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              METODE_BAYAR_LABELS[tx.metode_bayar]
                            )}
                          </td>
                          <td className="py-3 pr-4 text-right font-bold tabular-nums whitespace-nowrap">
                            {isEditingRow ? (
                              <input
                                type="number"
                                min="1000"
                                value={editingTx.nominal}
                                onChange={(e) =>
                                  setEditingTx({ ...editingTx, nominal: Number(e.target.value) })
                                }
                                className="w-28 px-2 py-1 rounded border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#0E1C19] text-xs text-right"
                              />
                            ) : (
                              formatRupiah(tx.nominal)
                            )}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isEditingRow ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={handleUpdateMasuk}
                                    className="px-3 py-1 rounded-full bg-[#0D7A65] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Simpan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTx(null)}
                                    className="px-3 py-1 rounded-full border border-[#E2EAE6] text-xs cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <>
                                  {canReceipt && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveKuitansi(tx)}
                                      className="px-3 py-1.5 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      <span>Kuitansi</span>
                                    </button>
                                  )}
                                  {canInputZis && (
                                    <a
                                      href={buildWaKuitansiUrl(tx)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] text-[#0D7A65] dark:text-[#67D5B5]"
                                      title="Kirim WA"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                  {isAdmin && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setEditingTx(tx)}
                                        className="p-1.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] cursor-pointer"
                                        aria-label="Edit"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      {confirmDeleteTxId === tx.id ? (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMasuk(tx.id)}
                                          className="px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                                        >
                                          Hapus?
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteTxId(tx.id)}
                                          className="p-1.5 rounded-full border border-rose-200 text-[#DC2626] cursor-pointer"
                                          aria-label="Hapus"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 3: PENYALURAN ZIS
           =================================================================== */}
        {activeTab === 'penyaluran' && role !== 'donatur' && (
          <div className="space-y-6">
            {canInputZis && (
              <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
                  <div>
                    <h2 className="text-base font-bold text-[#073630] dark:text-white">
                      Pengajuan Penyaluran Dana ZIS
                    </h2>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      Saldo pos dana divalidasi otomatis sebelum pengajuan berstatus Menunggu ACC dikirim.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {selectedPosStat && (
                      <span className="text-xs font-semibold tabular-nums px-3 py-1.5 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#073630] dark:text-[#67D5B5]">
                        Saldo {JENIS_DANA_META[outSumber].shortLabel}:{' '}
                        {formatRupiah(selectedPosStat.saldo_tersedia)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowInputKeluarForm((s) => !s)}
                      className="px-3.5 py-1.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] text-xs font-semibold cursor-pointer"
                    >
                      {showInputKeluarForm ? 'Sembunyikan' : 'Buka Form'}
                    </button>
                  </div>
                </div>

                {showInputKeluarForm && (
                  <form
                    onSubmit={handleCreatePenyaluran}
                    className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
                  >
                    <div className="lg:col-span-2">
                      <label htmlFor="out-penerima" className="block text-xs font-semibold mb-1.5">
                        Nama Mustahik / Program Penyaluran
                      </label>
                      <input
                        id="out-penerima"
                        type="text"
                        required
                        value={outPenerima}
                        onChange={(e) => setOutPenerima(e.target.value)}
                        placeholder="Contoh: Santunan Dhuafa Cileungsi"
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      />
                    </div>

                    <div>
                      <label htmlFor="out-asnaf" className="block text-xs font-semibold mb-1.5">
                        Kategori Asnaf
                      </label>
                      <select
                        id="out-asnaf"
                        value={outAsnaf}
                        onChange={(e) => setOutAsnaf(e.target.value as AsnafKategori)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      >
                        {Object.entries(ASNAF_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="out-sumber" className="block text-xs font-semibold mb-1.5">
                        Sumber Pos Dana
                      </label>
                      <select
                        id="out-sumber"
                        value={outSumber}
                        onChange={(e) => setOutSumber(e.target.value as JenisDana)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      >
                        {Object.entries(JENIS_DANA_META).map(([k, meta]) => (
                          <option key={k} value={k}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="out-nominal" className="block text-xs font-semibold mb-1.5">
                        Nominal (Rp)
                      </label>
                      <input
                        id="out-nominal"
                        type="number"
                        min="1000"
                        step="1000"
                        required
                        value={outNominal}
                        onChange={(e) => setOutNominal(e.target.value)}
                        placeholder="Contoh: 1000000"
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm tabular-nums"
                      />
                    </div>

                    <div>
                      <label htmlFor="out-tanggal" className="block text-xs font-semibold mb-1.5">
                        Tanggal Rencana
                      </label>
                      <input
                        id="out-tanggal"
                        type="date"
                        required
                        value={outTanggal}
                        onChange={(e) => setOutTanggal(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-4">
                      <label htmlFor="out-ket" className="block text-xs font-semibold mb-1.5">
                        Rincian / Keterangan Penyaluran
                      </label>
                      <input
                        id="out-ket"
                        type="text"
                        value={outKeterangan}
                        onChange={(e) => setOutKeterangan(e.target.value)}
                        placeholder="Contoh: Pembelian paket sembako atau kafalah pengajar"
                        className="w-full px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <button
                        type="submit"
                        disabled={isSavingKeluar}
                        className="w-full min-h-[42px] px-5 py-2.5 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>{isSavingKeluar ? 'Mengirim...' : 'Ajukan Penyaluran (ACC)'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}

            {/* Filter Penyaluran */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                <select
                  value={filterSumberKeluar}
                  onChange={(e) => setFilterSumberKeluar(e.target.value)}
                  className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs font-medium"
                >
                  <option value="">Semua Sumber Pos</option>
                  {Object.entries(JENIS_DANA_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatusKeluar}
                  onChange={(e) => setFilterStatusKeluar(e.target.value)}
                  className="px-4 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs font-medium"
                >
                  <option value="">Semua Status</option>
                  {Object.entries(STATUS_PENYALURAN_META).map(([k, meta]) => (
                    <option key={k} value={k}>
                      {meta.label}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#5F736E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari mustahik / kode..."
                    className="w-full pl-9 pr-3 py-2 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-white dark:bg-[#142622] text-xs"
                  />
                </div>
              </div>

              <div className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] shrink-0">
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`p-2 rounded-full cursor-pointer ${
                    viewMode === 'split'
                      ? 'bg-[#073630] text-[#67D5B5]'
                      : 'text-[#5F736E] dark:text-[#8FA8A1]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-2 rounded-full cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-[#073630] text-[#67D5B5]'
                      : 'text-[#5F736E] dark:text-[#8FA8A1]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {viewMode === 'split' ? (
              renderPenyaluranMasterDetail()
            ) : (
              <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      <th className="py-3 pr-4 font-semibold">Kode</th>
                      <th className="py-3 pr-4 font-semibold">Tanggal</th>
                      <th className="py-3 pr-4 font-semibold">Penerima / Program</th>
                      <th className="py-3 pr-4 font-semibold">Asnaf &amp; Sumber</th>
                      <th className="py-3 pr-4 font-semibold">Status</th>
                      <th className="py-3 pr-4 font-semibold text-right">Nominal</th>
                      {(canApprovePenyaluran || isAdmin) && (
                        <th className="py-3 font-semibold text-right">Otorisasi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAE6]/60 dark:divide-[#213B35]">
                    {filteredKeluar.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-mono-code text-xs font-bold whitespace-nowrap">
                          {p.kode_penyaluran}
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          {formatTanggal(p.tanggal_penyaluran)}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-semibold">{p.nama_penerima}</p>
                          {p.keterangan && (
                            <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1] line-clamp-1">
                              {p.keterangan}
                            </p>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          <p className="font-medium">{ASNAF_LABELS[p.asnaf_kategori]}</p>
                          <p className="text-[#0D7A65] dark:text-[#67D5B5]">
                            {JENIS_DANA_META[p.sumber_dana].label}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs font-bold whitespace-nowrap">
                          {STATUS_PENYALURAN_META[p.status].label}
                        </td>
                        <td className="py-3 pr-4 text-right font-bold tabular-nums text-[#DC2626] whitespace-nowrap">
                          {formatRupiah(p.nominal)}
                        </td>
                        {(canApprovePenyaluran || isAdmin) && (
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {canApprovePenyaluran && p.status === 'menunggu_acc' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdatePenyaluranStatus(p.id, 'disetujui')}
                                  className="px-3 py-1.5 rounded-full bg-[#0D7A65] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Setujui (ACC)
                                </button>
                              )}
                              {canApprovePenyaluran && p.status === 'disetujui' && (
                                <button
                                  type="button"
                                  onClick={() => handleUpdatePenyaluranStatus(p.id, 'disalurkan')}
                                  className="px-3 py-1.5 rounded-full bg-[#F07D5A] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Disalurkan
                                </button>
                              )}
                              {isAdmin &&
                                (confirmDeleteKeluarId === p.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePenyaluran(p.id)}
                                    className="px-2.5 py-1 rounded-full bg-[#DC2626] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Hapus?
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKeluarId(p.id)}
                                    className="p-1.5 rounded-full border border-rose-200 text-[#DC2626] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 4: KALKULATOR ZAKAT MAAL
           =================================================================== */}
        {activeTab === 'kalkulator' && (
          <ZakatCalculator
            canRecordZakat={canInputZis}
            onPrefillZakatMaal={(nominal, catatan) => {
              setInJenisDana('zakat_maal');
              setInNominal(String(nominal));
              setInKeterangan(catatan);
              setActiveTab('masuk');
              setShowInputMasukForm(true);
              setNotice({
                type: 'success',
                text: 'Estimasi Zakat Maal telah diisikan ke form Penerimaan ZIS.',
              });
            }}
          />
        )}

        {/* ===================================================================
            TAB 5: DONATUR & AKUN
           =================================================================== */}
        {activeTab === 'master' && canInputZis && (
          <div className="space-y-6">
            <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
                <span className="w-10 h-10 rounded-full bg-[#E4F6EF] dark:bg-[#1C3832] text-[#0D7A65] dark:text-[#67D5B5] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#073630] dark:text-white">
                    Data Donatur / Muzakki
                  </h2>
                  <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                    Kelola database donatur perorangan, instansi, maupun Hamba Allah
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSaveMasterDonatur}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  value={editingDonatur ? editingDonatur.nama_donatur : newDonaturNama}
                  onChange={(e) =>
                    editingDonatur
                      ? setEditingDonatur({ ...editingDonatur, nama_donatur: e.target.value })
                      : setNewDonaturNama(e.target.value)
                  }
                  placeholder="Nama lengkap / lembaga"
                  className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                />
                <select
                  value={editingDonatur ? editingDonatur.tipe : newDonaturTipe}
                  onChange={(e) =>
                    editingDonatur
                      ? setEditingDonatur({
                          ...editingDonatur,
                          tipe: e.target.value as DonaturTipe,
                        })
                      : setNewDonaturTipe(e.target.value as DonaturTipe)
                  }
                  className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                >
                  {Object.entries(DONATUR_TIPE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={editingDonatur ? editingDonatur.no_wa || '' : newDonaturWa}
                  onChange={(e) =>
                    editingDonatur
                      ? setEditingDonatur({ ...editingDonatur, no_wa: e.target.value })
                      : setNewDonaturWa(e.target.value)
                  }
                  placeholder="No. WA (62812xxxx)"
                  className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                />
                <input
                  type="text"
                  value={editingDonatur ? editingDonatur.alamat || '' : newDonaturAlamat}
                  onChange={(e) =>
                    editingDonatur
                      ? setEditingDonatur({ ...editingDonatur, alamat: e.target.value })
                      : setNewDonaturAlamat(e.target.value)
                  }
                  placeholder="Alamat domisili"
                  className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 min-h-[40px] px-4 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-bold cursor-pointer"
                  >
                    {editingDonatur ? 'Simpan Edit' : 'Tambah Donatur'}
                  </button>
                  {editingDonatur && (
                    <button
                      type="button"
                      onClick={() => setEditingDonatur(null)}
                      className="px-3 py-2 rounded-full border border-[#E2EAE6] text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      <th className="py-2.5 pr-4 font-semibold">Nama Donatur</th>
                      <th className="py-2.5 pr-4 font-semibold">Tipe</th>
                      <th className="py-2.5 pr-4 font-semibold">No. WhatsApp</th>
                      <th className="py-2.5 pr-4 font-semibold">Alamat</th>
                      {isAdmin && <th className="py-2.5 text-right font-semibold">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAE6]/60 dark:divide-[#213B35]">
                    {donaturList.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2.5 pr-4 font-semibold">{d.nama_donatur}</td>
                        <td className="py-2.5 pr-4 text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                          {DONATUR_TIPE_LABELS[d.tipe]}
                        </td>
                        <td className="py-2.5 pr-4 font-mono-code text-xs">{d.no_wa || '-'}</td>
                        <td className="py-2.5 pr-4 text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                          {d.alamat || '-'}
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingDonatur(d)}
                                className="p-1.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDonatur(d.id)}
                                className="p-1.5 rounded-full border border-rose-200 text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {isAdmin && (
              <section className="rounded-[24px] bg-white dark:bg-[#142622] border border-[#E2EAE6] dark:border-[#213B35] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2EAE6] dark:border-[#213B35]">
                  <div>
                    <h2 className="text-base font-bold text-[#073630] dark:text-white">
                      Manajemen Pengguna &amp; Reset Data Demo
                    </h2>
                    <p className="text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                      Tambah akun pengelola atau kembalikan data demo ke kondisi awal
                    </p>
                  </div>

                  {confirmResetDemo ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetDemo}
                        className="px-4 py-2 rounded-full bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
                      >
                        Konfirmasi Reset Data
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetDemo(false)}
                        className="px-3 py-2 rounded-full border border-[#E2EAE6] text-xs cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetDemo(true)}
                      className="px-4 py-2 rounded-full border border-rose-300 text-[#DC2626] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reset Data Dummy</span>
                    </button>
                  )}
                </div>

                <form
                  onSubmit={handleCreateUser}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                >
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Username baru"
                    className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password (min. 6)"
                    className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="Nama lengkap"
                    className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                  />
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as Role)}
                    className="px-4 py-2.5 rounded-full border border-[#E2EAE6] dark:border-[#213B35] bg-[#FAFBF9] dark:bg-[#0E1C19] text-sm"
                  >
                    {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 py-2 rounded-full bg-[#073630] hover:bg-[#0D7A65] text-white text-xs font-bold cursor-pointer"
                  >
                    Tambah Pengguna
                  </button>
                </form>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2EAE6] dark:border-[#213B35] text-xs text-[#5F736E] dark:text-[#8FA8A1]">
                        <th className="py-2.5 pr-4 font-semibold">Username</th>
                        <th className="py-2.5 pr-4 font-semibold">Nama Lengkap</th>
                        <th className="py-2.5 pr-4 font-semibold">Role</th>
                        <th className="py-2.5 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2EAE6]/60 dark:divide-[#213B35]">
                      {usersList.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-4 font-mono-code text-xs font-bold">
                            {u.username}
                          </td>
                          <td className="py-2.5 pr-4">{u.nama_lengkap}</td>
                          <td className="py-2.5 pr-4 text-xs font-medium">
                            {ROLE_LABELS[u.role]}
                          </td>
                          <td className="py-2.5 text-right">
                            {u.id !== currentUser.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u.id)}
                                className="p-1.5 rounded-full border border-rose-200 text-[#DC2626] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}

        {/* FOOTER MINIMAL */}
        <footer className="pt-4 border-t border-[#E2EAE6] dark:border-[#213B35] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F736E] dark:text-[#8FA8A1]">
          <span>TPQ / Pesantren Ulul Albab · Yayasan Adrikma Ulul Albab, Cileungsi - Bogor</span>
          <span className="inline-flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-[#0D7A65] dark:text-[#67D5B5]" />
            <span>Dana Zakat, Infaq &amp; Shadaqah Terkelola Terpisah</span>
          </span>
        </footer>
      </div>

      {/* Modal Kuitansi Digital */}
      <KuitansiModal transaksi={activeKuitansi} onClose={() => setActiveKuitansi(null)} />

      {/* View Print Laporan Resmi */}
      {!activeKuitansi && (
        <PrintReportView
          stats={stats}
          transaksi={transaksiList}
          penyaluran={penyaluranList}
          printedBy={currentUser.nama_lengkap}
        />
      )}
    </div>
  );
}

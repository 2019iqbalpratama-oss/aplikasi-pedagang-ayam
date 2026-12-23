import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LogOut,
  TrendingUp,
  Scale,
  Users,
  Tags,
  UserPlus,
  CheckCircle2,
  Power,
  Banknote,
  QrCode,
  NotebookPen,
  Clock,
  ReceiptText,
  Minus,
  Plus,
  AlertCircle,
  Leaf,
  Pencil,
  Save,
  X,
  CalendarRange,
  Download,
  Ban,
  RefreshCw,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import {
  buildMonthlyReportFromLocal,
  exportMonthlyReportCsv,
  formatDateShort,
  formatItemQuantityLabel,
  formatJam,
  formatKg,
  formatMonthLabel,
  formatRupiah,
  formatTanggalHariIni,
  generateNextUserId,
  getCurrentMonthValue,
  isQrisPayment,
  isVoidTransaction,
  parseRupiahInput,
  sumKgList,
} from '../data/mockData';

const QUICK_VOID_REASONS = [
  'Salah input berat / nominal',
  'Transaksi tercatat ganda',
  'Pembeli membatalkan pesanan',
];

export default function AdminDashboard({
  activeUser,
  users,
  items,
  todayTransactions,
  allTransactions,
  onUpdatePrices,
  onAddMerchant,
  onUpdateUser,
  onToggleUserStatus,
  onVoidTransaction,
  onFetchMonthlyReport,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('ringkasan'); // 'ringkasan' | 'bulanan' | 'harga' | 'users'
  const [categoryFilter, setCategoryFilter] = useState('ALL'); // 'ALL' | 'ayam' | 'sayuran'
  const [selectedMerchantFilter, setSelectedMerchantFilter] = useState('ALL');

  // State Rekap Bulanan
  const [reportMonth, setReportMonth] = useState(() => getCurrentMonthValue());
  const [reportCategory, setReportCategory] = useState('semua'); // 'semua' | 'ayam' | 'sayuran'
  const [reportUserId, setReportUserId] = useState('ALL');
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [reportSource, setReportSource] = useState('api');

  // State Modal Void Transaksi
  const [voidTargetTx, setVoidTargetTx] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidError, setVoidError] = useState('');
  const [isVoiding, setIsVoiding] = useState(false);

  // State form harga harian global
  const [draftPrices, setDraftPrices] = useState({});
  const [priceSavedNotice, setPriceSavedNotice] = useState(false);

  // State form tambah user baru
  const [newRole, setNewRole] = useState('pedagang');
  const [newNama, setNewNama] = useState('');
  const [newPin, setNewPin] = useState('1234');
  const [newCustomKg, setNewCustomKg] = useState('');
  const [newCustomPcs, setNewCustomPcs] = useState('');
  const [userFormError, setUserFormError] = useState('');
  const [userCreatedNotice, setUserCreatedNotice] = useState(null);

  // State edit user (harga khusus & PIN)
  const [editingUserId, setEditingUserId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    nama: '',
    pin: '',
    custom_price_per_kg: '',
    custom_price_per_pcs: '',
  });
  const [editError, setEditError] = useState('');
  const [editSavedId, setEditSavedId] = useState(null);

  useEffect(() => {
    const initial = {};
    items.forEach((item) => {
      initial[item.id_item] = String(item.harga_per_kg);
    });
    setDraftPrices(initial);
  }, [items]);

  // Muat Rekap Bulanan dari Backend API (fallback ke lokal bila backend offline)
  const loadMonthlyReport = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const data = await onFetchMonthlyReport({
        month: reportMonth,
        category: reportCategory,
        userId: reportUserId,
      });
      setMonthlyReport(data);
      setReportSource('api');
    } catch {
      const localReport = buildMonthlyReportFromLocal(allTransactions || todayTransactions, {
        month: reportMonth,
        category: reportCategory,
        userId: reportUserId,
      });
      setMonthlyReport(localReport);
      setReportSource('local');
    } finally {
      setIsLoadingReport(false);
    }
  }, [
    onFetchMonthlyReport,
    reportMonth,
    reportCategory,
    reportUserId,
    allTransactions,
    todayTransactions,
  ]);

  useEffect(() => {
    if (activeTab === 'bulanan') {
      loadMonthlyReport();
    }
  }, [activeTab, loadMonthlyReport]);

  const managedUsers = useMemo(
    () => users.filter((u) => u.role !== 'admin'),
    [users]
  );

  const chickenMerchants = useMemo(
    () => users.filter((u) => u.role === 'pedagang'),
    [users]
  );

  const nextUserId = useMemo(
    () => generateNextUserId(users, newRole),
    [users, newRole]
  );

  const globalAyamPrice = useMemo(
    () => items.find((i) => i.id_item === 'ITM-AYAM')?.harga_per_kg || 34000,
    [items]
  );

  const globalPcsPrice = useMemo(
    () => items.find((i) => (i.satuan || 'kg') === 'pcs')?.harga_per_kg || 2500,
    [items]
  );

  // Agregasi Ringkasan Real-Time Hari Ini — KECUALIKAN SEMUA TRANSAKSI VOID
  const stats = useMemo(() => {
    let totalOmzet = 0;
    let totalActiveCount = 0;
    let voidCount = 0;

    let ayamOmzet = 0;
    let ayamCount = 0;
    let ayamPcs = 0;
    const ayamWeights = [];

    let sayuranOmzet = 0;
    let sayuranCount = 0;

    let tunai = 0;
    let qris = 0;
    let bon = 0;
    let sisaBon = 0;

    todayTransactions.forEach((tx) => {
      if (isVoidTransaction(tx)) {
        voidCount += 1;
        return;
      }

      const amount = Number(tx.total_bayar || 0);
      totalOmzet += amount;
      totalActiveCount += 1;

      const isSayuran = tx.item_type === 'sayuran' || tx.user_role === 'sayuran';
      if (isSayuran) {
        sayuranOmzet += amount;
        sayuranCount += 1;
      } else {
        ayamOmzet += amount;
        ayamCount += 1;
        ayamWeights.push(tx.total_berat_kg || 0);
        ayamPcs += Number(tx.total_pcs || 0);
      }

      if (tx.metode_bayar === 'TUNAI') tunai += amount;
      else if (isQrisPayment(tx.metode_bayar)) qris += amount;
      else if (tx.metode_bayar === 'BON/HUTANG') {
        bon += amount;
        if (!tx.status_lunas) sisaBon += amount;
      }
    });

    return {
      totalOmzet,
      totalTransaksi: totalActiveCount,
      voidCount,
      ayamOmzet,
      ayamCount,
      ayamKg: sumKgList(ayamWeights),
      ayamPcs,
      sayuranOmzet,
      sayuranCount,
      tunai,
      qris,
      bon,
      sisaBon,
    };
  }, [todayTransactions]);

  // Monitoring per ID User (kecualikan VOID)
  const userRows = useMemo(() => {
    return managedUsers.map((u) => {
      const uTxs = todayTransactions.filter(
        (tx) => tx.id_user === u.id_user && !isVoidTransaction(tx)
      );
      const totalKg =
        u.role === 'sayuran' ? 0 : sumKgList(uTxs.map((tx) => tx.total_berat_kg || 0));
      const totalPcs =
        u.role === 'sayuran'
          ? 0
          : uTxs.reduce((acc, tx) => acc + Number(tx.total_pcs || 0), 0);
      const totalRupiah = uTxs.reduce((acc, tx) => acc + Number(tx.total_bayar || 0), 0);
      return {
        ...u,
        jumlahTransaksi: uTxs.length,
        totalKg,
        totalPcs,
        totalRupiah,
      };
    });
  }, [managedUsers, todayTransactions]);

  // Filter feed transaksi hari ini (tetap tampilkan VOID dengan coretan + badge VOID)
  const filteredFeed = useMemo(() => {
    return todayTransactions.filter((tx) => {
      const isSayuran = tx.item_type === 'sayuran' || tx.user_role === 'sayuran';
      if (categoryFilter === 'ayam' && isSayuran) return false;
      if (categoryFilter === 'sayuran' && !isSayuran) return false;
      if (selectedMerchantFilter !== 'ALL' && tx.id_user !== selectedMerchantFilter) {
        return false;
      }
      return true;
    });
  }, [todayTransactions, categoryFilter, selectedMerchantFilter]);

  const handleOpenVoidModal = (tx) => {
    setVoidTargetTx(tx);
    setVoidReason('');
    setVoidError('');
  };

  const handleConfirmVoid = async (e) => {
    e.preventDefault();
    if (!voidTargetTx || isVoiding) return;
    const trimmed = voidReason.trim();
    if (trimmed.length < 3) {
      setVoidError('Masukkan alasan pembatalan minimal 3 karakter.');
      return;
    }

    setIsVoiding(true);
    setVoidError('');
    try {
      await onVoidTransaction(voidTargetTx.id_transaksi, trimmed);
      setVoidTargetTx(null);
      setVoidReason('');
      if (activeTab === 'bulanan') {
        loadMonthlyReport();
      }
    } catch (err) {
      setVoidError(err?.message || 'Gagal membatalkan transaksi. Periksa koneksi Anda.');
    } finally {
      setIsVoiding(false);
    }
  };

  const handleDraftPriceChange = (idItem, value) => {
    const digits = value.replace(/\D/g, '').slice(0, 7);
    setDraftPrices((prev) => ({ ...prev, [idItem]: digits }));
    if (priceSavedNotice) setPriceSavedNotice(false);
  };

  const handleStepPrice = (idItem, delta) => {
    const current = parseInt(draftPrices[idItem] || '0', 10) || 0;
    const next = Math.max(0, current + delta);
    setDraftPrices((prev) => ({ ...prev, [idItem]: String(next) }));
    if (priceSavedNotice) setPriceSavedNotice(false);
  };

  const handleSavePrices = async (e) => {
    e.preventDefault();
    const updatedMap = {};
    items.forEach((item) => {
      const parsed = parseInt(draftPrices[item.id_item], 10);
      updatedMap[item.id_item] =
        Number.isFinite(parsed) && parsed >= 0 ? parsed : item.harga_per_kg;
    });
    try {
      await onUpdatePrices(updatedMap);
      setPriceSavedNotice(true);
      setTimeout(() => setPriceSavedNotice(false), 3500);
    } catch {
      setPriceSavedNotice(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const trimmedName = newNama.trim();
    const cleanPin = newPin.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setUserFormError('Masukkan nama lapak / user minimal 2 karakter.');
      return;
    }

    if (cleanPin.length < 4 || cleanPin.length > 6) {
      setUserFormError('PIN awal harus berupa 4 sampai 6 angka.');
      return;
    }

    const customKg = newCustomKg.trim() ? parseRupiahInput(newCustomKg) : null;
    const customPcs = newCustomPcs.trim() ? parseRupiahInput(newCustomPcs) : null;

    try {
      const created = await onAddMerchant({
        nama: trimmedName,
        pin: cleanPin,
        role: newRole,
        custom_price_per_kg: newRole === 'pedagang' ? customKg : null,
        custom_price_per_pcs: newRole === 'pedagang' ? customPcs : null,
      });
      setNewNama('');
      setNewPin(newRole === 'sayuran' ? '123456' : '1234');
      setNewCustomKg('');
      setNewCustomPcs('');
      setUserFormError('');
      setUserCreatedNotice(created);
      setTimeout(() => setUserCreatedNotice(null), 5000);
    } catch (err) {
      setUserFormError(err?.message || 'Gagal membuat akun baru.');
    }
  };

  const startEditUser = (u) => {
    setEditingUserId(u.id_user);
    setEditDraft({
      nama: u.nama || '',
      pin: u.pin || '',
      custom_price_per_kg:
        u.custom_price_per_kg !== null && u.custom_price_per_kg !== undefined
          ? String(u.custom_price_per_kg)
          : '',
      custom_price_per_pcs:
        u.custom_price_per_pcs !== null && u.custom_price_per_pcs !== undefined
          ? String(u.custom_price_per_pcs)
          : '',
    });
    setEditError('');
  };

  const handleSaveEditUser = async (u) => {
    const trimmedName = editDraft.nama.trim();
    const cleanPin = editDraft.pin.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setEditError('Nama minimal 2 karakter.');
      return;
    }
    if (cleanPin && (cleanPin.length < 4 || cleanPin.length > 6)) {
      setEditError('PIN harus 4–6 angka.');
      return;
    }

    const payload = {
      nama: trimmedName,
      ...(cleanPin ? { pin: cleanPin } : {}),
      custom_price_per_kg:
        u.role === 'pedagang' && editDraft.custom_price_per_kg.trim() !== ''
          ? parseRupiahInput(editDraft.custom_price_per_kg)
          : null,
      custom_price_per_pcs:
        u.role === 'pedagang' && editDraft.custom_price_per_pcs.trim() !== ''
          ? parseRupiahInput(editDraft.custom_price_per_pcs)
          : null,
    };

    try {
      await onUpdateUser(u.id_user, payload);
      setEditingUserId(null);
      setEditError('');
      setEditSavedId(u.id_user);
      setTimeout(() => setEditSavedId(null), 3000);
    } catch (err) {
      setEditError(err?.message || 'Gagal menyimpan perubahan user.');
    }
  };

  const pct = (part) => {
    if (stats.totalOmzet <= 0) return 0;
    return Math.round((part / stats.totalOmzet) * 100);
  };

  const activeMonthlySummary = monthlyReport?.summary || {
    total_omzet: 0,
    omzet_ayam: 0,
    omzet_sayuran: 0,
    total_transaksi: 0,
    transaksi_ayam: 0,
    transaksi_sayuran: 0,
    total_berat_kg: 0,
    total_pcs: 0,
    total_lunas: 0,
    sisa_bon: 0,
    total_tunai: 0,
    total_qris: 0,
    void_count: 0,
  };

  return (
    <div className="min-h-dvh bg-[#0B0B0D] flex flex-col">
      {/* Sticky Dark Glass Admin Header */}
      <header className="sticky top-0 z-30 glass-bar border-b">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" rounded="rounded-xl" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold tracking-wide text-[#E50914] truncate">
                  Keuangan H.Komeng
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 font-mono text-[10px] font-bold">
                  {activeUser.id_user}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#F5F5F5] truncate leading-tight">
                Dashboard Super Admin &bull;{' '}
                <span className="text-xs font-medium text-[#A1A1AA]">
                  {formatTanggalHariIni(new Date())}
                </span>
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-11 px-3.5 rounded-xl bg-zinc-900 border border-white/10 hover:border-[#E50914]/50 hover:text-[#E50914] text-zinc-300 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>

        {/* Navigation Tabs (4 Tab: Ringkasan, Rekap Bulanan, Harga Global, User & Harga) */}
        <div className="max-w-5xl mx-auto px-4 pb-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'ringkasan', label: 'Harian', icon: TrendingUp },
            { id: 'bulanan', label: 'Rekap Bulanan', icon: CalendarRange },
            { id: 'harga', label: 'Harga Global', icon: Tags },
            { id: 'users', label: `User (${managedUsers.length})`, icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 px-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'btn-netflix text-white'
                    : 'bg-zinc-900/80 border border-white/10 text-[#A1A1AA] hover:text-white hover:border-white/20'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-5 space-y-5 pb-12">
        {/* ======================== TAB 1: RINGKASAN HARIAN ======================== */}
        {activeTab === 'ringkasan' && (
          <>
            {/* Kartu KPI Terpisah (VOID otomatis dikecualikan) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-gradient-to-br from-[#E50914] to-[#8C060D] text-white p-4 shadow-[0_10px_28px_rgba(229,9,20,0.3)] border border-white/15">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-100/90">
                    Total Omzet Hari Ini
                  </span>
                  <TrendingUp className="w-4 h-4 text-white/80" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold mt-1.5 tabular-nums">
                  {formatRupiah(stats.totalOmzet)}
                </div>
                <div className="text-xs text-red-100/85 mt-1 tabular-nums">
                  {stats.totalTransaksi} aktif
                  {stats.voidCount > 0 ? ` • ${stats.voidCount} VOID` : ''}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#A1A1AA]">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Pedagang Ayam
                  </span>
                  <Scale className="w-4 h-4 text-[#E50914]" />
                </div>
                <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
                  {formatRupiah(stats.ayamOmzet)}
                </div>
                <div className="text-xs font-semibold text-[#A1A1AA] mt-1 tabular-nums">
                  {formatKg(stats.ayamKg)} kg
                  {stats.ayamPcs > 0 ? ` • ${stats.ayamPcs} pcs` : ''} ({stats.ayamCount} trx)
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-emerald-300">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Toko Sayuran (QRIS)
                  </span>
                  <Leaf className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
                  {formatRupiah(stats.sayuranOmzet)}
                </div>
                <div className="text-xs font-semibold text-[#A1A1AA] mt-1 tabular-nums">
                  {stats.sayuranCount} trx QRIS &bull; Terpisah dari kg/pcs
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-[#A1A1AA]">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Sisa Bon Hari Ini
                  </span>
                  <NotebookPen className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl font-extrabold text-amber-300 mt-1.5 tabular-nums">
                  {formatRupiah(stats.sisaBon)}
                </div>
                <div className="text-xs font-medium text-[#A1A1AA] mt-1">
                  {managedUsers.filter((u) => u.status === 'aktif').length}/{managedUsers.length}{' '}
                  akun aktif
                </div>
              </div>
            </section>

            {/* Rincian Metode Pembayaran */}
            <section className="glass-card rounded-2xl p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-3">
                Rincian Metode Pembayaran Hari Ini
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-white/10">
                  <div className="flex items-center justify-between text-zinc-300 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-400" /> TUNAI
                    </span>
                    <span className="tabular-nums text-[#A1A1AA]">{pct(stats.tunai)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                    {formatRupiah(stats.tunai)}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full"
                      style={{ width: `${pct(stats.tunai)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-white/10">
                  <div className="flex items-center justify-between text-zinc-300 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-teal-400" /> QRIS
                    </span>
                    <span className="tabular-nums text-[#A1A1AA]">{pct(stats.qris)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                    {formatRupiah(stats.qris)}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-teal-400 rounded-full"
                      style={{ width: `${pct(stats.qris)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-zinc-950/75 border border-white/10">
                  <div className="flex items-center justify-between text-zinc-300 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <NotebookPen className="w-4 h-4 text-amber-400" /> BON / HUTANG
                    </span>
                    <span className="tabular-nums text-[#A1A1AA]">{pct(stats.bon)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                    {formatRupiah(stats.bon)}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${pct(stats.bon)}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Monitoring Per User */}
            <section className="glass-card rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#F5F5F5]">
                    Monitoring Per User / Lapak (Hari Ini)
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Transaksi berstatus VOID tidak dihitung dalam omzet &amp; volume.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="min-h-10 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-100 font-bold text-xs flex items-center gap-1.5 shrink-0"
                >
                  <UserPlus className="w-4 h-4 text-[#E50914]" />
                  Kelola User
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-zinc-950/70 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                      <th className="py-3 px-4">ID User</th>
                      <th className="py-3 px-4">Lapak &amp; Tipe</th>
                      <th className="py-3 px-4">Harga Aktif</th>
                      <th className="py-3 px-4 text-right">Trx</th>
                      <th className="py-3 px-4 text-right">Volume</th>
                      <th className="py-3 px-4 text-right">Omzet</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-sm">
                    {userRows.map((u) => (
                      <tr key={u.id_user} className="hover:bg-white/[0.03]">
                        <td className="py-3 px-4 font-mono font-bold text-zinc-200">
                          {u.id_user}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#F5F5F5]">{u.nama}</div>
                          {u.role === 'sayuran' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold mt-0.5">
                              <Leaf className="w-3 h-3" /> Sayuran &bull; QRIS
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#A1A1AA]">Pedagang Ayam</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {u.role === 'sayuran' ? (
                            <span className="text-zinc-500">Nominal QRIS</span>
                          ) : (
                            <div className="space-y-0.5">
                              <div>
                                <span className="font-semibold text-zinc-200">
                                  {formatRupiah(
                                    u.custom_price_per_kg !== null &&
                                      u.custom_price_per_kg !== undefined
                                      ? u.custom_price_per_kg
                                      : globalAyamPrice
                                  )}
                                  /kg
                                </span>{' '}
                                {u.custom_price_per_kg !== null &&
                                  u.custom_price_per_kg !== undefined && (
                                    <span className="px-1.5 py-0.2 rounded bg-[#E50914] text-white text-[10px] font-bold">
                                      Khusus
                                    </span>
                                  )}
                              </div>
                              {u.custom_price_per_pcs !== null &&
                                u.custom_price_per_pcs !== undefined && (
                                  <div className="text-[11px] text-red-300 font-semibold">
                                    Ati: {formatRupiah(u.custom_price_per_pcs)}/pcs (Khusus)
                                  </div>
                                )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-zinc-300 tabular-nums">
                          {u.jumlahTransaksi}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold text-[#A1A1AA] tabular-nums">
                          {u.role === 'sayuran' ? (
                            <span className="text-zinc-600">&mdash;</span>
                          ) : (
                            <>
                              {formatKg(u.totalKg)} kg
                              {u.totalPcs > 0 ? ` • ${u.totalPcs} pcs` : ''}
                            </>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-white tabular-nums">
                          {formatRupiah(u.totalRupiah)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              u.status === 'aktif'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-red-950/80 text-red-300 border border-red-500/40'
                            }`}
                          >
                            {u.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Daftar Transaksi Hari Ini + Tombol Batalkan (Void) */}
            <section className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <ReceiptText className="w-5 h-5 text-[#E50914]" />
                  <h2 className="text-sm font-bold text-[#F5F5F5]">
                    Riwayat Transaksi Hari Ini
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex p-1 rounded-xl bg-zinc-950 border border-white/10">
                    {[
                      { id: 'ALL', label: 'Semua' },
                      { id: 'ayam', label: 'Pedagang Ayam' },
                      { id: 'sayuran', label: 'Toko Sayuran' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryFilter(cat.id);
                          setSelectedMerchantFilter('ALL');
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          categoryFilter === cat.id
                            ? 'bg-[#E50914] text-white'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={selectedMerchantFilter}
                    onChange={(e) => setSelectedMerchantFilter(e.target.value)}
                    className="min-h-10 px-3 rounded-xl input-dark text-xs font-semibold"
                  >
                    <option value="ALL">Semua User ({filteredFeed.length})</option>
                    {managedUsers.map((u) => (
                      <option key={u.id_user} value={u.id_user}>
                        {u.id_user} - {u.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredFeed.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-6 font-medium">
                  Belum ada transaksi untuk filter yang dipilih hari ini.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredFeed.map((tx) => {
                    const isSayuran = tx.item_type === 'sayuran' || tx.user_role === 'sayuran';
                    const isVoid = isVoidTransaction(tx);

                    return (
                      <div
                        key={tx.id_transaksi}
                        className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isVoid ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-white/10 text-zinc-200 font-mono text-[11px] font-bold">
                              {tx.id_user}
                            </span>
                            <span
                              className={`text-sm font-bold text-[#F5F5F5] ${
                                isVoid ? 'line-through text-zinc-400' : ''
                              }`}
                            >
                              {tx.nama_pedagang}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500">
                              {tx.id_transaksi}
                            </span>
                            {isVoid && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-950/90 border border-red-500/45 text-red-300 text-[10px] font-extrabold">
                                <Ban className="w-3 h-3" /> VOID
                              </span>
                            )}
                            {isSayuran ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                                <Leaf className="w-3 h-3" /> Sayuran &bull; QRIS
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-zinc-300 text-[10px] font-bold">
                                Ayam &bull; {tx.metode_bayar}
                              </span>
                            )}
                            <span className="text-xs text-[#A1A1AA] flex items-center gap-0.5">
                              <Clock className="w-3 h-3" /> {formatJam(tx.timestamp)}
                            </span>
                          </div>

                          {isSayuran ? (
                            <p
                              className={`text-xs text-[#A1A1AA] mt-1 ${
                                isVoid ? 'line-through' : ''
                              }`}
                            >
                              {tx.catatan
                                ? `Catatan: ${tx.catatan}`
                                : 'Pembayaran QRIS Toko Sayuran'}
                            </p>
                          ) : (
                            <p
                              className={`text-xs text-zinc-300 mt-1 ${
                                isVoid ? 'line-through text-zinc-500' : ''
                              }`}
                            >
                              {(tx.items || []).length > 0
                                ? (tx.items || [])
                                    .map(
                                      (i) => `${i.nama_item} (${formatItemQuantityLabel(i)})`
                                    )
                                    .join(', ')
                                : tx.catatan || 'Pembayaran QRIS Cepat'}
                            </p>
                          )}

                          {!isVoid && tx.metode_bayar === 'BON/HUTANG' && (
                            <p className="text-xs font-semibold text-amber-300 mt-0.5">
                              Bon: {tx.nama_pembeli} ({tx.status_lunas ? 'LUNAS' : 'Belum Lunas'})
                            </p>
                          )}

                          {isVoid && (
                            <p className="text-xs font-semibold text-red-300/90 mt-1">
                              Alasan VOID: {tx.void_reason || '-'}
                              {tx.voided_at ? ` (${formatJam(tx.voided_at)} WIB)` : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 gap-1.5">
                          <div className="text-left sm:text-right">
                            <span
                              className={`block text-base font-extrabold tabular-nums ${
                                isVoid ? 'line-through text-zinc-500' : 'text-white'
                              }`}
                            >
                              {formatRupiah(tx.total_bayar)}
                            </span>
                            <span className="text-[11px] font-medium text-[#A1A1AA] tabular-nums">
                              {isVoid
                                ? 'Dikecualikan dari omzet'
                                : isSayuran
                                  ? 'QRIS • LUNAS'
                                  : [
                                      Number(tx.total_berat_kg) > 0
                                        ? `${formatKg(tx.total_berat_kg)} kg`
                                        : null,
                                      Number(tx.total_pcs) > 0 ? `${tx.total_pcs} pcs` : null,
                                    ]
                                      .filter(Boolean)
                                      .join(' • ')}
                            </span>
                          </div>

                          {!isVoid && (
                            <button
                              type="button"
                              onClick={() => handleOpenVoidModal(tx)}
                              className="min-h-8 px-2.5 rounded-lg bg-red-950/60 hover:bg-red-900/70 border border-red-500/35 text-red-300 text-[11px] font-bold flex items-center gap-1 transition-colors"
                            >
                              <Ban className="w-3 h-3" />
                              Batalkan (Void)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 2: REKAP BULANAN & EXPORT CSV ======================== */}
        {activeTab === 'bulanan' && (
          <div className="space-y-4">
            {/* Bar Kontrol Bulan, Kategori, User, & Download CSV */}
            <section className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#F5F5F5]">
                    Rekap Bulanan &bull; {formatMonthLabel(reportMonth)}
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Transaksi berstatus VOID otomatis dikecualikan dari seluruh hitungan &amp; file CSV.
                    {reportSource === 'local' && ' (Mode data lokal)'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={loadMonthlyReport}
                    disabled={isLoadingReport}
                    className="min-h-11 px-3 rounded-xl bg-zinc-900 border border-white/10 hover:border-white/25 text-zinc-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${isLoadingReport ? 'animate-spin text-[#E50914]' : ''}`}
                    />
                    Muat Ulang
                  </button>

                  <button
                    type="button"
                    onClick={() => exportMonthlyReportCsv(monthlyReport)}
                    disabled={!monthlyReport || isLoadingReport}
                    className="min-h-11 px-4 rounded-xl btn-netflix disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    Download CSV / Excel
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label
                    htmlFor="report-month-picker"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Pilih Bulan &amp; Tahun
                  </label>
                  <input
                    id="report-month-picker"
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value || getCurrentMonthValue())}
                    className="w-full min-h-11 px-3 rounded-xl input-dark text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1">
                    Filter Kategori
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-950 border border-white/10 min-h-11">
                    {[
                      { id: 'semua', label: 'Semua' },
                      { id: 'ayam', label: 'Ayam' },
                      { id: 'sayuran', label: 'Sayuran' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setReportCategory(cat.id)}
                        className={`rounded-lg text-xs font-bold transition-all ${
                          reportCategory === cat.id
                            ? 'bg-[#E50914] text-white'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="report-user-filter"
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-1"
                  >
                    Filter Pedagang / User
                  </label>
                  <select
                    id="report-user-filter"
                    value={reportUserId}
                    onChange={(e) => setReportUserId(e.target.value)}
                    className="w-full min-h-11 px-3 rounded-xl input-dark text-xs font-bold"
                  >
                    <option value="ALL">Semua Pedagang &amp; Sayuran</option>
                    {managedUsers.map((u) => (
                      <option key={u.id_user} value={u.id_user}>
                        {u.id_user} - {u.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Kartu Ringkasan Bulanan */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-gradient-to-br from-[#E50914] to-[#8C060D] text-white p-4 border border-white/15 shadow-[0_10px_28px_rgba(229,9,20,0.28)]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-red-100/90">
                  Total Omzet Gabungan
                </div>
                <div className="text-2xl font-extrabold mt-1.5 tabular-nums">
                  {formatRupiah(activeMonthlySummary.total_omzet)}
                </div>
                <div className="text-xs text-red-100/85 mt-1 tabular-nums">
                  {activeMonthlySummary.total_transaksi} transaksi aktif
                  {activeMonthlySummary.void_count > 0
                    ? ` • ${activeMonthlySummary.void_count} VOID`
                    : ''}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                  Omzet Pedagang Ayam
                </div>
                <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
                  {formatRupiah(activeMonthlySummary.omzet_ayam)}
                </div>
                <div className="text-xs font-semibold text-[#A1A1AA] mt-1 tabular-nums">
                  {formatKg(activeMonthlySummary.total_berat_kg)} kg &bull;{' '}
                  {activeMonthlySummary.total_pcs} pcs Ati
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Omzet Toko Sayuran (QRIS)
                </div>
                <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
                  {formatRupiah(activeMonthlySummary.omzet_sayuran)}
                </div>
                <div className="text-xs font-semibold text-[#A1A1AA] mt-1 tabular-nums">
                  {activeMonthlySummary.transaksi_sayuran} transaksi QRIS
                </div>
              </div>

              <div className="glass-card rounded-2xl p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                  Lunas vs Sisa Bon
                </div>
                <div className="text-lg font-extrabold text-emerald-300 mt-1 tabular-nums">
                  Lunas: {formatRupiah(activeMonthlySummary.total_lunas)}
                </div>
                <div className="text-xs font-bold text-amber-300 mt-1 tabular-nums">
                  Sisa Bon: {formatRupiah(activeMonthlySummary.sisa_bon)}
                </div>
              </div>
            </section>

            {/* Tabel Rekap per Pedagang / User */}
            <section className="glass-card rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10">
                <h3 className="text-sm font-bold text-[#F5F5F5]">
                  Rekap per Pedagang / User ({formatMonthLabel(reportMonth)})
                </h3>
              </div>

              {!monthlyReport || monthlyReport.per_user.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-8">
                  {isLoadingReport
                    ? 'Memuat rekap bulanan...'
                    : 'Belum ada transaksi aktif pada bulan yang dipilih.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="bg-zinc-950/70 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                        <th className="py-3 px-4">ID &amp; Nama</th>
                        <th className="py-3 px-4">Tipe</th>
                        <th className="py-3 px-4 text-right">Trx</th>
                        <th className="py-3 px-4 text-right">Berat / Pcs</th>
                        <th className="py-3 px-4 text-right">Lunas</th>
                        <th className="py-3 px-4 text-right">Sisa Bon</th>
                        <th className="py-3 px-4 text-right">Total Omzet</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-sm">
                      {monthlyReport.per_user.map((row) => (
                        <tr key={row.id_user} className="hover:bg-white/[0.03]">
                          <td className="py-3 px-4">
                            <span className="font-mono text-xs text-zinc-400 mr-1.5">
                              {row.id_user}
                            </span>
                            <span className="font-bold text-[#F5F5F5]">{row.nama}</span>
                          </td>
                          <td className="py-3 px-4">
                            {row.role === 'sayuran' ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                                Sayuran • QRIS
                              </span>
                            ) : (
                              <span className="text-xs text-[#A1A1AA]">Pedagang Ayam</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-zinc-300 tabular-nums">
                            {row.jumlah_transaksi}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-semibold text-[#A1A1AA] tabular-nums">
                            {row.role === 'sayuran'
                              ? '—'
                              : `${formatKg(row.total_berat_kg)} kg${
                                  row.total_pcs > 0 ? ` • ${row.total_pcs} pcs` : ''
                                }`}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-bold text-emerald-300 tabular-nums">
                            {formatRupiah(row.total_lunas)}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-bold text-amber-300 tabular-nums">
                            {formatRupiah(row.sisa_bon)}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-white tabular-nums">
                            {formatRupiah(row.total_omzet)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Tabel Rekap Harian */}
            <section className="glass-card rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10">
                <h3 className="text-sm font-bold text-[#F5F5F5]">
                  Rekap Harian ({formatMonthLabel(reportMonth)})
                </h3>
              </div>

              {!monthlyReport || monthlyReport.daily.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-8">
                  {isLoadingReport
                    ? 'Memuat rekap harian...'
                    : 'Tidak ada data harian pada bulan ini.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-zinc-950/70 border-b border-white/10 text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                        <th className="py-3 px-4">Tanggal</th>
                        <th className="py-3 px-4 text-right">Trx</th>
                        <th className="py-3 px-4 text-right">Ayam (Rp)</th>
                        <th className="py-3 px-4 text-right">Sayuran QRIS</th>
                        <th className="py-3 px-4 text-right">Volume</th>
                        <th className="py-3 px-4 text-right">Sisa Bon</th>
                        <th className="py-3 px-4 text-right">Total Omzet</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-sm">
                      {monthlyReport.daily.map((d) => (
                        <tr key={d.tanggal} className="hover:bg-white/[0.03]">
                          <td className="py-3 px-4 font-bold text-[#F5F5F5] whitespace-nowrap">
                            {formatDateShort(d.tanggal)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-zinc-300 tabular-nums">
                            {d.jumlah_transaksi}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-semibold text-zinc-200 tabular-nums">
                            {formatRupiah(d.omzet_ayam)}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-semibold text-emerald-300 tabular-nums">
                            {formatRupiah(d.omzet_sayuran)}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-semibold text-[#A1A1AA] tabular-nums">
                            {formatKg(d.total_berat_kg)} kg
                            {d.total_pcs > 0 ? ` • ${d.total_pcs} pcs` : ''}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-bold text-amber-300 tabular-nums">
                            {formatRupiah(d.sisa_bon)}
                          </td>
                          <td className="py-3 px-4 text-right font-extrabold text-white tabular-nums">
                            {formatRupiah(d.total_omzet)}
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

        {/* ======================== TAB 3: MANAJEMEN HARGA PASAR GLOBAL ======================== */}
        {activeTab === 'harga' && (
          <section className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-base font-bold text-[#F5F5F5]">
                Harga Pasar Harian Global
              </h2>
              <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
                Berlaku otomatis untuk seluruh pedagang yang tidak memakai Harga Khusus. Satuan
                Ati Ampela menggunakan <strong className="text-zinc-200">pcs</strong>.
              </p>
            </div>

            {priceSavedNotice && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-200 text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Harga pasar global berhasil diperbarui!</span>
              </div>
            )}

            <form onSubmit={handleSavePrices} className="space-y-3">
              {items.map((item) => {
                const unit = item.satuan || 'kg';
                const stepAmount = unit === 'pcs' ? 500 : 1000;
                const draftVal = parseInt(draftPrices[item.id_item] || '0', 10) || 0;
                const diff = draftVal - item.harga_per_kg;

                return (
                  <div
                    key={item.id_item}
                    className="p-3.5 rounded-2xl border border-white/10 bg-zinc-950/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-[#F5F5F5]">
                          {item.nama_item}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-zinc-300 text-[10px] font-bold uppercase">
                          per {unit}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#A1A1AA] tabular-nums mt-0.5">
                        Harga global aktif: {formatRupiah(item.harga_per_kg)} / {unit}
                        {diff !== 0 && (
                          <span
                            className={`ml-2 font-bold ${
                              diff > 0 ? 'text-red-400' : 'text-emerald-400'
                            }`}
                          >
                            ({diff > 0 ? '+' : ''}
                            {formatRupiah(diff)})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStepPrice(item.id_item, -stepAmount)}
                        className="min-h-11 min-w-11 rounded-xl border border-white/10 bg-zinc-900 hover:bg-white/10 text-zinc-200 flex items-center justify-center"
                        aria-label={`Kurangi Rp ${stepAmount} untuk ${item.nama_item}`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <div className="relative flex-1 sm:w-44">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={draftPrices[item.id_item] ?? ''}
                          onChange={(e) => handleDraftPriceChange(item.id_item, e.target.value)}
                          className="w-full min-h-11 pl-9 pr-12 rounded-xl input-dark text-right text-base font-extrabold tabular-nums"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-zinc-500">
                          /{unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStepPrice(item.id_item, stepAmount)}
                        className="min-h-11 min-w-11 rounded-xl bg-[#E50914] hover:bg-[#B81D24] text-white flex items-center justify-center"
                        aria-label={`Tambah Rp ${stepAmount} untuk ${item.nama_item}`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full min-h-14 rounded-2xl btn-netflix active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-2 transition-all"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Simpan Harga Global
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ======================== TAB 4: KELOLA USER & HARGA KHUSUS ======================== */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Form Tambah User Baru */}
            <section className="lg:col-span-2 glass-card rounded-2xl p-4 sm:p-5 h-fit">
              <div className="flex items-center gap-2 mb-3">
                <UserPlus className="w-5 h-5 text-[#E50914]" />
                <h2 className="text-base font-bold text-[#F5F5F5]">Tambah Akun Baru</h2>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-zinc-950/80 border border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#A1A1AA]">ID Otomatis:</span>
                <span className="px-2.5 py-1 rounded-lg bg-[#E50914] text-white font-mono text-xs font-bold">
                  {nextUserId}
                </span>
              </div>

              {userCreatedNotice && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-100 text-xs font-semibold space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
                    <CheckCircle2 className="w-4 h-4" /> Akun Berhasil Dibuat!
                  </div>
                  <div>
                    ID: <span className="font-mono font-bold">{userCreatedNotice.id_user}</span>{' '}
                    &bull; {userCreatedNotice.nama} &bull; PIN:{' '}
                    <span className="font-mono font-bold">{userCreatedNotice.pin}</span>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateUser} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                    Tipe Akun
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNewRole('pedagang');
                        setNewPin('1234');
                      }}
                      className={`min-h-10 rounded-xl text-xs font-bold border transition-colors ${
                        newRole === 'pedagang'
                          ? 'bg-[#E50914] border-[#E50914] text-white'
                          : 'bg-zinc-950 border-white/10 text-zinc-400'
                      }`}
                    >
                      Pedagang Ayam
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewRole('sayuran');
                        setNewPin('123456');
                      }}
                      className={`min-h-10 rounded-xl text-xs font-bold border transition-colors ${
                        newRole === 'sayuran'
                          ? 'bg-[#E50914] border-[#E50914] text-white'
                          : 'bg-zinc-950 border-white/10 text-zinc-400'
                      }`}
                    >
                      Toko Sayuran (QRIS)
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-merchant-name"
                    className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
                  >
                    Nama Lapak / User
                  </label>
                  <input
                    id="new-merchant-name"
                    type="text"
                    value={newNama}
                    onChange={(e) => {
                      setNewNama(e.target.value);
                      if (userFormError) setUserFormError('');
                    }}
                    placeholder={
                      newRole === 'sayuran' ? 'Contoh: Sayur Bu Ani' : 'Contoh: Lapak Pak Slamet'
                    }
                    className="w-full min-h-11 px-3.5 rounded-xl input-dark font-semibold text-sm placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-merchant-pin"
                    className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
                  >
                    PIN Awal (4–6 Angka)
                  </label>
                  <input
                    id="new-merchant-pin"
                    type="text"
                    inputMode="numeric"
                    value={newPin}
                    onChange={(e) => {
                      setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (userFormError) setUserFormError('');
                    }}
                    placeholder="1234"
                    className="w-full min-h-11 px-3.5 rounded-xl input-dark font-mono font-bold text-base tracking-widest"
                  />
                </div>

                {newRole === 'pedagang' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                        Harga Khusus /kg
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newCustomKg}
                        onChange={(e) =>
                          setNewCustomKg(e.target.value.replace(/\D/g, '').slice(0, 7))
                        }
                        placeholder={`Global (${globalAyamPrice})`}
                        className="w-full min-h-11 px-3 rounded-xl input-dark text-xs font-bold tabular-nums placeholder:text-zinc-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                        Harga Khusus /pcs
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newCustomPcs}
                        onChange={(e) =>
                          setNewCustomPcs(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder={`Global (${globalPcsPrice})`}
                        className="w-full min-h-11 px-3 rounded-xl input-dark text-xs font-bold tabular-nums placeholder:text-zinc-500"
                      />
                    </div>
                  </div>
                )}

                {userFormError && (
                  <div className="p-3 rounded-xl bg-red-950/70 border border-[#E50914]/40 text-red-200 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-[#E50914]" />
                    <span>{userFormError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-12 rounded-2xl btn-netflix text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  Buat Akun {nextUserId}
                </button>
              </form>
            </section>

            {/* Daftar Akun User + Edit Harga Khusus & PIN */}
            <section className="lg:col-span-3 glass-card rounded-2xl p-4 sm:p-5">
              <div className="mb-3">
                <h2 className="text-base font-bold text-[#F5F5F5]">
                  Daftar User &amp; Harga Khusus ({managedUsers.length})
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Kosongkan kolom Harga Khusus agar pedagang otomatis mengikuti Harga Global.
                </p>
              </div>

              <div className="space-y-3">
                {userRows.map((u) => {
                  const isEditing = editingUserId === u.id_user;
                  const isSayuran = u.role === 'sayuran';
                  const hasCustomKg =
                    u.custom_price_per_kg !== null && u.custom_price_per_kg !== undefined;
                  const hasCustomPcs =
                    u.custom_price_per_pcs !== null && u.custom_price_per_pcs !== undefined;

                  return (
                    <div
                      key={u.id_user}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        u.status === 'aktif'
                          ? 'border-white/10 bg-zinc-950/70'
                          : 'border-red-500/30 bg-red-950/20'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-white/10 text-zinc-200 font-mono text-xs font-bold">
                              {u.id_user}
                            </span>
                            <span className="text-sm font-bold text-[#F5F5F5]">{u.nama}</span>
                            {isSayuran && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                                <Leaf className="w-3 h-3" /> Sayuran
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.status === 'aktif'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-red-950/80 text-red-300'
                              }`}
                            >
                              {u.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>

                          <p className="text-xs text-[#A1A1AA] mt-1 tabular-nums">
                            PIN:{' '}
                            <span className="font-mono font-bold text-zinc-200">
                              {u.pin || '••••'}
                            </span>{' '}
                            &bull; Hari ini: {u.jumlahTransaksi} trx ({formatRupiah(u.totalRupiah)})
                          </p>

                          {!isSayuran && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] tabular-nums">
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold ${
                                  hasCustomKg
                                    ? 'bg-[#E50914] text-white'
                                    : 'bg-white/10 text-zinc-300'
                                }`}
                              >
                                Ayam:{' '}
                                {hasCustomKg
                                  ? `${formatRupiah(u.custom_price_per_kg)}/kg (Khusus)`
                                  : `Global (${formatRupiah(globalAyamPrice)}/kg)`}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold ${
                                  hasCustomPcs
                                    ? 'bg-[#E50914] text-white'
                                    : 'bg-white/10 text-zinc-300'
                                }`}
                              >
                                Ati Ampela:{' '}
                                {hasCustomPcs
                                  ? `${formatRupiah(u.custom_price_per_pcs)}/pcs (Khusus)`
                                  : `Global (${formatRupiah(globalPcsPrice)}/pcs)`}
                              </span>
                            </div>
                          )}

                          {editSavedId === u.id_user && (
                            <div className="mt-1.5 text-xs font-semibold text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Perubahan tersimpan!
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingUserId(null) : startEditUser(u)
                            }
                            className="min-h-10 px-3 rounded-xl border border-white/10 bg-zinc-900 hover:bg-white/10 text-zinc-200 font-bold text-xs flex items-center gap-1.5"
                          >
                            {isEditing ? (
                              <>
                                <X className="w-3.5 h-3.5" /> Tutup
                              </>
                            ) : (
                              <>
                                <Pencil className="w-3.5 h-3.5" /> Edit
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleUserStatus(u.id_user)}
                            className={`min-h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1 border transition-colors ${
                              u.status === 'aktif'
                                ? 'border-red-500/35 bg-red-950/60 text-red-300 hover:bg-red-900/70'
                                : 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {u.status === 'aktif' ? 'Nonaktif' : 'Aktifkan'}
                          </button>
                        </div>
                      </div>

                      {/* Panel Edit Inline */}
                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-white/10 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                                Nama Lapak / User
                              </label>
                              <input
                                type="text"
                                value={editDraft.nama}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, nama: e.target.value }))
                                }
                                className="w-full min-h-10 px-3 rounded-xl input-dark text-xs font-bold"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                                PIN Login (4–6 Angka)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={editDraft.pin}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({
                                    ...prev,
                                    pin: e.target.value.replace(/\D/g, '').slice(0, 6),
                                  }))
                                }
                                placeholder="Kosongkan jika tetap"
                                className="w-full min-h-10 px-3 rounded-xl input-dark font-mono text-xs font-bold"
                              />
                            </div>
                          </div>

                          {!isSayuran && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                                  Harga Khusus per Kg (Ayam)
                                </label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={editDraft.custom_price_per_kg}
                                  onChange={(e) =>
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      custom_price_per_kg: e.target.value
                                        .replace(/\D/g, '')
                                        .slice(0, 7),
                                    }))
                                  }
                                  placeholder={`Kosong = Global (${globalAyamPrice})`}
                                  className="w-full min-h-10 px-3 rounded-xl input-dark text-xs font-bold tabular-nums placeholder:text-zinc-500"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-[#A1A1AA] mb-1">
                                  Harga Khusus per Pcs (Ati Ampela)
                                </label>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={editDraft.custom_price_per_pcs}
                                  onChange={(e) =>
                                    setEditDraft((prev) => ({
                                      ...prev,
                                      custom_price_per_pcs: e.target.value
                                        .replace(/\D/g, '')
                                        .slice(0, 6),
                                    }))
                                  }
                                  placeholder={`Kosong = Global (${globalPcsPrice})`}
                                  className="w-full min-h-10 px-3 rounded-xl input-dark text-xs font-bold tabular-nums placeholder:text-zinc-500"
                                />
                              </div>
                            </div>
                          )}

                          {editError && (
                            <div className="text-xs font-semibold text-red-400">{editError}</div>
                          )}

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingUserId(null)}
                              className="min-h-10 px-3.5 rounded-xl bg-white/10 text-zinc-300 text-xs font-bold"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditUser(u)}
                              className="min-h-10 px-4 rounded-xl btn-netflix text-white text-xs font-bold flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" />
                              Simpan Perubahan
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Modal Konfirmasi Void / Batalkan Transaksi */}
      {voidTargetTx && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Pembatalan Transaksi"
        >
          <form
            onSubmit={handleConfirmVoid}
            className="w-full max-w-md glass-card rounded-t-3xl sm:rounded-3xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-950/90 border border-[#E50914]/40 text-[#E50914] flex items-center justify-center">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#F5F5F5]">Batalkan Transaksi (VOID)</h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Data tetap tersimpan sebagai jejak audit, tidak dihitung omzet.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isVoiding}
                onClick={() => setVoidTargetTx(null)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-white/10 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-zinc-300">
                    {voidTargetTx.id_transaksi}
                  </span>
                  <span className="font-extrabold text-white tabular-nums text-sm">
                    {formatRupiah(voidTargetTx.total_bayar)}
                  </span>
                </div>
                <div className="text-[#A1A1AA]">
                  {voidTargetTx.id_user} &bull; {voidTargetTx.nama_pedagang} &bull;{' '}
                  {voidTargetTx.metode_bayar}
                </div>
              </div>

              <div>
                <label
                  htmlFor="void-reason-input"
                  className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
                >
                  Alasan Pembatalan (Wajib)
                </label>
                <textarea
                  id="void-reason-input"
                  rows={3}
                  value={voidReason}
                  onChange={(e) => {
                    setVoidReason(e.target.value);
                    if (voidError) setVoidError('');
                  }}
                  placeholder="Tuliskan alasan pembatalan transaksi..."
                  className="w-full p-3 rounded-xl input-dark text-sm placeholder:text-zinc-500 resize-none"
                />

                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_VOID_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setVoidReason(preset);
                        if (voidError) setVoidError('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-300"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {voidError && (
                <div className="p-3 rounded-xl bg-red-950/75 border border-[#E50914]/45 text-red-200 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#E50914]" />
                  <span>{voidError}</span>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 safe-bottom border-t border-white/10 bg-[#0B0B0D]/90 flex gap-2">
              <button
                type="button"
                disabled={isVoiding}
                onClick={() => setVoidTargetTx(null)}
                className="flex-1 min-h-12 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 font-semibold text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isVoiding}
                className="flex-1 min-h-12 rounded-xl btn-netflix disabled:opacity-55 text-white font-bold text-sm flex items-center justify-center gap-1.5"
              >
                <Ban className="w-4 h-4" />
                {isVoiding ? 'Menyimpan...' : 'Konfirmasi VOID'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

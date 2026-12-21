import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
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
} from 'lucide-react';
import {
  formatItemQuantityLabel,
  formatJam,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  generateNextUserId,
  isQrisPayment,
  parseRupiahInput,
  sumKgList,
} from '../data/mockData';

export default function AdminDashboard({
  activeUser,
  users,
  items,
  todayTransactions,
  onUpdatePrices,
  onAddMerchant,
  onUpdateUser,
  onToggleUserStatus,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('ringkasan'); // 'ringkasan' | 'harga' | 'users'
  const [categoryFilter, setCategoryFilter] = useState('ALL'); // 'ALL' | 'ayam' | 'sayuran'
  const [selectedMerchantFilter, setSelectedMerchantFilter] = useState('ALL');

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

  // Agregasi Ringkasan Real-Time Hari Ini (Dipisahkan Ayam vs Toko Sayuran)
  const stats = useMemo(() => {
    let totalOmzet = 0;
    let ayamOmzet = 0;
    let ayamCount = 0;
    let ayamPcs = 0;
    const ayamWeights = [];

    let sayuranOmzet = 0;
    let sayuranCount = 0;

    let tunai = 0;
    let qris = 0;
    let bon = 0;

    todayTransactions.forEach((tx) => {
      const amount = Number(tx.total_bayar || 0);
      totalOmzet += amount;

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
      else if (tx.metode_bayar === 'BON/HUTANG') bon += amount;
    });

    return {
      totalOmzet,
      totalTransaksi: todayTransactions.length,
      ayamOmzet,
      ayamCount,
      ayamKg: sumKgList(ayamWeights),
      ayamPcs,
      sayuranOmzet,
      sayuranCount,
      tunai,
      qris,
      bon,
    };
  }, [todayTransactions]);

  // Monitoring per ID User
  const userRows = useMemo(() => {
    return managedUsers.map((u) => {
      const uTxs = todayTransactions.filter((tx) => tx.id_user === u.id_user);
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

  // Filter feed transaksi berdasarkan kategori (Semua / Pedagang Ayam / Toko Sayuran) & user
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

  return (
    <div className="min-h-dvh bg-[#F6F8F7] flex flex-col">
      {/* Clean Frosted Sticky Header */}
      <header className="sticky top-0 z-30 glass-bar border-b">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-800 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-[11px] font-bold">
                  {activeUser.id_user}
                </span>
                <span className="text-xs text-slate-500 truncate">
                  {formatTanggalHariIni(new Date())}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                Dashboard Super Admin
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-11 px-3.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-5xl mx-auto px-4 pb-2.5 grid grid-cols-3 gap-2">
          {[
            { id: 'ringkasan', label: 'Ringkasan', icon: TrendingUp },
            { id: 'harga', label: 'Harga Global', icon: Tags },
            { id: 'users', label: `User & Harga (${managedUsers.length})`, icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 px-2 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:text-slate-900'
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
        {/* ======================== TAB 1: RINGKASAN & MONITORING ======================== */}
        {activeTab === 'ringkasan' && (
          <>
            {/* Kartu KPI Terpisah (Gabungan, Pedagang Ayam, Toko Sayuran QRIS) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Total Gabungan */}
              <div className="rounded-2xl bg-emerald-900 text-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                    Total Omzet Gabungan
                  </span>
                  <TrendingUp className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold mt-1.5 tabular-nums">
                  {formatRupiah(stats.totalOmzet)}
                </div>
                <div className="text-xs text-emerald-100/80 mt-1 tabular-nums">
                  {stats.totalTransaksi} transaksi hari ini
                </div>
              </div>

              {/* Khusus Pedagang Ayam */}
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Omzet Pedagang Ayam
                  </span>
                  <Scale className="w-4 h-4 text-emerald-800" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                  {formatRupiah(stats.ayamOmzet)}
                </div>
                <div className="text-xs font-semibold text-slate-500 mt-1 tabular-nums">
                  {formatKg(stats.ayamKg)} kg
                  {stats.ayamPcs > 0 ? ` • ${stats.ayamPcs} pcs` : ''} ({stats.ayamCount} trx)
                </div>
              </div>

              {/* Khusus Toko Sayuran (QRIS) */}
              <div className="glass-card rounded-2xl p-4 border-emerald-200/80">
                <div className="flex items-center justify-between text-emerald-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Toko Sayuran (QRIS)
                  </span>
                  <Leaf className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="text-2xl font-extrabold text-emerald-900 mt-1.5 tabular-nums">
                  {formatRupiah(stats.sayuranOmzet)}
                </div>
                <div className="text-xs font-semibold text-slate-500 mt-1 tabular-nums">
                  {stats.sayuranCount} transaksi QRIS &bull; Terpisah dari kg/pcs
                </div>
              </div>

              {/* Status Akun */}
              <div className="glass-card rounded-2xl p-4">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    Akun Aktif
                  </span>
                  <Users className="w-4 h-4 text-slate-600" />
                </div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
                  {managedUsers.filter((u) => u.status === 'aktif').length}
                  <span className="text-sm font-semibold text-slate-400">
                    {' '}
                    / {managedUsers.length}
                  </span>
                </div>
                <div className="text-xs font-medium text-slate-500 mt-1">
                  {chickenMerchants.length} ayam &bull;{' '}
                  {managedUsers.length - chickenMerchants.length} sayuran
                </div>
              </div>
            </section>

            {/* Rincian Metode Pembayaran */}
            <section className="glass-card rounded-2xl p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                Rincian Metode Pembayaran Hari Ini
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-emerald-800" /> TUNAI
                    </span>
                    <span className="tabular-nums text-slate-400">{pct(stats.tunai)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {formatRupiah(stats.tunai)}
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-emerald-800 rounded-full"
                      style={{ width: `${pct(stats.tunai)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-teal-700" /> QRIS
                    </span>
                    <span className="tabular-nums text-slate-400">{pct(stats.qris)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {formatRupiah(stats.qris)}
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full"
                      style={{ width: `${pct(stats.qris)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <NotebookPen className="w-4 h-4 text-amber-600" /> BON / HUTANG
                    </span>
                    <span className="tabular-nums text-slate-400">{pct(stats.bon)}%</span>
                  </div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {formatRupiah(stats.bon)}
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${pct(stats.bon)}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Monitoring Per ID User */}
            <section className="glass-card rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Monitoring Per User / Lapak (Hari Ini)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pantau transaksi, volume kg/pcs, harga khusus, dan omzet QRIS Toko Sayuran.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="min-h-10 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center gap-1.5 shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  Kelola User
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">ID User</th>
                      <th className="py-3 px-4">Lapak &amp; Tipe</th>
                      <th className="py-3 px-4">Harga Aktif</th>
                      <th className="py-3 px-4 text-right">Trx</th>
                      <th className="py-3 px-4 text-right">Volume</th>
                      <th className="py-3 px-4 text-right">Omzet</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {userRows.map((u) => (
                      <tr key={u.id_user} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {u.id_user}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-800">{u.nama}</div>
                          {u.role === 'sayuran' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold mt-0.5">
                              <Leaf className="w-3 h-3" /> Sayuran &bull; QRIS
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Pedagang Ayam</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          {u.role === 'sayuran' ? (
                            <span className="text-slate-400">Nominal QRIS</span>
                          ) : (
                            <div className="space-y-0.5">
                              <div>
                                <span className="font-semibold text-slate-800">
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
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-800 text-white text-[10px] font-bold">
                                      Khusus
                                    </span>
                                  )}
                              </div>
                              {u.custom_price_per_pcs !== null &&
                                u.custom_price_per_pcs !== undefined && (
                                  <div className="text-[11px] text-emerald-800 font-semibold">
                                    Ati: {formatRupiah(u.custom_price_per_pcs)}/pcs (Khusus)
                                  </div>
                                )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-700 tabular-nums">
                          {u.jumlahTransaksi}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold text-slate-600 tabular-nums">
                          {u.role === 'sayuran' ? (
                            <span className="text-slate-400">&mdash;</span>
                          ) : (
                            <>
                              {formatKg(u.totalKg)} kg
                              {u.totalPcs > 0 ? ` • ${u.totalPcs} pcs` : ''}
                            </>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-900 tabular-nums">
                          {formatRupiah(u.totalRupiah)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              u.status === 'aktif'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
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

            {/* Daftar Transaksi Hari Ini + Filter Kategori (Semua | Pedagang Ayam | Toko Sayuran) */}
            <section className="glass-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <ReceiptText className="w-5 h-5 text-emerald-800" />
                  <h2 className="text-sm font-bold text-slate-900">
                    Riwayat Transaksi Hari Ini
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Filter Kategori */}
                  <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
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
                            ? 'bg-white text-emerald-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Filter User */}
                  <select
                    value={selectedMerchantFilter}
                    onChange={(e) => setSelectedMerchantFilter(e.target.value)}
                    className="min-h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:border-emerald-700 focus:outline-none"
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
                <p className="text-sm text-slate-400 text-center py-6 font-medium">
                  Belum ada transaksi untuk filter yang dipilih hari ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredFeed.map((tx) => {
                    const isSayuran = tx.item_type === 'sayuran' || tx.user_role === 'sayuran';
                    return (
                      <div
                        key={tx.id_transaksi}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                              {tx.id_user}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {tx.nama_pedagang}
                            </span>
                            {isSayuran ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                <Leaf className="w-3 h-3" /> Sayuran &bull; QRIS
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                                Ayam &bull; {tx.metode_bayar}
                              </span>
                            )}
                            <span className="text-xs text-slate-400 flex items-center gap-0.5">
                              <Clock className="w-3 h-3" /> {formatJam(tx.timestamp)}
                            </span>
                          </div>

                          {isSayuran ? (
                            <p className="text-xs text-slate-500 mt-1">
                              {tx.catatan ? `Catatan: ${tx.catatan}` : 'Pembayaran QRIS Toko Sayuran'}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-600 mt-1">
                              {(tx.items || [])
                                .map(
                                  (i) => `${i.nama_item} (${formatItemQuantityLabel(i)})`
                                )
                                .join(', ')}
                            </p>
                          )}

                          {tx.metode_bayar === 'BON/HUTANG' && (
                            <p className="text-xs font-semibold text-amber-700 mt-0.5">
                              Bon: {tx.nama_pembeli} ({tx.status_lunas ? 'Lunas' : 'Belum Lunas'})
                            </p>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 gap-1">
                          <span className="text-base font-extrabold text-emerald-900 tabular-nums">
                            {formatRupiah(tx.total_bayar)}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                            {isSayuran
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
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 2: MANAJEMEN HARGA PASAR GLOBAL ======================== */}
        {activeTab === 'harga' && (
          <section className="glass-card rounded-2xl p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-base font-bold text-slate-900">
                Harga Pasar Harian Global
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Berlaku otomatis untuk seluruh pedagang yang tidak memakai Harga Khusus. Satuan Ati Ampela menggunakan <strong>pcs</strong>.
              </p>
            </div>

            {priceSavedNotice && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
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
                    className="p-3.5 rounded-2xl border border-slate-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">
                          {item.nama_item}
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                          per {unit}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 tabular-nums mt-0.5">
                        Harga global aktif: {formatRupiah(item.harga_per_kg)} / {unit}
                        {diff !== 0 && (
                          <span
                            className={`ml-2 font-bold ${
                              diff > 0 ? 'text-rose-600' : 'text-emerald-700'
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
                        className="min-h-11 min-w-11 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center"
                        aria-label={`Kurangi Rp ${stepAmount} untuk ${item.nama_item}`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <div className="relative flex-1 sm:w-44">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={draftPrices[item.id_item] ?? ''}
                          onChange={(e) => handleDraftPriceChange(item.id_item, e.target.value)}
                          className="w-full min-h-11 pl-9 pr-12 rounded-xl border border-slate-200 bg-white text-right text-base font-extrabold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                          /{unit}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStepPrice(item.id_item, stepAmount)}
                        className="min-h-11 min-w-11 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white flex items-center justify-center"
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
                  className="w-full min-h-14 rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 transition-all"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Simpan Harga Global
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ======================== TAB 3: KELOLA USER & HARGA KHUSUS ======================== */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Form Tambah User Baru */}
            <section className="lg:col-span-2 glass-card rounded-2xl p-4 sm:p-5 h-fit">
              <div className="flex items-center gap-2 mb-3">
                <UserPlus className="w-5 h-5 text-emerald-800" />
                <h2 className="text-base font-bold text-slate-900">Tambah Akun Baru</h2>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900">
                  ID Otomatis:
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white font-mono text-xs font-bold">
                  {nextUserId}
                </span>
              </div>

              {userCreatedNotice && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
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
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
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
                          ? 'bg-emerald-800 border-emerald-800 text-white'
                          : 'bg-white border-slate-200 text-slate-600'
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
                          ? 'bg-emerald-800 border-emerald-800 text-white'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      Toko Sayuran (QRIS)
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="new-merchant-name"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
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
                    className="w-full min-h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 font-semibold text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-merchant-pin"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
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
                    className="w-full min-h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 font-mono font-bold text-base tracking-widest focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                {newRole === 'pedagang' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                        className="w-full min-h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                        className="w-full min-h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {userFormError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{userFormError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-12 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-sm shadow-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  Buat Akun {nextUserId}
                </button>
              </form>
            </section>

            {/* Daftar Akun User + Edit Harga Khusus & PIN */}
            <section className="lg:col-span-3 glass-card rounded-2xl p-4 sm:p-5">
              <div className="mb-3">
                <h2 className="text-base font-bold text-slate-900">
                  Daftar User &amp; Harga Khusus ({managedUsers.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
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
                          ? 'border-slate-200/90 bg-white'
                          : 'border-rose-200 bg-rose-50/30'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs font-bold">
                              {u.id_user}
                            </span>
                            <span className="text-sm font-bold text-slate-900">{u.nama}</span>
                            {isSayuran && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                <Leaf className="w-3 h-3" /> Sayuran
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.status === 'aktif'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {u.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 mt-1 tabular-nums">
                            PIN:{' '}
                            <span className="font-mono font-bold text-slate-700">
                              {u.pin || '••••'}
                            </span>{' '}
                            &bull; Hari ini: {u.jumlahTransaksi} trx ({formatRupiah(u.totalRupiah)})
                          </p>

                          {!isSayuran && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px] tabular-nums">
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold ${
                                  hasCustomKg
                                    ? 'bg-emerald-800 text-white'
                                    : 'bg-slate-100 text-slate-600'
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
                                    ? 'bg-emerald-800 text-white'
                                    : 'bg-slate-100 text-slate-600'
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
                            <div className="mt-1.5 text-xs font-semibold text-emerald-700 flex items-center gap-1">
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
                            className="min-h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5"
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
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-700 bg-emerald-800 text-white hover:bg-emerald-900'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                            {u.status === 'aktif' ? 'Nonaktif' : 'Aktifkan'}
                          </button>
                        </div>
                      </div>

                      {/* Panel Edit Inline: Nama, PIN, & Harga Khusus (/kg & /pcs) */}
                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                                Nama Lapak / User
                              </label>
                              <input
                                type="text"
                                value={editDraft.nama}
                                onChange={(e) =>
                                  setEditDraft((prev) => ({ ...prev, nama: e.target.value }))
                                }
                                className="w-full min-h-10 px-3 rounded-xl border border-slate-200 bg-[#F6F8F7] text-xs font-bold text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                                className="w-full min-h-10 px-3 rounded-xl border border-slate-200 bg-[#F6F8F7] font-mono text-xs font-bold text-slate-900 focus:bg-white focus:border-emerald-700 focus:outline-none"
                              />
                            </div>
                          </div>

                          {!isSayuran && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 bg-[#F6F8F7] text-xs font-bold text-slate-900 tabular-nums focus:bg-white focus:border-emerald-700 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-bold text-slate-500 mb-1">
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
                                  className="w-full min-h-10 px-3 rounded-xl border border-slate-200 bg-[#F6F8F7] text-xs font-bold text-slate-900 tabular-nums focus:bg-white focus:border-emerald-700 focus:outline-none"
                                />
                              </div>
                            </div>
                          )}

                          {editError && (
                            <div className="text-xs font-semibold text-rose-600">{editError}</div>
                          )}

                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingUserId(null)}
                              className="min-h-10 px-3.5 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEditUser(u)}
                              className="min-h-10 px-4 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold flex items-center gap-1.5"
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
    </div>
  );
}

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
} from 'lucide-react';
import {
  formatJam,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  generateNextMerchantId,
  sumKgList,
} from '../data/mockData';

export default function AdminDashboard({
  activeUser,
  users,
  items,
  todayTransactions,
  onUpdatePrices,
  onAddMerchant,
  onToggleUserStatus,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState('ringkasan'); // 'ringkasan' | 'harga' | 'users'
  const [selectedMerchantFilter, setSelectedMerchantFilter] = useState('ALL');

  // State form harga harian
  const [draftPrices, setDraftPrices] = useState({});
  const [priceSavedNotice, setPriceSavedNotice] = useState(false);

  // State form tambah user pedagang baru
  const [newNama, setNewNama] = useState('');
  const [newPin, setNewPin] = useState('1234');
  const [userFormError, setUserFormError] = useState('');
  const [userCreatedNotice, setUserCreatedNotice] = useState(null);

  useEffect(() => {
    const initial = {};
    items.forEach((item) => {
      initial[item.id_item] = String(item.harga_per_kg);
    });
    setDraftPrices(initial);
  }, [items]);

  const merchants = useMemo(
    () => users.filter((u) => u.role === 'pedagang'),
    [users]
  );

  const nextMerchantId = useMemo(() => generateNextMerchantId(users), [users]);

  // Agregasi Ringkasan Real-Time Hari Ini
  const stats = useMemo(() => {
    let totalOmzet = 0;
    let tunai = 0;
    let transfer = 0;
    let bon = 0;

    todayTransactions.forEach((tx) => {
      totalOmzet += tx.total_bayar;
      if (tx.metode_bayar === 'TUNAI') tunai += tx.total_bayar;
      else if (tx.metode_bayar === 'TRANSFER/QRIS') transfer += tx.total_bayar;
      else if (tx.metode_bayar === 'BON/HUTANG') bon += tx.total_bayar;
    });

    const totalKg = sumKgList(todayTransactions.map((tx) => tx.total_berat_kg));

    return {
      totalOmzet,
      totalKg,
      totalTransaksi: todayTransactions.length,
      tunai,
      transfer,
      bon,
    };
  }, [todayTransactions]);

  // Monitoring per ID User
  const merchantRows = useMemo(() => {
    return merchants.map((m) => {
      const mTxs = todayTransactions.filter((tx) => tx.id_user === m.id_user);
      const totalKg = sumKgList(mTxs.map((tx) => tx.total_berat_kg));
      const totalRupiah = mTxs.reduce((acc, tx) => acc + tx.total_bayar, 0);
      return {
        ...m,
        jumlahTransaksi: mTxs.length,
        totalKg,
        totalRupiah,
      };
    });
  }, [merchants, todayTransactions]);

  const filteredFeed = useMemo(() => {
    if (selectedMerchantFilter === 'ALL') return todayTransactions;
    return todayTransactions.filter((tx) => tx.id_user === selectedMerchantFilter);
  }, [todayTransactions, selectedMerchantFilter]);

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
      updatedMap[item.id_item] = Number.isFinite(parsed) && parsed >= 0 ? parsed : item.harga_per_kg;
    });
    try {
      await onUpdatePrices(updatedMap);
      setPriceSavedNotice(true);
      setTimeout(() => setPriceSavedNotice(false), 3500);
    } catch {
      setPriceSavedNotice(false);
    }
  };

  const handleCreateMerchant = async (e) => {
    e.preventDefault();
    const trimmedName = newNama.trim();
    const cleanPin = newPin.replace(/\D/g, '');

    if (trimmedName.length < 2) {
      setUserFormError('Masukkan nama pedagang / lapak minimal 2 karakter.');
      return;
    }

    if (cleanPin.length < 4 || cleanPin.length > 6) {
      setUserFormError('PIN awal harus berupa 4 sampai 6 angka.');
      return;
    }

    try {
      const created = await onAddMerchant({ nama: trimmedName, pin: cleanPin });
      setNewNama('');
      setNewPin('1234');
      setUserFormError('');
      setUserCreatedNotice(created);
      setTimeout(() => setUserCreatedNotice(null), 5000);
    } catch (err) {
      setUserFormError(err?.message || 'Gagal membuat akun pedagang baru.');
    }
  };

  const pct = (part) => {
    if (stats.totalOmzet <= 0) return 0;
    return Math.round((part / stats.totalOmzet) * 100);
  };

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col">
      {/* Sticky Admin Header */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono text-[11px] font-black">
                  {activeUser.id_user}
                </span>
                <span className="text-xs text-slate-400 truncate">
                  {formatTanggalHariIni(new Date())}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold truncate">
                Dashboard Admin Super
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-12 px-3.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar / Ganti Akun</span>
          </button>
        </div>

        {/* Navigation Tabs (>= 48px height) */}
        <div className="max-w-5xl mx-auto px-3 pb-2.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('ringkasan')}
            className={`min-h-12 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'ringkasan'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>Ringkasan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('harga')}
            className={`min-h-12 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'harga'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Tags className="w-4 h-4 shrink-0" />
            <span>Harga Harian</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`min-h-12 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'users'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>Pedagang ({merchants.length})</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-3.5 sm:p-5 space-y-5 pb-12">
        {/* ======================== TAB 1: RINGKASAN & MONITORING ======================== */}
        {activeTab === 'ringkasan' && (
          <>
            {/* Ringkasan Real-Time Hari Ini */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-emerald-700 text-white rounded-2xl p-4 shadow-sm sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    Total Omzet Gabungan Hari Ini
                  </span>
                  <TrendingUp className="w-5 h-5 text-emerald-300" />
                </div>
                <div className="text-3xl font-black mt-1.5 tabular-nums">
                  {formatRupiah(stats.totalOmzet)}
                </div>
                <div className="text-xs font-semibold text-emerald-100 mt-1">
                  {stats.totalTransaksi} transaksi dari {merchants.filter((m) => m.status === 'aktif').length}{' '}
                  pedagang aktif
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Total Kg Terjual
                  </span>
                  <Scale className="w-5 h-5 text-emerald-600" />
                </div>
                <div className="text-3xl font-black text-slate-900 mt-1.5 tabular-nums">
                  {formatKg(stats.totalKg)}{' '}
                  <span className="text-base font-bold text-slate-500">kg</span>
                </div>
                <div className="text-xs font-semibold text-slate-500 mt-1">
                  Akumulasi seluruh lapak
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Status Akun Pedagang
                  </span>
                  <Users className="w-5 h-5 text-blue-600" />
                </div>
                <div className="text-3xl font-black text-slate-900 mt-1.5 tabular-nums">
                  {merchants.filter((m) => m.status === 'aktif').length}
                  <span className="text-base font-bold text-slate-400">
                    {' '}
                    / {merchants.length}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-500 mt-1">
                  Lapak berstatus aktif
                </div>
              </div>
            </section>

            {/* Rincian Tunai vs Transfer/QRIS vs Bon */}
            <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
              <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider mb-3">
                Rincian Metode Pembayaran Hari Ini
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="flex items-center justify-between text-emerald-800 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4" /> TUNAI
                    </span>
                    <span className="tabular-nums">{pct(stats.tunai)}%</span>
                  </div>
                  <div className="text-xl font-black text-emerald-950 mt-1 tabular-nums">
                    {formatRupiah(stats.tunai)}
                  </div>
                  <div className="h-2 rounded-full bg-emerald-200 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${pct(stats.tunai)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="flex items-center justify-between text-blue-800 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <QrCode className="w-4 h-4" /> TRANSFER / QRIS
                    </span>
                    <span className="tabular-nums">{pct(stats.transfer)}%</span>
                  </div>
                  <div className="text-xl font-black text-blue-950 mt-1 tabular-nums">
                    {formatRupiah(stats.transfer)}
                  </div>
                  <div className="h-2 rounded-full bg-blue-200 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${pct(stats.transfer)}%` }}
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="flex items-center justify-between text-amber-900 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <NotebookPen className="w-4 h-4" /> BON / HUTANG
                    </span>
                    <span className="tabular-nums">{pct(stats.bon)}%</span>
                  </div>
                  <div className="text-xl font-black text-amber-950 mt-1 tabular-nums">
                    {formatRupiah(stats.bon)}
                  </div>
                  <div className="h-2 rounded-full bg-amber-200 mt-2 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${pct(stats.bon)}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Monitoring Per ID User (Tabel Responsif) */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Monitoring Per ID Pedagang (Hari Ini)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pantau jumlah transaksi, berat terjual, omzet, dan status akun secara real-time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="min-h-12 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center gap-1.5 shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  Tambah ID
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">ID User</th>
                      <th className="py-3 px-4">Nama Lapak</th>
                      <th className="py-3 px-4 text-right">Transaksi</th>
                      <th className="py-3 px-4 text-right">Total Kg</th>
                      <th className="py-3 px-4 text-right">Total Rupiah</th>
                      <th className="py-3 px-4 text-center">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {merchantRows.map((m) => (
                      <tr key={m.id_user} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono font-extrabold text-slate-900">
                          {m.id_user}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-800">{m.nama}</td>
                        <td className="py-3 px-4 text-right font-bold text-slate-700 tabular-nums">
                          {m.jumlahTransaksi}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-700 tabular-nums">
                          {formatKg(m.totalKg)} kg
                        </td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-700 tabular-nums">
                          {formatRupiah(m.totalRupiah)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${
                              m.status === 'aktif'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {m.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onToggleUserStatus(m.id_user)}
                            className={`min-h-10 px-3 rounded-lg text-xs font-extrabold border transition-colors ${
                              m.status === 'aktif'
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {m.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Daftar Transaksi Terbaru Semua Pedagang */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ReceiptText className="w-5 h-5 text-emerald-700" />
                  <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    Transaksi Hari Ini (Semua Lapak)
                  </h2>
                </div>
                <select
                  value={selectedMerchantFilter}
                  onChange={(e) => setSelectedMerchantFilter(e.target.value)}
                  className="min-h-12 px-3 rounded-xl border-2 border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="ALL">Semua Pedagang ({todayTransactions.length})</option>
                  {merchants.map((m) => (
                    <option key={m.id_user} value={m.id_user}>
                      {m.id_user} - {m.nama}
                    </option>
                  ))}
                </select>
              </div>

              {filteredFeed.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6 font-semibold">
                  Belum ada transaksi untuk filter yang dipilih hari ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredFeed.map((tx) => (
                    <div
                      key={tx.id_transaksi}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                            {tx.id_user}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900">
                            {tx.nama_pedagang}
                          </span>
                          <span className="text-xs text-slate-500 flex items-center gap-0.5">
                            <Clock className="w-3 h-3" /> {formatJam(tx.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          {tx.items
                            .map((i) => `${i.nama_item} (${formatKg(i.berat_kg)} kg)`)
                            .join(', ')}
                        </p>
                        {tx.metode_bayar === 'BON/HUTANG' && (
                          <p className="text-xs font-bold text-amber-800 mt-0.5">
                            Pembeli Bon: {tx.nama_pembeli} ({tx.status_lunas ? 'Lunas' : 'Belum Lunas'})
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 gap-1">
                        <span className="text-base font-black text-emerald-700 tabular-nums">
                          {formatRupiah(tx.total_bayar)}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                          {formatKg(tx.total_berat_kg)} kg &bull; {tx.metode_bayar}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 2: MANAJEMEN HARGA PASAR HARIAN ======================== */}
        {activeTab === 'harga' && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Manajemen Harga Pasar Harian (Rp / kg)
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Begitu disimpan, harga di layar kasir seluruh pedagang otomatis terupdate. Transaksi lama tetap menyimpan harga historisnya.
              </p>
            </div>

            {priceSavedNotice && (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-900 text-sm font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Harga pasar harian berhasil diperbarui untuk semua pedagang!</span>
              </div>
            )}

            <form onSubmit={handleSavePrices} className="space-y-3">
              {items.map((item) => {
                const draftVal = parseInt(draftPrices[item.id_item] || '0', 10) || 0;
                const diff = draftVal - item.harga_per_kg;

                return (
                  <div
                    key={item.id_item}
                    className="p-3.5 rounded-2xl border-2 border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                        {item.nama_item}
                      </h3>
                      <p className="text-xs font-semibold text-slate-500 tabular-nums mt-0.5">
                        Harga aktif: {formatRupiah(item.harga_per_kg)} / kg
                        {diff !== 0 && (
                          <span
                            className={`ml-2 font-extrabold ${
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
                        onClick={() => handleStepPrice(item.id_item, -1000)}
                        className="min-h-12 min-w-12 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-100 text-slate-800 flex items-center justify-center"
                        aria-label={`Kurangi Rp 1.000 untuk ${item.nama_item}`}
                      >
                        <Minus className="w-5 h-5" />
                      </button>

                      <div className="relative flex-1 sm:w-40">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-500">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={draftPrices[item.id_item] ?? ''}
                          onChange={(e) => handleDraftPriceChange(item.id_item, e.target.value)}
                          className="w-full min-h-12 pl-9 pr-3 rounded-xl border-2 border-slate-300 bg-white text-right text-base font-extrabold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStepPrice(item.id_item, 1000)}
                        className="min-h-12 min-w-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center"
                        aria-label={`Tambah Rp 1.000 untuk ${item.nama_item}`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  SIMPAN HARGA HARIAN
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ======================== TAB 3: KELOLA & TAMBAH USER BARU ======================== */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Form Tambah User Baru */}
            <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 h-fit">
              <div className="flex items-center gap-2 mb-3">
                <UserPlus className="w-5 h-5 text-emerald-700" />
                <h2 className="text-base font-extrabold text-slate-900">
                  Tambah Pedagang Baru
                </h2>
              </div>

              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800">
                  ID Otomatis Berikutnya:
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-mono text-sm font-black">
                  {nextMerchantId}
                </span>
              </div>

              {userCreatedNotice && (
                <div className="mb-4 p-3 rounded-xl bg-emerald-50 border-2 border-emerald-500 text-emerald-950 text-xs font-bold space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-extrabold">
                    <CheckCircle2 className="w-4 h-4" /> Akun Pedagang Berhasil Dibuat!
                  </div>
                  <div>
                    ID: <span className="font-mono font-black">{userCreatedNotice.id_user}</span> &bull;{' '}
                    {userCreatedNotice.nama} &bull; PIN:{' '}
                    <span className="font-mono font-black">{userCreatedNotice.pin}</span>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateMerchant} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="new-merchant-name"
                    className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Nama Pedagang / Lapak
                  </label>
                  <input
                    id="new-merchant-name"
                    type="text"
                    value={newNama}
                    onChange={(e) => {
                      setNewNama(e.target.value);
                      if (userFormError) setUserFormError('');
                    }}
                    placeholder="Contoh: Lapak Pak Slamet"
                    className="w-full min-h-12 px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-900 font-bold text-sm focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-merchant-pin"
                    className="block text-xs font-extrabold uppercase tracking-wider text-slate-600 mb-1.5"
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
                    className="w-full min-h-12 px-3.5 rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-900 font-mono font-extrabold text-lg tracking-widest focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>

                {userFormError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{userFormError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-black text-sm tracking-wide shadow-md flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-5 h-5" />
                  BUAT AKUN {nextMerchantId}
                </button>
              </form>
            </section>

            {/* Daftar Semua Akun Pedagang */}
            <section className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
              <h2 className="text-base font-extrabold text-slate-900 mb-3">
                Daftar Akun Pedagang ({merchants.length})
              </h2>

              <div className="space-y-2.5">
                {merchantRows.map((m) => (
                  <div
                    key={m.id_user}
                    className={`p-3.5 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      m.status === 'aktif'
                        ? 'border-slate-200 bg-white'
                        : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-xs font-bold">
                          {m.id_user}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">{m.nama}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                            m.status === 'aktif'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {m.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-500 mt-1 tabular-nums">
                        PIN: <span className="font-mono font-bold text-slate-700">{m.pin}</span> &bull; Hari ini:{' '}
                        {m.jumlahTransaksi} trx ({formatKg(m.totalKg)} kg &bull;{' '}
                        {formatRupiah(m.totalRupiah)})
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleUserStatus(m.id_user)}
                      className={`min-h-12 px-4 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 border-2 transition-colors shrink-0 ${
                        m.status === 'aktif'
                          ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'border-emerald-300 bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                      {m.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan Kembali'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  LogOut,
  QrCode,
  CheckCircle2,
  Clock,
  Leaf,
  AlertCircle,
  Wallet,
  ReceiptText,
} from 'lucide-react';
import QrisModal from './QrisModal';
import {
  formatJam,
  formatRupiah,
  formatTanggalHariIni,
  parseRupiahInput,
} from '../data/mockData';

const QUICK_AMOUNTS = [5000, 10000, 20000, 50000];

export default function KasirSayuran({
  activeUser,
  todayTransactions,
  onSaveSayuranTransaction,
  onLogout,
}) {
  const [rawNominal, setRawNominal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showQrisModal, setShowQrisModal] = useState(false);
  const [lastSavedNotice, setLastSavedNotice] = useState(null);

  const tanggalHariIni = useMemo(() => formatTanggalHariIni(new Date()), []);
  const nominalValue = parseRupiahInput(rawNominal);

  const totalOmzetHariIni = useMemo(
    () => todayTransactions.reduce((sum, tx) => sum + Number(tx.total_bayar || 0), 0),
    [todayTransactions]
  );

  const handleNominalChange = (e) => {
    const num = parseRupiahInput(e.target.value);
    setRawNominal(num > 0 ? num.toLocaleString('id-ID') : '');
    if (errorMsg) setErrorMsg('');
  };

  const handleQuickNominal = (amount) => {
    setRawNominal(amount.toLocaleString('id-ID'));
    if (errorMsg) setErrorMsg('');
  };

  const handleOpenQris = () => {
    if (nominalValue <= 0) {
      setErrorMsg('Masukkan nominal pembayaran terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setShowQrisModal(true);
  };

  const handleConfirmPayment = async (finalAmount = nominalValue) => {
    const amountToSave = Math.round(Number(finalAmount) || 0);
    if (amountToSave <= 0) {
      setErrorMsg('Masukkan nominal pembayaran terlebih dahulu.');
      return;
    }

    setIsSaving(true);
    setErrorMsg('');
    try {
      const saved = await onSaveSayuranTransaction({
        total_bayar: amountToSave,
        catatan: catatan.trim(),
      });
      if (saved) {
        setLastSavedNotice(saved);
        setRawNominal('');
        setCatatan('');
        setShowQrisModal(false);
        setTimeout(() => setLastSavedNotice(null), 4000);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan transaksi QRIS.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] flex flex-col max-w-lg mx-auto">
      {/* Frosted Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-800 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Leaf className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-emerald-900 font-mono text-[11px] font-bold">
                  {activeUser.id_user}
                </span>
                <span className="text-[11px] font-medium text-slate-500 truncate">
                  {tanggalHariIni}
                </span>
              </div>
              <h1 className="text-base font-bold text-slate-900 truncate leading-tight mt-0.5">
                {activeUser.nama} &bull; Kasir QRIS
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Keluar / Ganti Akun"
            aria-label="Keluar atau ganti akun"
            className="min-h-11 min-w-11 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 flex items-center justify-center transition-colors shrink-0"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-4 pb-10">
        {/* Ringkasan Omzet QRIS Hari Ini */}
        <section className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Wallet className="w-4 h-4 text-emerald-800" />
              Total Omzet QRIS Hari Ini
            </div>
            <div className="text-2xl font-extrabold text-emerald-900 tabular-nums mt-0.5">
              {formatRupiah(totalOmzetHariIni)}
            </div>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-bold tabular-nums">
              {todayTransactions.length} transaksi
            </span>
          </div>
        </section>

        {/* Notifikasi Tersimpan */}
        {lastSavedNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div className="text-xs sm:text-sm font-semibold">
              Transaksi QRIS{' '}
              <span className="font-bold tabular-nums">
                {formatRupiah(lastSavedNotice.total_bayar)}
              </span>{' '}
              tersimpan sebagai LUNAS.
            </div>
          </div>
        )}

        {/* Form Input Nominal Pembayaran QRIS */}
        <section className="glass-card rounded-3xl p-5 space-y-4">
          <div>
            <label
              htmlFor="sayuran-nominal"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
            >
              Nominal Pembayaran (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                Rp
              </span>
              <input
                id="sayuran-nominal"
                type="text"
                inputMode="numeric"
                value={rawNominal}
                onChange={handleNominalChange}
                placeholder="0"
                className="w-full min-h-16 pl-12 pr-4 rounded-2xl border border-slate-200 bg-white text-right text-3xl font-extrabold text-slate-900 tabular-nums focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15 focus:outline-none transition-all"
              />
            </div>

            {/* Tombol Cepat Nominal */}
            <div className="grid grid-cols-4 gap-2 mt-3">
              {QUICK_AMOUNTS.map((amt) => {
                const isSelected = nominalValue === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleQuickNominal(amt)}
                    className={`min-h-11 rounded-xl text-xs font-bold tabular-nums border transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-emerald-800 border-emerald-800 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                    }`}
                  >
                    {amt.toLocaleString('id-ID')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Catatan Opsional */}
          <div>
            <label
              htmlFor="sayuran-catatan"
              className="block text-xs font-semibold text-slate-500 mb-1.5"
            >
              Catatan (Opsional)
            </label>
            <input
              id="sayuran-catatan"
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Sayur sop, cabai, tempe..."
              className="w-full min-h-12 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tombol Aksi Utama */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenQris}
              disabled={isSaving}
              className="w-full min-h-14 rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 transition-all"
            >
              <QrCode className="w-5 h-5" />
              Tampilkan QRIS
            </button>

            <button
              type="button"
              onClick={() => handleConfirmPayment(nominalValue)}
              disabled={isSaving || nominalValue <= 0}
              className="w-full min-h-13 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 active:scale-[0.99] disabled:opacity-50 text-emerald-900 font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              {isSaving ? 'Menyimpan...' : 'Pembayaran Diterima / Selesai'}
            </button>
          </div>
        </section>

        {/* Riwayat Singkat Hari Ini */}
        <section className="glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-emerald-800" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Riwayat QRIS Hari Ini
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {todayTransactions.length} item
            </span>
          </div>

          {todayTransactions.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-5 font-medium">
              Belum ada transaksi QRIS hari ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {todayTransactions.map((tx) => (
                <div
                  key={tx.id_transaksi}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {tx.id_transaksi}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                        QRIS &bull; LUNAS
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatJam(tx.timestamp)} WIB
                      </span>
                      {tx.catatan && (
                        <span className="truncate text-slate-600">&bull; {tx.catatan}</span>
                      )}
                    </div>
                  </div>
                  <div className="text-base font-extrabold text-emerald-900 tabular-nums shrink-0">
                    {formatRupiah(tx.total_bayar)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <QrisModal
        isOpen={showQrisModal}
        amount={nominalValue}
        title="Scan QRIS — Toko Sayuran"
        subtitle="Pastikan pembeli sudah memasukkan nominal yang sesuai"
        merchantLabel={`${activeUser.nama} (${activeUser.id_user})`}
        allowAdjust={true}
        isSaving={isSaving}
        onClose={() => setShowQrisModal(false)}
        onConfirm={(finalAmt) => handleConfirmPayment(finalAmt)}
      />
    </div>
  );
}

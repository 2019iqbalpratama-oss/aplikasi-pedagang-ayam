import { useMemo, useRef, useState } from 'react';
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
import BrandLogo from './BrandLogo';
import QrisModal from './QrisModal';
import {
  formatJam,
  formatRupiah,
  formatTanggalHariIni,
  isVoidTransaction,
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showQrisModal, setShowQrisModal] = useState(false);
  const [lastSavedNotice, setLastSavedNotice] = useState(null);
  const submitLockRef = useRef(false);

  const tanggalHariIni = useMemo(() => formatTanggalHariIni(new Date()), []);
  const nominalValue = parseRupiahInput(rawNominal);

  const activeTransactions = useMemo(
    () => todayTransactions.filter((tx) => !isVoidTransaction(tx)),
    [todayTransactions]
  );

  const totalOmzetHariIni = useMemo(
    () => activeTransactions.reduce((sum, tx) => sum + Number(tx.total_bayar || 0), 0),
    [activeTransactions]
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
    if (submitLockRef.current || isSubmitting) return;
    if (nominalValue <= 0) {
      setErrorMsg('Masukkan nominal pembayaran terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    setShowQrisModal(true);
  };

  const handleConfirmPayment = async (finalAmount = nominalValue) => {
    if (submitLockRef.current || isSubmitting) return;
    const amountToSave = Math.round(Number(finalAmount) || 0);
    if (amountToSave <= 0) {
      setErrorMsg('Masukkan nominal pembayaran terlebih dahulu.');
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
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
      // Pertahankan input nominal & catatan jika gagal / koneksi putus
      setShowQrisModal(false);
      setErrorMsg(
        err?.message ||
          'Gagal menyimpan transaksi QRIS karena gangguan koneksi. Input Anda tetap aman, silakan coba lagi.'
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0B0B0D] flex flex-col max-w-lg mx-auto">
      {/* Sticky Dark Glass Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="md" rounded="rounded-xl" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-[#E50914]">
                  Keuangan H.Komeng
                </span>
                <span className="text-zinc-600 text-[10px]">&bull;</span>
                <span className="text-[11px] font-medium text-[#A1A1AA] truncate">
                  {tanggalHariIni}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold">
                  <Leaf className="w-3 h-3" /> {activeUser.id_user}
                </span>
                <h1 className="text-base font-bold text-[#F5F5F5] truncate leading-tight">
                  {activeUser.nama} &bull; QRIS
                </h1>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            title="Keluar / Ganti Akun"
            aria-label="Keluar atau ganti akun"
            className="min-h-11 min-w-11 rounded-xl bg-zinc-900 border border-white/10 hover:border-[#E50914]/50 hover:text-[#E50914] text-zinc-400 flex items-center justify-center transition-colors shrink-0"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-4 pb-10">
        {/* Ringkasan Omzet QRIS Hari Ini */}
        <section className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A1A1AA]">
              <Wallet className="w-4 h-4 text-[#E50914]" />
              Total Omzet QRIS Hari Ini
            </div>
            <div className="text-2xl font-extrabold text-white tabular-nums mt-0.5">
              {formatRupiah(totalOmzetHariIni)}
            </div>
          </div>
          <div className="text-right">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold tabular-nums">
              {activeTransactions.length} transaksi
            </span>
          </div>
        </section>

        {/* Notifikasi Tersimpan */}
        {lastSavedNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/35 text-emerald-100 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-xs sm:text-sm font-semibold">
              Transaksi QRIS{' '}
              <span className="font-bold tabular-nums text-white">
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
              className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-2"
            >
              Nominal Pembayaran (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-zinc-500">
                Rp
              </span>
              <input
                id="sayuran-nominal"
                type="text"
                inputMode="numeric"
                value={rawNominal}
                onChange={handleNominalChange}
                placeholder="0"
                className="w-full min-h-16 pl-12 pr-4 rounded-2xl input-dark text-right text-3xl font-extrabold tabular-nums placeholder:text-zinc-600"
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
                    disabled={isSubmitting}
                    onClick={() => handleQuickNominal(amt)}
                    className={`min-h-11 rounded-xl text-xs font-bold tabular-nums border transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'bg-[#E50914] border-[#E50914] text-white shadow-[0_0_14px_rgba(229,9,20,0.35)]'
                        : 'bg-zinc-950/70 border-white/10 text-zinc-300 hover:border-white/25'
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
              className="block text-xs font-semibold text-[#A1A1AA] mb-1.5"
            >
              Catatan (Opsional)
            </label>
            <input
              id="sayuran-catatan"
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Sayur sop, cabai, tempe..."
              className="w-full min-h-12 px-3.5 rounded-xl input-dark text-sm font-medium placeholder:text-zinc-500"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-950/75 border border-[#E50914]/45 text-red-200 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#E50914] mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Tombol Aksi Utama */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleOpenQris}
              disabled={isSubmitting}
              className="w-full min-h-14 rounded-2xl btn-netflix active:scale-[0.99] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 transition-all"
            >
              <QrCode className="w-5 h-5" />
              {isSubmitting ? 'Menyimpan...' : 'Tampilkan QRIS'}
            </button>

            <button
              type="button"
              onClick={() => handleConfirmPayment(nominalValue)}
              disabled={isSubmitting || nominalValue <= 0}
              className="w-full min-h-13 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 active:scale-[0.99] disabled:opacity-45 text-emerald-200 font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              {isSubmitting ? 'Menyimpan...' : 'Pembayaran Diterima / Selesai'}
            </button>
          </div>
        </section>

        {/* Riwayat Singkat Hari Ini */}
        <section className="glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-[#E50914]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Riwayat QRIS Hari Ini
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#A1A1AA]">
              {todayTransactions.length} item
            </span>
          </div>

          {todayTransactions.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-5 font-medium">
              Belum ada transaksi QRIS hari ini.
            </p>
          ) : (
            <div className="divide-y divide-white/10">
              {todayTransactions.map((tx) => {
                const isVoid = isVoidTransaction(tx);
                return (
                  <div
                    key={tx.id_transaksi}
                    className={`py-2.5 flex items-center justify-between gap-3 ${
                      isVoid ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`font-mono text-xs font-semibold text-zinc-200 ${
                            isVoid ? 'line-through' : ''
                          }`}
                        >
                          {tx.id_transaksi}
                        </span>
                        {isVoid ? (
                          <span className="px-1.5 py-0.5 rounded bg-red-950/90 border border-red-500/40 text-red-300 text-[10px] font-bold">
                            VOID
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                            QRIS &bull; LUNAS
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#A1A1AA] mt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatJam(tx.timestamp)} WIB
                        </span>
                        {tx.catatan && (
                          <span className="truncate text-zinc-300">&bull; {tx.catatan}</span>
                        )}
                      </div>
                      {isVoid && tx.void_reason && (
                        <div className="text-[11px] text-red-300/90 mt-0.5">
                          Alasan: {tx.void_reason}
                        </div>
                      )}
                    </div>
                    <div
                      className={`text-base font-extrabold tabular-nums shrink-0 ${
                        isVoid ? 'line-through text-zinc-500' : 'text-white'
                      }`}
                    >
                      {formatRupiah(tx.total_bayar)}
                    </div>
                  </div>
                );
              })}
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
        isSaving={isSubmitting}
        onClose={() => !isSubmitting && setShowQrisModal(false)}
        onConfirm={(finalAmt) => handleConfirmPayment(finalAmt)}
      />
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  LogOut,
  History,
  Minus,
  Plus,
  RotateCcw,
  CheckCircle2,
  Banknote,
  QrCode,
  NotebookPen,
  MessageCircle,
  Scale,
  ShoppingBag,
  AlertCircle,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  calcSubtotal,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  kgToGrams,
  gramsToKg,
  stepKg,
  buildWhatsAppReceiptText,
} from '../data/mockData';

export default function KasirMobile({
  activeUser,
  items,
  todayTransactionCount,
  onSaveTransaction,
  onOpenHistory,
  onLogout,
}) {
  // Simpan teks mentah per item agar input desimal seperti "1." atau "0.5" nyaman diketik di HP
  const [weightInputs, setWeightInputs] = useState({});
  const [metodeBayar, setMetodeBayar] = useState('TUNAI');
  const [namaPembeli, setNamaPembeli] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSavedTx, setLastSavedTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const tanggalHariIni = useMemo(() => formatTanggalHariIni(new Date()), []);

  const computedRows = useMemo(() => {
    return items.map((item) => {
      const rawText = weightInputs[item.id_item] ?? '';
      const grams = kgToGrams(rawText);
      const beratKg = gramsToKg(grams);
      const subtotal = calcSubtotal(beratKg, item.harga_per_kg);
      return {
        ...item,
        rawText,
        grams,
        beratKg,
        subtotal,
      };
    });
  }, [items, weightInputs]);

  const { totalGrams, totalBayar, activeItemCount } = useMemo(() => {
    return computedRows.reduce(
      (acc, row) => {
        if (row.grams > 0) {
          acc.totalGrams += row.grams;
          acc.totalBayar += row.subtotal;
          acc.activeItemCount += 1;
        }
        return acc;
      },
      { totalGrams: 0, totalBayar: 0, activeItemCount: 0 }
    );
  }, [computedRows]);

  const totalBeratKg = gramsToKg(totalGrams);

  const handleWeightTextChange = (idItem, value) => {
    // Izinkan angka, titik, atau koma desimal (maks 1 pemisah desimal & 3 angka di belakang koma)
    const sanitized = value.replace(',', '.').replace(/[^0-9.]/g, '');
    const parts = sanitized.split('.');
    let clean = parts[0];
    if (parts.length > 1) {
      clean += '.' + parts.slice(1).join('').slice(0, 3);
    }
    setWeightInputs((prev) => ({ ...prev, [idItem]: clean }));
    if (errorMsg) setErrorMsg('');
  };

  const handleStepWeight = (idItem, deltaKg) => {
    const current = weightInputs[idItem] ?? '';
    const nextKg = stepKg(current, deltaKg);
    setWeightInputs((prev) => ({
      ...prev,
      [idItem]: nextKg === 0 ? '' : formatKg(nextKg),
    }));
    if (errorMsg) setErrorMsg('');
  };

  const handleResetAll = () => {
    setWeightInputs({});
    setMetodeBayar('TUNAI');
    setNamaPembeli('');
    setErrorMsg('');
  };

  const handleSimpan = async () => {
    if (isSaving) return;

    if (totalGrams <= 0) {
      setErrorMsg('Isi berat (kg) minimal 1 item ayam sebelum menyimpan.');
      return;
    }

    if (metodeBayar === 'BON/HUTANG' && !namaPembeli.trim()) {
      setErrorMsg('Masukkan nama pembeli untuk transaksi BON / HUTANG.');
      return;
    }

    const soldItems = computedRows
      .filter((row) => row.grams > 0)
      .map((row) => ({
        id_item: row.id_item,
        nama_item: row.nama_item,
        harga_per_kg: row.harga_per_kg,
        berat_kg: row.beratKg,
        subtotal: row.subtotal,
      }));

    setIsSaving(true);
    try {
      const saved = await onSaveTransaction({
        items: soldItems,
        total_berat_kg: totalBeratKg,
        total_bayar: totalBayar,
        metode_bayar: metodeBayar,
        nama_pembeli: metodeBayar === 'BON/HUTANG' ? namaPembeli.trim() : '',
      });

      if (saved) {
        setLastSavedTx(saved);
        handleResetAll();
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan transaksi. Coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareLastWhatsApp = () => {
    if (!lastSavedTx) return;
    const text = buildWhatsAppReceiptText(lastSavedTx, activeUser.nama);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const renderMethodIcon = (id) => {
    if (id === 'TUNAI') return <Banknote className="w-4 h-4 shrink-0" />;
    if (id === 'TRANSFER/QRIS') return <QrCode className="w-4 h-4 shrink-0" />;
    return <NotebookPen className="w-4 h-4 shrink-0" />;
  };

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col max-w-lg mx-auto shadow-xl bg-white/40">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-emerald-800 text-white px-4 pt-3 pb-3 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-950/60 text-emerald-200 font-mono text-xs font-extrabold tracking-wide">
                {activeUser.id_user}
              </span>
              <span className="text-emerald-200 text-xs font-medium truncate">
                {tanggalHariIni}
              </span>
            </div>
            <h1 className="text-lg font-extrabold leading-tight truncate mt-0.5">
              {activeUser.id_user} - {activeUser.nama}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="relative min-h-12 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-900 text-white font-bold text-xs flex items-center gap-1.5 transition-colors"
              title="Riwayat Hari Ini"
            >
              <History className="w-4 h-4" />
              <span>Riwayat</span>
              {todayTransactionCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold leading-none tabular-nums">
                  {todayTransactionCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-12 min-w-12 px-2.5 rounded-xl bg-emerald-950/50 hover:bg-rose-600 active:bg-rose-700 text-emerald-100 hover:text-white flex items-center justify-center transition-colors"
              title="Keluar / Ganti Akun"
              aria-label="Keluar atau ganti akun"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Banner Konfirmasi Transaksi Baru Tersimpan */}
      {lastSavedTx && (
        <div className="mx-3 mt-3 p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-500 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-extrabold text-emerald-950">
                  Transaksi Tersimpan! ({lastSavedTx.id_transaksi})
                </p>
                <p className="text-xs font-semibold text-emerald-800 mt-0.5 tabular-nums">
                  {formatKg(lastSavedTx.total_berat_kg)} kg &bull;{' '}
                  {formatRupiah(lastSavedTx.total_bayar)} ({lastSavedTx.metode_bayar})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastSavedTx(null)}
              className="text-xs font-bold text-emerald-700 px-2 py-1 rounded-lg hover:bg-emerald-100"
            >
              Tutup
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={handleShareLastWhatsApp}
              className="flex-1 min-h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              Kirim Struk ke WhatsApp
            </button>
            <button
              type="button"
              onClick={() => {
                setLastSavedTx(null);
                onOpenHistory();
              }}
              className="min-h-12 px-3.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-bold text-sm"
            >
              Riwayat
            </button>
          </div>
        </div>
      )}

      {/* Subheader Daftar Item */}
      <div className="px-4 pt-3 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-slate-600">
          <ShoppingBag className="w-4 h-4 text-emerald-700" />
          <span className="text-xs font-extrabold uppercase tracking-wider">
            Daftar Item Ayam (Input Kg)
          </span>
        </div>

        {activeItemCount > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 active:bg-rose-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ({activeItemCount})
          </button>
        )}
      </div>

      {/* Daftar Item Ayam (Format Baris Langsung — 1 Layar Ramah HP) */}
      <main className="flex-1 px-3 pb-64 space-y-2.5">
        {computedRows.map((row) => {
          const isFilled = row.grams > 0;
          return (
            <div
              key={row.id_item}
              className={`rounded-2xl p-3 border-2 transition-all ${
                isFilled
                  ? 'bg-emerald-50/90 border-emerald-500 shadow-sm'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {/* 1. Nama Item + Harga / kg di bawah namanya */}
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-extrabold text-slate-900 leading-snug">
                    {row.nama_item}
                  </h2>
                  <p className="text-xs font-bold text-emerald-700 mt-0.5 tabular-nums">
                    {formatRupiah(row.harga_per_kg)} / kg
                  </p>
                </div>

                {/* 3. Subtotal Harga Otomatis di sisi kanan */}
                <div className="text-right shrink-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Subtotal
                  </div>
                  <div
                    className={`text-base font-extrabold tabular-nums leading-tight ${
                      isFilled ? 'text-emerald-800' : 'text-slate-400'
                    }`}
                  >
                    {formatRupiah(row.subtotal)}
                  </div>
                </div>
              </div>

              {/* 2. Input Berat (kg) dengan tombol besar - / + (>= 48px) & ketik desimal */}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStepWeight(row.id_item, -0.5)}
                  disabled={!isFilled}
                  aria-label={`Kurangi 0.5 kg ${row.nama_item}`}
                  className="min-h-12 min-w-12 rounded-xl border-2 border-slate-300 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 disabled:opacity-40 text-slate-800 flex items-center justify-center font-extrabold transition-colors"
                >
                  <Minus className="w-5 h-5 stroke-[2.75]" />
                </button>

                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.rawText}
                    onChange={(e) => handleWeightTextChange(row.id_item, e.target.value)}
                    placeholder="0"
                    aria-label={`Berat kg ${row.nama_item}`}
                    className={`w-full min-h-12 pl-3 pr-10 rounded-xl border-2 text-center text-lg font-extrabold tabular-nums focus:outline-none ${
                      isFilled
                        ? 'border-emerald-500 bg-white text-emerald-950'
                        : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-emerald-600 focus:bg-white'
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-slate-500 pointer-events-none">
                    kg
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleStepWeight(row.id_item, 0.5)}
                  aria-label={`Tambah 0.5 kg ${row.nama_item}`}
                  className="min-h-12 min-w-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white flex items-center justify-center font-extrabold shadow-sm transition-colors"
                >
                  <Plus className="w-5 h-5 stroke-[2.75]" />
                </button>
              </div>
            </div>
          );
        })}
      </main>

      {/* Sticky Bottom Bar — Menempel di Bawah Layar */}
      <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 bg-white border-t-2 border-slate-200 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] px-3.5 pt-3 safe-bottom">
        {/* Ringkasan Total Berat & Total Bayar */}
        <div className="flex items-end justify-between gap-2 mb-2.5">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Scale className="w-3.5 h-3.5 text-emerald-700" />
              Total Berat
            </div>
            <div className="text-xl font-extrabold text-slate-900 tabular-nums leading-tight">
              {formatKg(totalBeratKg)} <span className="text-sm font-bold text-slate-500">kg</span>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Bayar
            </div>
            <div className="text-2xl font-black text-emerald-700 tabular-nums leading-tight">
              {formatRupiah(totalBayar)}
            </div>
          </div>
        </div>

        {/* Pilihan Metode Bayar (Tombol Besar >= 48px) */}
        <div className="grid grid-cols-3 gap-1.5 mb-2.5">
          {PAYMENT_METHODS.map((method) => {
            const active = metodeBayar === method.id;
            const activeColors =
              method.id === 'TUNAI'
                ? 'bg-emerald-700 border-emerald-700 text-white shadow-sm'
                : method.id === 'TRANSFER/QRIS'
                  ? 'bg-blue-700 border-blue-700 text-white shadow-sm'
                  : 'bg-amber-600 border-amber-600 text-white shadow-sm';

            return (
              <button
                key={method.id}
                type="button"
                onClick={() => {
                  setMetodeBayar(method.id);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`min-h-12 px-1.5 rounded-xl border-2 text-[11px] sm:text-xs font-extrabold flex flex-col sm:flex-row items-center justify-center gap-1 transition-all active:scale-[0.98] ${
                  active
                    ? activeColors
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {renderMethodIcon(method.id)}
                <span className="leading-none text-center">{method.label}</span>
              </button>
            );
          })}
        </div>

        {/* Input Nama Pembeli khusus BON/HUTANG */}
        {metodeBayar === 'BON/HUTANG' && (
          <div className="mb-2.5">
            <input
              type="text"
              value={namaPembeli}
              onChange={(e) => {
                setNamaPembeli(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Nama pembeli BON (wajib diisi, misal: Warung Bu Tini)"
              className="w-full min-h-12 px-3.5 rounded-xl border-2 border-amber-400 bg-amber-50/70 text-slate-900 font-bold text-sm placeholder:text-amber-700/70 focus:border-amber-600 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* Pesan Validasi */}
        {errorMsg && (
          <div className="mb-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tombol Hijau Besar SIMPAN TRANSAKSI */}
        <button
          type="button"
          onClick={handleSimpan}
          disabled={isSaving}
          className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white font-black text-base tracking-wide shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
        >
          <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          {isSaving ? 'MENYIMPAN...' : 'SIMPAN TRANSAKSI'}
        </button>
      </footer>
    </div>
  );
}

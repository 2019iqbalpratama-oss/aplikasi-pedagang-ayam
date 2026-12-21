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
  Tag,
} from 'lucide-react';
import QrisModal from './QrisModal';
import {
  PAYMENT_METHODS,
  calcGramsFromNominal,
  calcSubtotalFromGrams,
  formatGram,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  getEffectiveItemPrice,
  gramsToKg,
  kgToGrams,
  parseRupiahInput,
  stepKg,
  buildWhatsAppReceiptText,
} from '../data/mockData';

const QUICK_WEIGHTS_KG = [0.5, 1, 2];
const QUICK_GRAMS = [250, 500, 750];
const QUICK_NOMINALS = [10000, 15000, 20000, 50000];
const QUICK_PCS = [1, 2, 5, 10];

function defaultItemEntry(satuan) {
  if (satuan === 'pcs') {
    return { mode: 'pcs', pcsQty: 0 };
  }
  return {
    mode: 'berat', // 'berat' | 'seadanya' | 'nominal'
    seadanyaUnit: 'gram', // 'gram' | 'kg'
    beratText: '',
    seadanyaText: '',
    nominalText: '',
  };
}

export default function KasirMobile({
  activeUser,
  items,
  todayTransactionCount,
  onSaveTransaction,
  onOpenHistory,
  onLogout,
}) {
  const [entries, setEntries] = useState({});
  const [metodeBayar, setMetodeBayar] = useState('TUNAI');
  const [namaPembeli, setNamaPembeli] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastSavedTx, setLastSavedTx] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showQrisModal, setShowQrisModal] = useState(false);

  const tanggalHariIni = useMemo(() => formatTanggalHariIni(new Date()), []);

  // Harga aktif milik user (untuk ditampilkan jelas di header kasir)
  const activePriceSummary = useMemo(() => {
    const ayamItem = items.find((i) => i.id_item === 'ITM-AYAM') || items[0];
    const pcsItem = items.find((i) => (i.satuan || 'kg') === 'pcs');
    return {
      ayamPrice: ayamItem ? getEffectiveItemPrice(ayamItem, activeUser) : 0,
      isCustomAyam:
        activeUser.custom_price_per_kg !== null &&
        activeUser.custom_price_per_kg !== undefined,
      pcsItemName: pcsItem?.nama_item || 'Ati Ampela',
      pcsPrice: pcsItem ? getEffectiveItemPrice(pcsItem, activeUser) : 0,
      isCustomPcs:
        activeUser.custom_price_per_pcs !== null &&
        activeUser.custom_price_per_pcs !== undefined,
    };
  }, [items, activeUser]);

  const updateEntry = (idItem, satuan, updater) => {
    setEntries((prev) => {
      const current = prev[idItem] || defaultItemEntry(satuan);
      const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
      return { ...prev, [idItem]: next };
    });
    if (errorMsg) setErrorMsg('');
  };

  const computedRows = useMemo(() => {
    return items.map((item) => {
      const satuan = item.satuan || 'kg';
      const effectivePrice = getEffectiveItemPrice(item, activeUser);
      const entry = entries[item.id_item] || defaultItemEntry(satuan);

      if (satuan === 'pcs') {
        const qtyPcs = Math.max(0, Math.round(Number(entry.pcsQty) || 0));
        const subtotal = qtyPcs * effectivePrice;
        return {
          ...item,
          satuan,
          effectivePrice,
          isCustomPrice:
            activeUser.custom_price_per_pcs !== null &&
            activeUser.custom_price_per_pcs !== undefined,
          entry,
          grams: 0,
          beratKg: 0,
          qtyPcs,
          nominalAsli: null,
          subtotal,
          isFilled: qtyPcs > 0,
        };
      }

      const mode = entry.mode || 'berat';
      let grams = 0;
      let subtotal = 0;
      let nominalAsli = null;

      if (mode === 'nominal') {
        const nominal = parseRupiahInput(entry.nominalText);
        if (nominal > 0) {
          nominalAsli = nominal;
          grams = calcGramsFromNominal(nominal, effectivePrice);
          subtotal = nominal; // Gunakan nominal Rupiah asli sebagai total tagihan
        }
      } else if (mode === 'seadanya') {
        if (entry.seadanyaUnit === 'gram') {
          grams = parseRupiahInput(entry.seadanyaText);
        } else {
          grams = kgToGrams(entry.seadanyaText);
        }
        subtotal = calcSubtotalFromGrams(grams, effectivePrice);
      } else {
        grams = kgToGrams(entry.beratText);
        subtotal = calcSubtotalFromGrams(grams, effectivePrice);
      }

      const beratKg = gramsToKg(grams);
      const isFilled = mode === 'nominal' ? (nominalAsli || 0) > 0 : grams > 0;

      return {
        ...item,
        satuan,
        effectivePrice,
        isCustomPrice:
          item.id_item === 'ITM-AYAM' &&
          activeUser.custom_price_per_kg !== null &&
          activeUser.custom_price_per_kg !== undefined,
        entry,
        grams,
        beratKg,
        qtyPcs: 0,
        nominalAsli,
        subtotal,
        isFilled,
      };
    });
  }, [items, entries, activeUser]);

  const { totalGrams, totalPcs, totalBayar, activeItemCount } = useMemo(() => {
    return computedRows.reduce(
      (acc, row) => {
        if (row.isFilled) {
          acc.totalGrams += row.grams;
          acc.totalPcs += row.qtyPcs;
          acc.totalBayar += row.subtotal;
          acc.activeItemCount += 1;
        }
        return acc;
      },
      { totalGrams: 0, totalPcs: 0, totalBayar: 0, activeItemCount: 0 }
    );
  }, [computedRows]);

  const totalBeratKg = gramsToKg(totalGrams);

  const sanitizeDecimalKg = (value) => {
    const sanitized = value.replace(',', '.').replace(/[^0-9.]/g, '');
    const parts = sanitized.split('.');
    let clean = parts[0];
    if (parts.length > 1) {
      clean += '.' + parts.slice(1).join('').slice(0, 3);
    }
    return clean;
  };

  const handleModeChange = (idItem, nextMode) => {
    updateEntry(idItem, 'kg', (curr) => {
      if (curr.mode === nextMode) return curr;
      return {
        ...curr,
        mode: nextMode,
      };
    });
  };

  const handleToggleSeadanyaUnit = (idItem, targetUnit) => {
    updateEntry(idItem, 'kg', (curr) => {
      if (curr.seadanyaUnit === targetUnit) return curr;
      // Konversi nilai yang sudah diketik agar tidak hilang saat toggle gram <-> kg
      let convertedText = '';
      if (targetUnit === 'kg') {
        const g = parseRupiahInput(curr.seadanyaText);
        convertedText = g > 0 ? formatKg(gramsToKg(g)) : '';
      } else {
        const g = kgToGrams(curr.seadanyaText);
        convertedText = g > 0 ? String(g) : '';
      }
      return {
        ...curr,
        seadanyaUnit: targetUnit,
        seadanyaText: convertedText,
      };
    });
  };

  const handleStepWeightKg = (idItem, deltaKg) => {
    updateEntry(idItem, 'kg', (curr) => {
      const nextKg = stepKg(curr.beratText, deltaKg);
      return {
        ...curr,
        mode: 'berat',
        beratText: nextKg === 0 ? '' : formatKg(nextKg),
      };
    });
  };

  const handleStepPcs = (idItem, delta) => {
    updateEntry(idItem, 'pcs', (curr) => ({
      ...curr,
      mode: 'pcs',
      pcsQty: Math.max(0, (Number(curr.pcsQty) || 0) + delta),
    }));
  };

  const handleResetAll = () => {
    setEntries({});
    setMetodeBayar('TUNAI');
    setNamaPembeli('');
    setErrorMsg('');
  };

  const buildSoldItems = () =>
    computedRows
      .filter((row) => row.isFilled)
      .map((row) => ({
        id_item: row.id_item,
        nama_item: row.nama_item,
        satuan: row.satuan,
        harga_per_kg: row.effectivePrice,
        berat_kg: row.beratKg,
        berat_gram: row.grams,
        qty_pcs: row.qtyPcs,
        input_mode: row.satuan === 'pcs' ? 'pcs' : row.entry.mode || 'berat',
        nominal_asli: row.nominalAsli,
        subtotal: row.subtotal,
      }));

  const executeSave = async (overrideTotalBayar = null) => {
    if (isSaving) return;
    const soldItems = buildSoldItems();
    if (soldItems.length === 0) {
      setErrorMsg('Isi minimal 1 item ayam sebelum menyimpan.');
      return;
    }

    const finalTotal =
      overrideTotalBayar && overrideTotalBayar > 0 ? overrideTotalBayar : totalBayar;

    setIsSaving(true);
    try {
      const saved = await onSaveTransaction({
        item_type: 'ayam',
        items: soldItems,
        total_berat_kg: totalBeratKg,
        total_pcs: totalPcs,
        total_bayar: finalTotal,
        final_total_bayar: metodeBayar === 'QRIS' ? finalTotal : undefined,
        metode_bayar: metodeBayar,
        nama_pembeli: metodeBayar === 'BON/HUTANG' ? namaPembeli.trim() : '',
      });

      if (saved) {
        setLastSavedTx(saved);
        setShowQrisModal(false);
        handleResetAll();
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal menyimpan transaksi. Coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrimaryCheckout = () => {
    if (activeItemCount === 0 || totalBayar <= 0) {
      setErrorMsg('Isi berat, nominal, atau jumlah pcs minimal 1 item terlebih dahulu.');
      return;
    }

    if (metodeBayar === 'BON/HUTANG' && !namaPembeli.trim()) {
      setErrorMsg('Masukkan nama pembeli untuk transaksi BON / HUTANG.');
      return;
    }

    setErrorMsg('');

    if (metodeBayar === 'QRIS') {
      setShowQrisModal(true);
      return;
    }

    executeSave();
  };

  const handleShareLastWhatsApp = () => {
    if (!lastSavedTx) return;
    const text = buildWhatsAppReceiptText(lastSavedTx, activeUser.nama);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const renderMethodIcon = (id) => {
    if (id === 'TUNAI') return <Banknote className="w-4 h-4 shrink-0" />;
    if (id === 'QRIS') return <QrCode className="w-4 h-4 shrink-0" />;
    return <NotebookPen className="w-4 h-4 shrink-0" />;
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] flex flex-col max-w-lg mx-auto">
      {/* Frosted Sticky Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 pt-3 pb-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-800 text-white font-mono text-[11px] font-bold tracking-wide">
                {activeUser.id_user}
              </span>
              <span className="text-slate-500 text-xs font-medium truncate">
                {tanggalHariIni}
              </span>
            </div>
            <h1 className="text-lg font-extrabold text-slate-900 leading-tight truncate mt-0.5">
              {activeUser.nama}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-11 px-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
              title="Riwayat Hari Ini"
            >
              <History className="w-4 h-4 text-emerald-800" />
              <span>Riwayat</span>
              {todayTransactionCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-800 text-white text-[11px] font-bold leading-none tabular-nums">
                  {todayTransactionCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-11 min-w-11 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 flex items-center justify-center transition-colors"
              title="Keluar / Ganti Akun"
              aria-label="Keluar atau ganti akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Info Harga Aktif User (Khusus vs Global) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50/90 border border-emerald-200/70 text-emerald-950 font-semibold tabular-nums">
            <Tag className="w-3.5 h-3.5 text-emerald-700" />
            <span>Ayam: {formatRupiah(activePriceSummary.ayamPrice)}/kg</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                activePriceSummary.isCustomAyam
                  ? 'bg-emerald-800 text-white'
                  : 'bg-white text-emerald-800 border border-emerald-200'
              }`}
            >
              {activePriceSummary.isCustomAyam ? 'Khusus' : 'Global'}
            </span>
          </div>

          {activePriceSummary.pcsPrice > 0 && (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 text-slate-700 font-semibold tabular-nums">
              <span>
                {activePriceSummary.pcsItemName}: {formatRupiah(activePriceSummary.pcsPrice)}/pcs
              </span>
              {activePriceSummary.isCustomPcs && (
                <span className="px-1 rounded bg-emerald-800 text-white text-[10px] font-bold">
                  Khusus
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Banner Konfirmasi Transaksi Baru Tersimpan */}
      {lastSavedTx && (
        <div className="mx-3.5 mt-3 p-3.5 rounded-2xl bg-emerald-50/90 border border-emerald-200 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Transaksi Tersimpan &bull; {lastSavedTx.id_transaksi}
                </p>
                <p className="text-xs font-semibold text-emerald-800 mt-0.5 tabular-nums">
                  {Number(lastSavedTx.total_berat_kg) > 0 &&
                    `${formatKg(lastSavedTx.total_berat_kg)} kg • `}
                  {Number(lastSavedTx.total_pcs) > 0 && `${lastSavedTx.total_pcs} pcs • `}
                  {formatRupiah(lastSavedTx.total_bayar)} ({lastSavedTx.metode_bayar})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastSavedTx(null)}
              className="text-xs font-semibold text-emerald-700 px-2 py-1 rounded-lg hover:bg-emerald-100"
            >
              Tutup
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={handleShareLastWhatsApp}
              className="flex-1 min-h-11 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Kirim Struk WA
            </button>
            <button
              type="button"
              onClick={() => {
                setLastSavedTx(null);
                onOpenHistory();
              }}
              className="min-h-11 px-3.5 rounded-xl bg-white border border-emerald-200 text-emerald-900 font-semibold text-xs sm:text-sm"
            >
              Riwayat
            </button>
          </div>
        </div>
      )}

      {/* Subheader Daftar Item */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-slate-500">
          <ShoppingBag className="w-4 h-4 text-emerald-800" />
          <span className="text-[11px] font-bold uppercase tracking-wider">
            Daftar Produk ({items.length})
          </span>
        </div>

        {activeItemCount > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 active:bg-rose-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ({activeItemCount})
          </button>
        )}
      </div>

      {/* Daftar Produk (Clean Glossy Cards) */}
      <main className="flex-1 px-3.5 pb-72 space-y-3">
        {computedRows.map((row) => {
          const isPcs = row.satuan === 'pcs';
          const activeMode = row.entry.mode || (isPcs ? 'pcs' : 'berat');

          return (
            <div
              key={row.id_item}
              className={`glass-card rounded-2xl p-3.5 transition-all ${
                row.isFilled ? 'ring-2 ring-emerald-700/60 bg-white' : ''
              }`}
            >
              {/* Header Baris Produk */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-[15px] font-bold text-slate-900 leading-snug">
                      {row.nama_item}
                    </h2>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        isPcs
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {row.satuan}
                    </span>
                    {row.isCustomPrice && (
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-800 text-white text-[10px] font-semibold">
                        Harga Khusus
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-emerald-800 mt-0.5 tabular-nums">
                    {formatRupiah(row.effectivePrice)} / {row.satuan}
                  </p>
                </div>

                {/* Subtotal */}
                <div className="text-right shrink-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Subtotal
                  </div>
                  <div
                    className={`text-base font-extrabold tabular-nums leading-tight ${
                      row.isFilled ? 'text-emerald-900' : 'text-slate-300'
                    }`}
                  >
                    {formatRupiah(row.subtotal)}
                  </div>
                </div>
              </div>

              {/* ============================================================
                  KONTROL INPUT PCS (Khusus Ati Ampela / produk bersatuan pcs)
                 ============================================================ */}
              {isPcs ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStepPcs(row.id_item, -1)}
                      disabled={row.qtyPcs <= 0}
                      aria-label={`Kurangi 1 pcs ${row.nama_item}`}
                      className="min-h-12 min-w-12 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-800 flex items-center justify-center transition-colors"
                    >
                      <Minus className="w-5 h-5" />
                    </button>

                    <div className="relative flex-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={row.qtyPcs > 0 ? String(row.qtyPcs) : ''}
                        onChange={(e) => {
                          const qty = parseRupiahInput(e.target.value);
                          updateEntry(row.id_item, 'pcs', { mode: 'pcs', pcsQty: qty });
                        }}
                        placeholder="0"
                        aria-label={`Jumlah pcs ${row.nama_item}`}
                        className="w-full min-h-12 pl-3 pr-12 rounded-xl border border-slate-200 bg-white text-center text-lg font-extrabold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                        pcs
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStepPcs(row.id_item, 1)}
                      aria-label={`Tambah 1 pcs ${row.nama_item}`}
                      className="min-h-12 min-w-12 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white flex items-center justify-center shadow-2xs transition-colors"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Pilihan Cepat Pcs */}
                  <div className="flex items-center gap-1.5">
                    {QUICK_PCS.map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() =>
                          updateEntry(row.id_item, 'pcs', { mode: 'pcs', pcsQty: qty })
                        }
                        className={`flex-1 min-h-9 rounded-lg text-xs font-bold tabular-nums border transition-colors ${
                          row.qtyPcs === qty
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                            : 'bg-slate-50/80 border-slate-200/80 text-slate-600 hover:bg-white'
                        }`}
                      >
                        {qty} pcs
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* ============================================================
                   KONTROL INPUT KG: Tab [Cepat] [Beli Seadanya] [Nominal (Rp)]
                   ============================================================ */
                <div className="mt-3 space-y-2.5">
                  {/* Segmented Mode Switcher */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/90 border border-slate-200/60">
                    {[
                      { id: 'berat', label: 'Berat Cepat' },
                      { id: 'seadanya', label: 'Beli Seadanya' },
                      { id: 'nominal', label: 'Nominal (Rp)' },
                    ].map((tab) => {
                      const active = activeMode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleModeChange(row.id_item, tab.id)}
                          className={`min-h-9 px-1.5 rounded-lg text-[11px] font-bold transition-all ${
                            active
                              ? 'bg-white text-emerald-900 shadow-xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* MODE 1: BERAT CEPAT (kg +/- 0.5 & quick chips) */}
                  {activeMode === 'berat' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStepWeightKg(row.id_item, -0.5)}
                          disabled={!row.isFilled}
                          aria-label={`Kurangi 0.5 kg ${row.nama_item}`}
                          className="min-h-12 min-w-12 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 text-slate-800 flex items-center justify-center transition-colors"
                        >
                          <Minus className="w-5 h-5" />
                        </button>

                        <div className="relative flex-1">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.entry.beratText}
                            onChange={(e) =>
                              updateEntry(row.id_item, 'kg', {
                                mode: 'berat',
                                beratText: sanitizeDecimalKg(e.target.value),
                              })
                            }
                            placeholder="0"
                            aria-label={`Berat kg ${row.nama_item}`}
                            className="w-full min-h-12 pl-3 pr-10 rounded-xl border border-slate-200 bg-white text-center text-lg font-extrabold text-slate-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                            kg
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStepWeightKg(row.id_item, 0.5)}
                          aria-label={`Tambah 0.5 kg ${row.nama_item}`}
                          className="min-h-12 min-w-12 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white flex items-center justify-center shadow-2xs transition-colors"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {QUICK_WEIGHTS_KG.map((kgVal) => (
                          <button
                            key={kgVal}
                            type="button"
                            onClick={() =>
                              updateEntry(row.id_item, 'kg', {
                                mode: 'berat',
                                beratText: formatKg(kgVal),
                              })
                            }
                            className={`flex-1 min-h-9 rounded-lg text-xs font-bold tabular-nums border transition-colors ${
                              row.beratKg === kgVal
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                : 'bg-slate-50/80 border-slate-200/80 text-slate-600 hover:bg-white'
                            }`}
                          >
                            {kgVal} kg
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MODE 2: BELI SEADANYA (Input Gram Acak <-> Desimal Kg) */}
                  {activeMode === 'seadanya' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="text"
                            inputMode={row.entry.seadanyaUnit === 'gram' ? 'numeric' : 'decimal'}
                            value={row.entry.seadanyaText}
                            onChange={(e) => {
                              const nextVal =
                                row.entry.seadanyaUnit === 'gram'
                                  ? e.target.value.replace(/\D/g, '').slice(0, 6)
                                  : sanitizeDecimalKg(e.target.value);
                              updateEntry(row.id_item, 'kg', {
                                mode: 'seadanya',
                                seadanyaText: nextVal,
                              });
                            }}
                            placeholder={
                              row.entry.seadanyaUnit === 'gram'
                                ? 'Misal: 350, 720, 1450'
                                : 'Misal: 0.35, 1.45'
                            }
                            aria-label={`Berat seadanya ${row.nama_item}`}
                            className="w-full min-h-12 pl-3.5 pr-14 rounded-xl border border-slate-200 bg-white text-lg font-extrabold text-slate-900 tabular-nums placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-800 pointer-events-none">
                            {row.entry.seadanyaUnit}
                          </span>
                        </div>

                        {/* Toggle Satuan gram <-> kg */}
                        <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSeadanyaUnit(row.id_item, 'gram')}
                            className={`min-h-10 px-2.5 rounded-lg text-xs font-bold transition-all ${
                              row.entry.seadanyaUnit === 'gram'
                                ? 'bg-emerald-800 text-white shadow-2xs'
                                : 'text-slate-600'
                            }`}
                          >
                            gram
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSeadanyaUnit(row.id_item, 'kg')}
                            className={`min-h-10 px-2.5 rounded-lg text-xs font-bold transition-all ${
                              row.entry.seadanyaUnit === 'kg'
                                ? 'bg-emerald-800 text-white shadow-2xs'
                                : 'text-slate-600'
                            }`}
                          >
                            kg
                          </button>
                        </div>
                      </div>

                      {/* Quick Gram Chips + Konversi Real-Time */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {QUICK_GRAMS.map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                updateEntry(row.id_item, 'kg', {
                                  mode: 'seadanya',
                                  seadanyaUnit: 'gram',
                                  seadanyaText: String(g),
                                })
                              }
                              className={`min-h-8 px-2.5 rounded-lg text-[11px] font-bold tabular-nums border transition-colors ${
                                row.grams === g
                                  ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                              }`}
                            >
                              {g} g
                            </button>
                          ))}
                        </div>

                        {row.grams > 0 && (
                          <span className="text-[11px] font-semibold text-emerald-800 tabular-nums shrink-0">
                            {formatGram(row.grams)} = {formatKg(row.beratKg)} kg
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODE 3: INPUT NOMINAL RUPIAH ("Beli Pakai Uang") */}
                  {activeMode === 'nominal' && (
                    <div className="space-y-2">
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                          Rp
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={row.entry.nominalText}
                          onChange={(e) => {
                            const num = parseRupiahInput(e.target.value);
                            updateEntry(row.id_item, 'kg', {
                              mode: 'nominal',
                              nominalText: num > 0 ? num.toLocaleString('id-ID') : '',
                            });
                          }}
                          placeholder="Ketik nominal, misal 15.000"
                          aria-label={`Nominal Rupiah ${row.nama_item}`}
                          className="w-full min-h-12 pl-11 pr-4 rounded-xl border border-slate-200 bg-white text-right text-lg font-extrabold text-slate-900 tabular-nums placeholder:text-xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {QUICK_NOMINALS.map((nom) => (
                          <button
                            key={nom}
                            type="button"
                            onClick={() =>
                              updateEntry(row.id_item, 'kg', {
                                mode: 'nominal',
                                nominalText: nom.toLocaleString('id-ID'),
                              })
                            }
                            className={`min-h-9 rounded-lg text-[11px] font-bold tabular-nums border transition-colors ${
                              row.nominalAsli === nom
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-white'
                            }`}
                          >
                            {nom.toLocaleString('id-ID')}
                          </button>
                        ))}
                      </div>

                      {row.nominalAsli > 0 && (
                        <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-between text-xs">
                          <span className="font-semibold text-emerald-900">Estimasi Berat:</span>
                          <span className="font-extrabold text-emerald-900 tabular-nums">
                            &asymp; {formatGram(row.grams)} ({formatKg(row.beratKg)} kg)
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </main>

      {/* Frosted Sticky Bottom Bar */}
      <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 glass-bar border-t px-4 pt-3 safe-bottom">
        {/* Ringkasan Total Berat/Pcs & Total Bayar */}
        <div className="flex items-end justify-between gap-2 mb-2.5">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <Scale className="w-3.5 h-3.5 text-emerald-800" />
              Total Belanja
            </div>
            <div className="text-base sm:text-lg font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5">
              {totalGrams > 0 && (
                <span>
                  {formatKg(totalBeratKg)}{' '}
                  <span className="text-xs font-semibold text-slate-500">kg</span>
                </span>
              )}
              {totalGrams > 0 && totalPcs > 0 && (
                <span className="text-slate-300 mx-1.5">&bull;</span>
              )}
              {totalPcs > 0 && (
                <span>
                  {totalPcs} <span className="text-xs font-semibold text-slate-500">pcs</span>
                </span>
              )}
              {totalGrams === 0 && totalPcs === 0 && (
                <span className="text-slate-400">0 kg</span>
              )}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Bayar
            </div>
            <div className="text-2xl font-extrabold text-emerald-900 tabular-nums leading-tight">
              {formatRupiah(totalBayar)}
            </div>
          </div>
        </div>

        {/* Pilihan Metode Bayar: Tunai | QRIS | Bon/Hutang */}
        <div className="grid grid-cols-3 gap-1.5 mb-2.5">
          {PAYMENT_METHODS.map((method) => {
            const active = metodeBayar === method.id;
            const activeStyle =
              method.id === 'BON/HUTANG'
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-emerald-800 border-emerald-800 text-white';

            return (
              <button
                key={method.id}
                type="button"
                onClick={() => {
                  setMetodeBayar(method.id);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`min-h-11 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                  active
                    ? activeStyle
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                {renderMethodIcon(method.id)}
                <span>{method.label}</span>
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
              className="w-full min-h-11 px-3.5 rounded-xl border border-amber-300 bg-amber-50/60 text-slate-900 font-semibold text-sm placeholder:text-amber-700/60 focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* Pesan Validasi */}
        {errorMsg && (
          <div className="mb-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tombol Utama */}
        <button
          type="button"
          onClick={handlePrimaryCheckout}
          disabled={isSaving}
          className="w-full min-h-14 rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base tracking-wide shadow-sm flex items-center justify-center gap-2 transition-all"
        >
          {metodeBayar === 'QRIS' ? (
            <>
              <QrCode className="w-5 h-5" />
              {isSaving ? 'Menyimpan...' : 'Tampilkan QRIS & Bayar'}
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              {isSaving ? 'Menyimpan...' : 'Simpan Transaksi'}
            </>
          )}
        </button>
      </footer>

      {/* Modal Pembayaran QRIS */}
      <QrisModal
        isOpen={showQrisModal}
        amount={totalBayar}
        title="Pembayaran QRIS"
        subtitle="Scan QRIS lalu konfirmasi setelah pembayaran masuk"
        merchantLabel={`${activeUser.nama} (${activeUser.id_user})`}
        allowAdjust={true}
        isSaving={isSaving}
        onClose={() => setShowQrisModal(false)}
        onConfirm={(finalAmt) => executeSave(finalAmt)}
      />
    </div>
  );
}

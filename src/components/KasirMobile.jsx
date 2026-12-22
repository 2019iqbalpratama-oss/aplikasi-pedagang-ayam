import { useMemo, useRef, useState } from 'react';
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
import BrandLogo from './BrandLogo';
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
    mode: 'berat',
    seadanyaUnit: 'gram',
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showQrisModal, setShowQrisModal] = useState(false);
  const submitLockRef = useRef(false);

  const tanggalHariIni = useMemo(() => formatTanggalHariIni(new Date()), []);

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
          subtotal = nominal;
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
      return { ...curr, mode: nextMode };
    });
  };

  const handleToggleSeadanyaUnit = (idItem, targetUnit) => {
    updateEntry(idItem, 'kg', (curr) => {
      if (curr.seadanyaUnit === targetUnit) return curr;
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
    if (submitLockRef.current || isSubmitting) return;
    const soldItems = buildSoldItems();
    if (soldItems.length === 0) {
      setErrorMsg('Isi minimal 1 item ayam sebelum menyimpan.');
      return;
    }

    const finalTotal =
      overrideTotalBayar && overrideTotalBayar > 0 ? overrideTotalBayar : totalBayar;

    submitLockRef.current = true;
    setIsSubmitting(true);
    setErrorMsg('');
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
      // Pertahankan seluruh input kasir saat gagal simpan / koneksi terputus
      setShowQrisModal(false);
      setErrorMsg(
        err?.message ||
          'Gagal menyimpan transaksi karena gangguan koneksi. Data ketikan Anda tetap aman, silakan coba lagi.'
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePrimaryCheckout = () => {
    if (submitLockRef.current || isSubmitting) return;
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
    <div className="min-h-dvh bg-[#0B0B0D] flex flex-col max-w-lg mx-auto">
      {/* Sticky Dark Glass Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 pt-3 pb-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="md" rounded="rounded-xl" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-extrabold tracking-wide text-[#E50914] truncate">
                  Keuangan H.Komeng
                </span>
                <span className="text-zinc-600 text-[10px]">&bull;</span>
                <span className="text-[#A1A1AA] text-[11px] font-medium truncate">
                  {tanggalHariIni}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-block px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 font-mono text-[10px] font-bold">
                  {activeUser.id_user}
                </span>
                <h1 className="text-base font-extrabold text-[#F5F5F5] leading-tight truncate">
                  {activeUser.nama}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-11 px-3 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-white/25 text-[#F5F5F5] font-bold text-xs flex items-center gap-1.5 transition-colors"
              title="Riwayat Hari Ini"
            >
              <History className="w-4 h-4 text-[#E50914]" />
              <span>Riwayat</span>
              {todayTransactionCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#E50914] text-white text-[10px] font-bold leading-none tabular-nums">
                  {todayTransactionCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-11 min-w-11 rounded-xl bg-zinc-900/90 border border-white/10 hover:border-[#E50914]/50 hover:text-[#E50914] text-zinc-400 flex items-center justify-center transition-colors"
              title="Keluar / Ganti Akun"
              aria-label="Keluar atau ganti akun"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Info Harga Aktif User (Khusus vs Global) */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-white/10 text-zinc-200 font-semibold tabular-nums">
            <Tag className="w-3.5 h-3.5 text-[#E50914]" />
            <span>Ayam: {formatRupiah(activePriceSummary.ayamPrice)}/kg</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                activePriceSummary.isCustomAyam
                  ? 'bg-[#E50914] text-white'
                  : 'bg-white/10 text-zinc-300'
              }`}
            >
              {activePriceSummary.isCustomAyam ? 'Khusus' : 'Global'}
            </span>
          </div>

          {activePriceSummary.pcsPrice > 0 && (
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-white/10 text-zinc-300 font-semibold tabular-nums">
              <span>
                {activePriceSummary.pcsItemName}: {formatRupiah(activePriceSummary.pcsPrice)}/pcs
              </span>
              {activePriceSummary.isCustomPcs && (
                <span className="px-1 rounded bg-[#E50914] text-white text-[10px] font-bold">
                  Khusus
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Banner Konfirmasi Transaksi Baru Tersimpan */}
      {lastSavedTx && (
        <div className="mx-3.5 mt-3 p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/35 backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-100">
                  Transaksi Tersimpan &bull; {lastSavedTx.id_transaksi}
                </p>
                <p className="text-xs font-semibold text-emerald-300/90 mt-0.5 tabular-nums">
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
              className="text-xs font-semibold text-emerald-300 px-2 py-1 rounded-lg hover:bg-emerald-500/10"
            >
              Tutup
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={handleShareLastWhatsApp}
              className="flex-1 min-h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5"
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
              className="min-h-11 px-3.5 rounded-xl bg-white/10 border border-white/15 text-zinc-100 font-semibold text-xs sm:text-sm"
            >
              Riwayat
            </button>
          </div>
        </div>
      )}

      {/* Subheader Daftar Item */}
      <div className="px-4 pt-3.5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[#A1A1AA]">
          <ShoppingBag className="w-4 h-4 text-[#E50914]" />
          <span className="text-[11px] font-bold uppercase tracking-wider">
            Daftar Produk ({items.length})
          </span>
        </div>

        {activeItemCount > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            disabled={isSubmitting}
            className="text-xs font-semibold text-red-400 hover:text-red-300 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E50914]/10 border border-[#E50914]/25"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset ({activeItemCount})
          </button>
        )}
      </div>

      {/* Daftar Produk (Glossy Dark Glass Cards) */}
      <main className="flex-1 px-3.5 pb-72 space-y-3">
        {computedRows.map((row) => {
          const isPcs = row.satuan === 'pcs';
          const activeMode = row.entry.mode || (isPcs ? 'pcs' : 'berat');

          return (
            <div
              key={row.id_item}
              className={`glass-card rounded-2xl p-3.5 transition-all ${
                row.isFilled
                  ? 'border-[#E50914]/70 shadow-[0_0_24px_rgba(229,9,20,0.18)]'
                  : ''
              }`}
            >
              {/* Header Baris Produk */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-[15px] font-bold text-[#F5F5F5] leading-snug">
                      {row.nama_item}
                    </h2>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        isPcs
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/10 text-zinc-400'
                      }`}
                    >
                      {row.satuan}
                    </span>
                    {row.isCustomPrice && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#E50914]/20 border border-[#E50914]/40 text-red-200 text-[10px] font-semibold">
                        Harga Khusus
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#A1A1AA] mt-0.5 tabular-nums">
                    {formatRupiah(row.effectivePrice)} / {row.satuan}
                  </p>
                </div>

                {/* Subtotal */}
                <div className="text-right shrink-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Subtotal
                  </div>
                  <div
                    className={`text-base font-extrabold tabular-nums leading-tight ${
                      row.isFilled ? 'text-white' : 'text-zinc-600'
                    }`}
                  >
                    {formatRupiah(row.subtotal)}
                  </div>
                </div>
              </div>

              {/* KONTROL INPUT PCS (Ati Ampela) */}
              {isPcs ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStepPcs(row.id_item, -1)}
                      disabled={row.qtyPcs <= 0 || isSubmitting}
                      aria-label={`Kurangi 1 pcs ${row.nama_item}`}
                      className="min-h-12 min-w-12 rounded-xl border border-white/10 bg-zinc-950/80 hover:bg-white/10 disabled:opacity-35 text-zinc-200 flex items-center justify-center transition-colors"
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
                        className="w-full min-h-12 pl-3 pr-12 rounded-xl input-dark text-center text-lg font-extrabold tabular-nums placeholder:text-zinc-600"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500 pointer-events-none">
                        pcs
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStepPcs(row.id_item, 1)}
                      disabled={isSubmitting}
                      aria-label={`Tambah 1 pcs ${row.nama_item}`}
                      className="min-h-12 min-w-12 rounded-xl bg-[#E50914] hover:bg-[#B81D24] text-white flex items-center justify-center shadow-[0_0_14px_rgba(229,9,20,0.3)] transition-colors"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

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
                            ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                            : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {qty} pcs
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* KONTROL INPUT KG: [Berat Cepat] [Beli Seadanya] [Nominal (Rp)] */
                <div className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-950/90 border border-white/10">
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
                              ? 'bg-[#E50914] text-white shadow-[0_0_12px_rgba(229,9,20,0.35)]'
                              : 'text-[#A1A1AA] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* MODE 1: BERAT CEPAT */}
                  {activeMode === 'berat' && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStepWeightKg(row.id_item, -0.5)}
                          disabled={!row.isFilled || isSubmitting}
                          aria-label={`Kurangi 0.5 kg ${row.nama_item}`}
                          className="min-h-12 min-w-12 rounded-xl border border-white/10 bg-zinc-950/80 hover:bg-white/10 disabled:opacity-35 text-zinc-200 flex items-center justify-center transition-colors"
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
                            className="w-full min-h-12 pl-3 pr-10 rounded-xl input-dark text-center text-lg font-extrabold tabular-nums placeholder:text-zinc-600"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500 pointer-events-none">
                            kg
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStepWeightKg(row.id_item, 0.5)}
                          disabled={isSubmitting}
                          aria-label={`Tambah 0.5 kg ${row.nama_item}`}
                          className="min-h-12 min-w-12 rounded-xl bg-[#E50914] hover:bg-[#B81D24] text-white flex items-center justify-center shadow-[0_0_14px_rgba(229,9,20,0.3)] transition-colors"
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
                                ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                                : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {kgVal} kg
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MODE 2: BELI SEADANYA (Gram Acak <-> Kg) */}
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
                            className="w-full min-h-12 pl-3.5 pr-14 rounded-xl input-dark text-lg font-extrabold tabular-nums placeholder:text-xs placeholder:font-medium placeholder:text-zinc-500"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#E50914] pointer-events-none">
                            {row.entry.seadanyaUnit}
                          </span>
                        </div>

                        <div className="flex rounded-xl border border-white/10 bg-zinc-950 p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSeadanyaUnit(row.id_item, 'gram')}
                            className={`min-h-10 px-2.5 rounded-lg text-xs font-bold transition-all ${
                              row.entry.seadanyaUnit === 'gram'
                                ? 'bg-[#E50914] text-white'
                                : 'text-zinc-400'
                            }`}
                          >
                            gram
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSeadanyaUnit(row.id_item, 'kg')}
                            className={`min-h-10 px-2.5 rounded-lg text-xs font-bold transition-all ${
                              row.entry.seadanyaUnit === 'kg'
                                ? 'bg-[#E50914] text-white'
                                : 'text-zinc-400'
                            }`}
                          >
                            kg
                          </button>
                        </div>
                      </div>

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
                                  ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                                  : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-white'
                              }`}
                            >
                              {g} g
                            </button>
                          ))}
                        </div>

                        {row.grams > 0 && (
                          <span className="text-[11px] font-semibold text-zinc-300 tabular-nums shrink-0">
                            {formatGram(row.grams)} = {formatKg(row.beratKg)} kg
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODE 3: INPUT NOMINAL RUPIAH */}
                  {activeMode === 'nominal' && (
                    <div className="space-y-2">
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-zinc-500">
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
                          className="w-full min-h-12 pl-11 pr-4 rounded-xl input-dark text-right text-lg font-extrabold tabular-nums placeholder:text-xs placeholder:font-medium placeholder:text-zinc-500"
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
                                ? 'bg-[#E50914]/20 border-[#E50914] text-white'
                                : 'bg-zinc-950/60 border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {nom.toLocaleString('id-ID')}
                          </button>
                        ))}
                      </div>

                      {row.nominalAsli > 0 && (
                        <div className="px-3 py-2 rounded-xl bg-zinc-950/80 border border-white/10 flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#A1A1AA]">Estimasi Berat:</span>
                          <span className="font-extrabold text-white tabular-nums">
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

      {/* Sticky Glossy Dark Bottom Bar */}
      <footer className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg z-40 glass-bar border-t px-4 pt-3 safe-bottom">
        <div className="flex items-end justify-between gap-2 mb-2.5">
          <div>
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              <Scale className="w-3.5 h-3.5 text-[#E50914]" />
              Total Belanja
            </div>
            <div className="text-base sm:text-lg font-extrabold text-[#F5F5F5] tabular-nums leading-tight mt-0.5">
              {totalGrams > 0 && (
                <span>
                  {formatKg(totalBeratKg)}{' '}
                  <span className="text-xs font-semibold text-[#A1A1AA]">kg</span>
                </span>
              )}
              {totalGrams > 0 && totalPcs > 0 && (
                <span className="text-zinc-600 mx-1.5">&bull;</span>
              )}
              {totalPcs > 0 && (
                <span>
                  {totalPcs} <span className="text-xs font-semibold text-[#A1A1AA]">pcs</span>
                </span>
              )}
              {totalGrams === 0 && totalPcs === 0 && (
                <span className="text-zinc-500">0 kg</span>
              )}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Total Bayar
            </div>
            <div className="text-2xl font-extrabold text-white tabular-nums leading-tight">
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
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-[#E50914] border-[#E50914] text-white shadow-[0_0_16px_rgba(229,9,20,0.32)]';

            return (
              <button
                key={method.id}
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setMetodeBayar(method.id);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`min-h-11 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50 ${
                  active
                    ? activeStyle
                    : 'bg-zinc-900/90 border-white/10 text-zinc-300 hover:border-white/25'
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
              className="w-full min-h-11 px-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-50 font-semibold text-sm placeholder:text-amber-300/50 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}

        {/* Pesan Validasi / Error Koneksi */}
        {errorMsg && (
          <div className="mb-2 px-3 py-2 rounded-xl bg-red-950/75 border border-[#E50914]/45 text-red-200 text-xs font-semibold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#E50914] mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tombol Utama */}
        <button
          type="button"
          onClick={handlePrimaryCheckout}
          disabled={isSubmitting}
          className="w-full min-h-14 rounded-2xl btn-netflix active:scale-[0.99] disabled:opacity-55 text-white font-bold text-base tracking-wide flex items-center justify-center gap-2 transition-all"
        >
          {metodeBayar === 'QRIS' ? (
            <>
              <QrCode className="w-5 h-5" />
              {isSubmitting ? 'Menyimpan...' : 'Tampilkan QRIS & Bayar'}
            </>
          ) : (
            <>
              <CheckCircle2 className="w-5 h-5" />
              {isSubmitting ? 'Menyimpan...' : 'Simpan Transaksi'}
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
        isSaving={isSubmitting}
        onClose={() => !isSubmitting && setShowQrisModal(false)}
        onConfirm={(finalAmt) => executeSave(finalAmt)}
      />
    </div>
  );
}

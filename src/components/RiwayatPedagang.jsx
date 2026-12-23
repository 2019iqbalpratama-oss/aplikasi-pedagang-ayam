import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  MessageCircle,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  ReceiptText,
  Scale,
  Wallet,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import {
  buildWhatsAppReceiptText,
  formatItemQuantityLabel,
  formatJam,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  isQrisPayment,
  isVoidTransaction,
  sumKgList,
} from '../data/mockData';

export default function RiwayatPedagang({
  activeUser,
  transactions,
  onBackToKasir,
  onSettleBon,
}) {
  const [filterMetode, setFilterMetode] = useState('SEMUA');
  const [copiedId, setCopiedId] = useState(null);

  const summary = useMemo(() => {
    const activeTxs = transactions.filter((tx) => !isVoidTransaction(tx));
    const totalKg = sumKgList(activeTxs.map((t) => t.total_berat_kg || 0));
    let totalPcs = 0;
    let totalOmzet = 0;
    let tunai = 0;
    let qris = 0;
    let bon = 0;

    activeTxs.forEach((tx) => {
      totalOmzet += Number(tx.total_bayar || 0);
      totalPcs += Number(tx.total_pcs || 0);
      if (tx.metode_bayar === 'TUNAI') tunai += Number(tx.total_bayar || 0);
      else if (isQrisPayment(tx.metode_bayar)) qris += Number(tx.total_bayar || 0);
      else if (tx.metode_bayar === 'BON/HUTANG') bon += Number(tx.total_bayar || 0);
    });

    return { activeCount: activeTxs.length, totalKg, totalPcs, totalOmzet, tunai, qris, bon };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (filterMetode === 'SEMUA') return transactions;
    if (filterMetode === 'QRIS') {
      return transactions.filter((tx) => isQrisPayment(tx.metode_bayar));
    }
    return transactions.filter((tx) => tx.metode_bayar === filterMetode);
  }, [transactions, filterMetode]);

  const handleShareWhatsApp = (tx) => {
    const text = buildWhatsAppReceiptText(tx, activeUser.nama);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyReceipt = async (tx) => {
    const text = buildWhatsAppReceiptText(tx, activeUser.nama);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(tx.id_transaksi);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(tx.id_transaksi);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const getBadgeStyle = (metode) => {
    if (metode === 'TUNAI') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (isQrisPayment(metode)) return 'bg-teal-500/15 text-teal-300 border-teal-500/30';
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  };

  return (
    <div className="min-h-dvh bg-[#0B0B0D] flex flex-col max-w-lg mx-auto">
      {/* Sticky Dark Glass Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBackToKasir}
          className="min-h-11 min-w-11 rounded-xl bg-zinc-900 border border-white/10 hover:border-white/25 text-zinc-200 flex items-center justify-center shrink-0"
          aria-label="Kembali ke Kasir"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <BrandLogo size="sm" rounded="rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold text-[#E50914] leading-none">
            Keuangan H.Komeng
          </div>
          <h1 className="text-sm font-bold text-[#F5F5F5] leading-tight truncate mt-0.5">
            Riwayat &bull; {activeUser.nama} ({activeUser.id_user})
          </h1>
          <p className="text-[11px] text-[#A1A1AA] truncate">
            {formatTanggalHariIni(new Date())}
          </p>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-3.5 pb-10">
        {/* Ringkasan Pedagang Hari Ini (Otomatis kecualikan VOID) */}
        <section className="glass-card rounded-2xl p-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-zinc-950/75 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A1A1AA]">
                <Wallet className="w-4 h-4 text-[#E50914]" />
                Total Omzet
              </div>
              <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                {formatRupiah(summary.totalOmzet)}
              </div>
              <div className="text-[11px] font-medium text-[#A1A1AA] mt-0.5">
                {summary.activeCount} transaksi aktif
              </div>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950/75 border border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A1A1AA]">
                <Scale className="w-4 h-4 text-[#E50914]" />
                Volume Terjual
              </div>
              <div className="text-xl font-extrabold text-white mt-1 tabular-nums">
                {formatKg(summary.totalKg)}{' '}
                <span className="text-xs font-semibold text-[#A1A1AA]">kg</span>
              </div>
              <div className="text-[11px] font-medium text-[#A1A1AA] mt-0.5 tabular-nums">
                {summary.totalPcs > 0 ? `+ ${summary.totalPcs} pcs` : 'Semua item ayam'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-white/10 text-center">
            <div>
              <div className="text-[10px] font-semibold uppercase text-zinc-500">Tunai</div>
              <div className="text-xs font-bold text-emerald-300 tabular-nums mt-0.5">
                {formatRupiah(summary.tunai)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-zinc-500">QRIS</div>
              <div className="text-xs font-bold text-teal-300 tabular-nums mt-0.5">
                {formatRupiah(summary.qris)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-zinc-500">Bon/Hutang</div>
              <div className="text-xs font-bold text-amber-300 tabular-nums mt-0.5">
                {formatRupiah(summary.bon)}
              </div>
            </div>
          </div>
        </section>

        {/* Filter Metode Bayar */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'SEMUA', label: 'Semua' },
            { id: 'TUNAI', label: 'Tunai' },
            { id: 'QRIS', label: 'QRIS' },
            { id: 'BON/HUTANG', label: 'Bon' },
          ].map((mode) => {
            const active = filterMetode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setFilterMetode(mode.id)}
                className={`min-h-11 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-[#E50914] border-[#E50914] text-white shadow-[0_0_14px_rgba(229,9,20,0.3)]'
                    : 'bg-zinc-900/80 border-white/10 text-zinc-400 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* List Transaksi */}
        {filteredTransactions.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center">
            <ReceiptText className="w-9 h-9 text-zinc-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-zinc-400">
              Belum ada transaksi pada kategori ini hari ini.
            </p>
            <button
              type="button"
              onClick={onBackToKasir}
              className="mt-4 min-h-11 px-5 rounded-xl btn-netflix text-white font-semibold text-sm"
            >
              Kembali ke Kasir
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => {
              const isVoid = isVoidTransaction(tx);
              return (
                <article
                  key={tx.id_transaksi}
                  className={`glass-card rounded-2xl p-4 space-y-3 ${
                    isVoid ? 'opacity-65 border-red-500/25' : ''
                  }`}
                >
                  {/* Header Kartu */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div
                        className={`font-mono text-xs font-bold text-[#F5F5F5] ${
                          isVoid ? 'line-through text-zinc-400' : ''
                        }`}
                      >
                        {tx.id_transaksi}
                      </div>
                      <div className="flex items-center gap-1 text-xs font-medium text-[#A1A1AA] mt-0.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatJam(tx.timestamp)} WIB</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-center gap-1.5">
                        {isVoid && (
                          <span className="px-2 py-0.5 rounded-lg bg-red-950/90 border border-red-500/45 text-red-300 text-[11px] font-extrabold">
                            VOID
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${getBadgeStyle(
                            tx.metode_bayar
                          )}`}
                        >
                          {tx.metode_bayar}
                        </span>
                      </div>
                      {!isVoid && tx.metode_bayar === 'BON/HUTANG' && (
                        <span
                          className={`text-[11px] font-bold ${
                            tx.status_lunas ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {tx.nama_pembeli} &bull; {tx.status_lunas ? 'LUNAS' : 'BELUM LUNAS'}
                        </span>
                      )}
                    </div>
                  </div>

                  {isVoid && tx.void_reason && (
                    <div className="px-3 py-2 rounded-xl bg-red-950/50 border border-red-500/30 text-xs text-red-200">
                      <span className="font-bold">Dibatalkan:</span> {tx.void_reason}
                    </div>
                  )}

                  {/* Daftar Item dalam Struk */}
                  <div className="bg-zinc-950/75 rounded-xl p-2.5 space-y-1.5 border border-white/10">
                    {(tx.items || []).length === 0 ? (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold text-zinc-200 ${
                            isVoid ? 'line-through text-zinc-400' : ''
                          }`}
                        >
                          {tx.catatan || 'Pembayaran QRIS Cepat'}
                        </span>
                        <span className="text-[11px] font-bold text-teal-300">QRIS</span>
                      </div>
                    ) : (
                      (tx.items || []).map((item, idx) => {
                        const unit = item.satuan || 'kg';
                        return (
                          <div
                            key={`${tx.id_transaksi}-${item.id_item}-${idx}`}
                            className="flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`font-bold text-zinc-100 ${
                                    isVoid ? 'line-through text-zinc-400' : ''
                                  }`}
                                >
                                  {item.nama_item}
                                </span>
                                {item.input_mode === 'seadanya' && (
                                  <span className="px-1.5 py-0.2 rounded bg-white/10 text-[10px] font-semibold text-zinc-300">
                                    Seadanya
                                  </span>
                                )}
                                {item.input_mode === 'nominal' && (
                                  <span className="px-1.5 py-0.2 rounded bg-[#E50914]/20 border border-[#E50914]/35 text-[10px] font-semibold text-red-200">
                                    Nominal
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#A1A1AA] font-medium tabular-nums mt-0.5">
                                {formatItemQuantityLabel(item)} &times;{' '}
                                {formatRupiah(item.harga_per_kg)}/{unit}
                              </div>
                            </div>
                            <span
                              className={`font-bold tabular-nums shrink-0 ${
                                isVoid ? 'line-through text-zinc-500' : 'text-white'
                              }`}
                            >
                              {formatRupiah(item.subtotal)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Total */}
                  <div className="flex items-center justify-between pt-1 border-t border-white/10">
                    <span className="text-xs font-medium text-[#A1A1AA] tabular-nums">
                      {Number(tx.total_berat_kg) > 0 && (
                        <>
                          Berat:{' '}
                          <strong className="text-zinc-200">{formatKg(tx.total_berat_kg)} kg</strong>
                        </>
                      )}
                      {Number(tx.total_berat_kg) > 0 && Number(tx.total_pcs) > 0 && ' • '}
                      {Number(tx.total_pcs) > 0 && (
                        <>
                          Jumlah: <strong className="text-zinc-200">{tx.total_pcs} pcs</strong>
                        </>
                      )}
                    </span>
                    <span
                      className={`text-lg font-extrabold tabular-nums ${
                        isVoid ? 'line-through text-zinc-500' : 'text-white'
                      }`}
                    >
                      {formatRupiah(tx.total_bayar)}
                    </span>
                  </div>

                  {/* Aksi Struk WhatsApp & Lunas Bon */}
                  {!isVoid && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleShareWhatsApp(tx)}
                        className="flex-1 min-h-11 px-3 rounded-xl btn-netflix text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        Share Struk WA
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyReceipt(tx)}
                        className="min-h-11 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-zinc-200 font-semibold text-xs flex items-center justify-center gap-1.5"
                      >
                        {copiedId === tx.id_transaksi ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Salin
                          </>
                        )}
                      </button>

                      {tx.metode_bayar === 'BON/HUTANG' && !tx.status_lunas && (
                        <button
                          type="button"
                          onClick={() => onSettleBon(tx.id_transaksi)}
                          className="w-full min-h-11 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Tandai Bon Sudah Lunas
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

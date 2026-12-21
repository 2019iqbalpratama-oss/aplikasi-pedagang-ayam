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
import {
  buildWhatsAppReceiptText,
  formatItemQuantityLabel,
  formatJam,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
  isQrisPayment,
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
    const totalKg = sumKgList(transactions.map((t) => t.total_berat_kg || 0));
    let totalPcs = 0;
    let totalOmzet = 0;
    let tunai = 0;
    let qris = 0;
    let bon = 0;

    transactions.forEach((tx) => {
      totalOmzet += Number(tx.total_bayar || 0);
      totalPcs += Number(tx.total_pcs || 0);
      if (tx.metode_bayar === 'TUNAI') tunai += Number(tx.total_bayar || 0);
      else if (isQrisPayment(tx.metode_bayar)) qris += Number(tx.total_bayar || 0);
      else if (tx.metode_bayar === 'BON/HUTANG') bon += Number(tx.total_bayar || 0);
    });

    return { totalKg, totalPcs, totalOmzet, tunai, qris, bon };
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
    if (metode === 'TUNAI') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (isQrisPayment(metode)) return 'bg-teal-50 text-teal-800 border-teal-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <div className="min-h-dvh bg-[#F6F8F7] flex flex-col max-w-lg mx-auto">
      {/* Frosted Header */}
      <header className="sticky top-0 z-30 glass-bar border-b px-4 py-3 flex items-center gap-3">
        <button
          type="button"
          onClick={onBackToKasir}
          className="min-h-11 min-w-11 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0"
          aria-label="Kembali ke Kasir"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-bold text-slate-900 leading-tight truncate">
            Riwayat Hari Ini &bull; {activeUser.id_user}
          </h1>
          <p className="text-xs text-slate-500 truncate">
            {activeUser.nama} &mdash; {formatTanggalHariIni(new Date())}
          </p>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-3.5 pb-10">
        {/* Ringkasan Pedagang Hari Ini */}
        <section className="glass-card rounded-2xl p-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <Wallet className="w-4 h-4" />
                Total Omzet
              </div>
              <div className="text-xl font-extrabold text-emerald-950 mt-1 tabular-nums">
                {formatRupiah(summary.totalOmzet)}
              </div>
              <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                {transactions.length} transaksi hari ini
              </div>
            </div>

            <div className="p-3 rounded-xl bg-white border border-slate-200/80">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Scale className="w-4 h-4 text-emerald-800" />
                Volume Terjual
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatKg(summary.totalKg)}{' '}
                <span className="text-xs font-semibold text-slate-500">kg</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums">
                {summary.totalPcs > 0 ? `+ ${summary.totalPcs} pcs` : 'Semua item ayam'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 text-center">
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Tunai</div>
              <div className="text-xs font-bold text-emerald-800 tabular-nums mt-0.5">
                {formatRupiah(summary.tunai)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">QRIS</div>
              <div className="text-xs font-bold text-teal-800 tabular-nums mt-0.5">
                {formatRupiah(summary.qris)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase text-slate-400">Bon/Hutang</div>
              <div className="text-xs font-bold text-amber-700 tabular-nums mt-0.5">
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
                className={`min-h-11 rounded-xl text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-emerald-800 border-emerald-800 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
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
            <ReceiptText className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-600">
              Belum ada transaksi pada kategori ini hari ini.
            </p>
            <button
              type="button"
              onClick={onBackToKasir}
              className="mt-4 min-h-11 px-5 rounded-xl bg-emerald-800 text-white font-semibold text-sm"
            >
              Kembali ke Kasir
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => (
              <article key={tx.id_transaksi} className="glass-card rounded-2xl p-4 space-y-3">
                {/* Header Kartu */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-bold text-slate-800">
                      {tx.id_transaksi}
                    </div>
                    <div className="flex items-center gap-1 text-xs font-medium text-slate-500 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatJam(tx.timestamp)} WIB</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${getBadgeStyle(
                        tx.metode_bayar
                      )}`}
                    >
                      {tx.metode_bayar}
                    </span>
                    {tx.metode_bayar === 'BON/HUTANG' && (
                      <span
                        className={`text-[11px] font-bold ${
                          tx.status_lunas ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {tx.nama_pembeli} &bull; {tx.status_lunas ? 'LUNAS' : 'BELUM LUNAS'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Daftar Item dalam Struk */}
                <div className="bg-[#F6F8F7] rounded-xl p-2.5 space-y-1.5 border border-slate-200/60">
                  {(tx.items || []).map((item, idx) => {
                    const unit = item.satuan || 'kg';
                    return (
                      <div
                        key={`${tx.id_transaksi}-${item.id_item}-${idx}`}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800">{item.nama_item}</span>
                            {item.input_mode === 'seadanya' && (
                              <span className="px-1.5 py-0.2 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600">
                                Seadanya
                              </span>
                            )}
                            {item.input_mode === 'nominal' && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-800">
                                Nominal
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium tabular-nums mt-0.5">
                            {formatItemQuantityLabel(item)} &times;{' '}
                            {formatRupiah(item.harga_per_kg)}/{unit}
                          </div>
                        </div>
                        <span className="font-bold text-slate-900 tabular-nums shrink-0">
                          {formatRupiah(item.subtotal)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Total */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {Number(tx.total_berat_kg) > 0 && (
                      <>
                        Berat: <strong className="text-slate-800">{formatKg(tx.total_berat_kg)} kg</strong>
                      </>
                    )}
                    {Number(tx.total_berat_kg) > 0 && Number(tx.total_pcs) > 0 && ' • '}
                    {Number(tx.total_pcs) > 0 && (
                      <>
                        Jumlah: <strong className="text-slate-800">{tx.total_pcs} pcs</strong>
                      </>
                    )}
                  </span>
                  <span className="text-lg font-extrabold text-emerald-900 tabular-nums">
                    {formatRupiah(tx.total_bayar)}
                  </span>
                </div>

                {/* Aksi Struk WhatsApp & Lunas Bon */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp(tx)}
                    className="flex-1 min-h-11 px-3 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    Share Struk WA
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyReceipt(tx)}
                    className="min-h-11 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    {copiedId === tx.id_transaksi ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-700" />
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
                      className="w-full min-h-11 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Tandai Bon Sudah Lunas
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

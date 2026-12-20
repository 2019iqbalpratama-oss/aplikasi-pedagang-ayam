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
  formatJam,
  formatKg,
  formatRupiah,
  formatTanggalHariIni,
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
    const totalKg = sumKgList(transactions.map((t) => t.total_berat_kg));
    let totalOmzet = 0;
    let tunai = 0;
    let transfer = 0;
    let bon = 0;

    transactions.forEach((tx) => {
      totalOmzet += tx.total_bayar;
      if (tx.metode_bayar === 'TUNAI') tunai += tx.total_bayar;
      else if (tx.metode_bayar === 'TRANSFER/QRIS') transfer += tx.total_bayar;
      else if (tx.metode_bayar === 'BON/HUTANG') bon += tx.total_bayar;
    });

    return { totalKg, totalOmzet, tunai, transfer, bon };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    if (filterMetode === 'SEMUA') return transactions;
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
      // Fallback untuk browser tanpa izin clipboard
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
    if (metode === 'TUNAI') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (metode === 'TRANSFER/QRIS') return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-amber-100 text-amber-900 border-amber-300';
  };

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col max-w-lg mx-auto shadow-xl">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-emerald-800 text-white px-3.5 py-3 shadow-md flex items-center gap-3">
        <button
          type="button"
          onClick={onBackToKasir}
          className="min-h-12 min-w-12 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-900 flex items-center justify-center shrink-0"
          aria-label="Kembali ke Kasir"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-base font-extrabold leading-tight truncate">
            Riwayat Hari Ini &bull; {activeUser.id_user}
          </h1>
          <p className="text-xs text-emerald-200 truncate">
            {activeUser.nama} &mdash; {formatTanggalHariIni(new Date())}
          </p>
        </div>
      </header>

      <main className="flex-1 p-3.5 space-y-3.5 pb-8">
        {/* Ringkasan Pedagang Hari Ini */}
        <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                <Wallet className="w-4 h-4" />
                Total Omzet
              </div>
              <div className="text-xl font-black text-emerald-950 mt-1 tabular-nums">
                {formatRupiah(summary.totalOmzet)}
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                {transactions.length} transaksi hari ini
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <Scale className="w-4 h-4 text-emerald-700" />
                Total Berat Terjual
              </div>
              <div className="text-xl font-black text-slate-900 mt-1 tabular-nums">
                {formatKg(summary.totalKg)}{' '}
                <span className="text-sm font-bold text-slate-500">kg</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                Semua potongan ayam
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 text-center">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Tunai</div>
              <div className="text-xs font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {formatRupiah(summary.tunai)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Transfer/QRIS</div>
              <div className="text-xs font-extrabold text-blue-700 tabular-nums mt-0.5">
                {formatRupiah(summary.transfer)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Bon/Hutang</div>
              <div className="text-xs font-extrabold text-amber-700 tabular-nums mt-0.5">
                {formatRupiah(summary.bon)}
              </div>
            </div>
          </div>
        </section>

        {/* Filter Metode Bayar */}
        <div className="grid grid-cols-4 gap-1.5">
          {['SEMUA', 'TUNAI', 'TRANSFER/QRIS', 'BON/HUTANG'].map((mode) => {
            const active = filterMetode === mode;
            const shortLabel =
              mode === 'SEMUA'
                ? 'Semua'
                : mode === 'TUNAI'
                  ? 'Tunai'
                  : mode === 'TRANSFER/QRIS'
                    ? 'QRIS'
                    : 'Bon';

            return (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMetode(mode)}
                className={`min-h-12 rounded-xl text-xs font-extrabold border-2 transition-colors ${
                  active
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>

        {/* List Transaksi */}
        {filteredTransactions.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-slate-200">
            <ReceiptText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-600">
              Belum ada transaksi pada kategori ini hari ini.
            </p>
            <button
              type="button"
              onClick={onBackToKasir}
              className="mt-4 min-h-12 px-5 rounded-xl bg-emerald-600 text-white font-bold text-sm"
            >
              Kembali ke Layar Kasir
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredTransactions.map((tx) => (
              <article
                key={tx.id_transaksi}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3"
              >
                {/* Header Kartu */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-extrabold text-slate-800">
                      {tx.id_transaksi}
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold text-slate-500 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatJam(tx.timestamp)} WIB</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold ${getBadgeStyle(
                        tx.metode_bayar
                      )}`}
                    >
                      {tx.metode_bayar}
                    </span>
                    {tx.metode_bayar === 'BON/HUTANG' && (
                      <span
                        className={`text-[11px] font-extrabold ${
                          tx.status_lunas ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {tx.nama_pembeli} &bull; {tx.status_lunas ? 'LUNAS' : 'BELUM LUNAS'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Daftar Item dalam Struk */}
                <div className="bg-slate-50 rounded-xl p-2.5 space-y-1.5 border border-slate-100">
                  {tx.items.map((item, idx) => (
                    <div
                      key={`${tx.id_transaksi}-${item.id_item}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-800">{item.nama_item}</span>
                        <span className="text-slate-500 font-semibold ml-1.5 tabular-nums">
                          ({formatKg(item.berat_kg)} kg &times; {formatRupiah(item.harga_per_kg)})
                        </span>
                      </div>
                      <span className="font-extrabold text-slate-900 tabular-nums shrink-0">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Total */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    Total Berat: <strong className="text-slate-800">{formatKg(tx.total_berat_kg)} kg</strong>
                  </span>
                  <span className="text-lg font-black text-emerald-700 tabular-nums">
                    {formatRupiah(tx.total_bayar)}
                  </span>
                </div>

                {/* Aksi Struk WhatsApp & Lunas Bon */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp(tx)}
                    className="flex-1 min-h-12 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    Share Struk WA
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyReceipt(tx)}
                    className="min-h-12 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    {copiedId === tx.id_transaksi ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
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
                      className="w-full min-h-12 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5"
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

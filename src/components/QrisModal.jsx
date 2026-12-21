import { useEffect, useState } from 'react';
import { X, QrCode, CheckCircle2, Pencil, RotateCcw } from 'lucide-react';
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '../data/mockData';

export default function QrisModal({
  isOpen,
  amount,
  title = 'Pembayaran QRIS',
  subtitle = 'Tunjukkan layar ini ke pembeli untuk scan',
  merchantLabel,
  allowAdjust = true,
  isSaving = false,
  onClose,
  onConfirm,
}) {
  const [adjustedAmount, setAdjustedAmount] = useState(amount);
  const [isEditingAmount, setIsEditingAmount] = useState(false);
  const [rawInput, setRawInput] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAdjustedAmount(amount);
      setRawInput(formatRupiahInput(amount));
      setIsEditingAmount(false);
      setImgError(false);
    }
  }, [isOpen, amount]);

  if (!isOpen) return null;

  const finalAmount = Math.max(0, Math.round(Number(adjustedAmount) || 0));

  const handleRoundUp = (step) => {
    const rounded = Math.ceil(finalAmount / step) * step;
    setAdjustedAmount(rounded);
    setRawInput(formatRupiahInput(rounded));
  };

  const handleAmountChange = (e) => {
    const num = parseRupiahInput(e.target.value);
    setAdjustedAmount(num);
    setRawInput(num > 0 ? num.toLocaleString('id-ID') : '');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden animate-in fade-in">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-800 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 leading-tight truncate">
                {title}
              </h2>
              <p className="text-xs text-slate-500 truncate">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Tutup QRIS"
            className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4 max-h-[82dvh] overflow-y-auto">
          {/* Nominal Bayar Besar */}
          <div className="rounded-2xl bg-[#F6F8F7] border border-slate-200/80 p-4 text-center">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Nominal yang Harus Dibayar
            </div>

            {!isEditingAmount ? (
              <div className="mt-1 flex items-center justify-center gap-2">
                <div className="text-3xl sm:text-4xl font-extrabold text-emerald-900 tabular-nums tracking-tight">
                  {formatRupiah(finalAmount)}
                </div>
                {allowAdjust && (
                  <button
                    type="button"
                    onClick={() => setIsEditingAmount(true)}
                    title="Sesuaikan / bulatkan nominal"
                    className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-emerald-800 hover:border-emerald-300 flex items-center justify-center transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={rawInput}
                    onChange={handleAmountChange}
                    autoFocus
                    className="w-full min-h-12 pl-11 pr-4 rounded-xl border border-emerald-500 bg-white text-center text-2xl font-extrabold text-slate-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleRoundUp(500)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400"
                  >
                    Bulatkan Rp 500
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoundUp(1000)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400"
                  >
                    Bulatkan Rp 1.000
                  </button>
                  {finalAmount !== amount && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustedAmount(amount);
                        setRawInput(formatRupiahInput(amount));
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-600 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsEditingAmount(false)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            )}

            {merchantLabel && (
              <div className="mt-1.5 text-xs font-medium text-slate-500">
                Merchant: <span className="font-semibold text-slate-700">{merchantLabel}</span>
              </div>
            )}
          </div>

          {/* Kartu Scan QRIS (Terang & Kontras Tinggi untuk Scan Kamera HP) */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col items-center shadow-sm">
            <div className="w-full max-w-[260px] aspect-square rounded-2xl bg-white p-2 border border-slate-100 flex items-center justify-center overflow-hidden">
              {!imgError ? (
                <img
                  src="/images/qris-sample.png"
                  alt="Kode QRIS Pembayaran"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-4 text-slate-400">
                  <QrCode className="w-16 h-16 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">
                    Gambar QRIS belum tersedia
                  </p>
                  <p className="text-[11px] mt-1">
                    Letakkan file di <code>public/images/qris-sample.png</code>
                  </p>
                </div>
              )}
            </div>
            <p className="mt-2.5 text-[11px] font-medium text-slate-400 text-center">
              Scan menggunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 pt-3 pb-4 safe-bottom border-t border-slate-100 bg-white space-y-2">
          <button
            type="button"
            disabled={isSaving || finalAmount <= 0}
            onClick={() => onConfirm(finalAmount)}
            className="w-full min-h-14 rounded-2xl bg-emerald-800 hover:bg-emerald-900 active:scale-[0.99] disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 transition-all"
          >
            <CheckCircle2 className="w-5 h-5" />
            {isSaving ? 'Menyimpan...' : 'Pembayaran Diterima / Selesai'}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="w-full min-h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

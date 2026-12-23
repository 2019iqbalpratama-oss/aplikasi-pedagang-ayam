import { useEffect, useMemo, useState } from 'react';
import { X, QrCode, CheckCircle2, Pencil, RotateCcw } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import BrandLogo from './BrandLogo';
import { formatRupiah, formatRupiahInput, parseRupiahInput } from '../data/mockData';
import { DEFAULT_STATIC_QRIS, generateDynamicQris } from '../utils/qrisDynamic';

export default function QrisModal({
  isOpen,
  amount,
  title = 'Pembayaran QRIS',
  subtitle = 'Tunjukkan layar ini ke pembeli untuk scan',
  merchantLabel,
  staticQris = DEFAULT_STATIC_QRIS,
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

  const finalAmount = Math.max(0, Math.round(Number(adjustedAmount) || 0));

  const dynamicQrisPayload = useMemo(() => {
    if (!isOpen || finalAmount <= 0) return null;
    try {
      return generateDynamicQris(staticQris, finalAmount);
    } catch {
      return null;
    }
  }, [isOpen, staticQris, finalAmount]);

  if (!isOpen) return null;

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md glass-card rounded-t-3xl sm:rounded-3xl overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" rounded="rounded-lg" />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#E50914]">
                Keuangan H.Komeng
              </div>
              <h2 className="text-base font-bold text-[#F5F5F5] leading-tight truncate">
                {title}
              </h2>
              <p className="text-xs text-[#A1A1AA] truncate">{subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Tutup QRIS"
            className="w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 flex items-center justify-center transition-colors shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4 max-h-[78dvh] overflow-y-auto">
          {/* Nominal Bayar Besar */}
          <div className="rounded-2xl bg-zinc-950/80 border border-white/10 p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Nominal yang Harus Dibayar
              </span>
              {dynamicQrisPayload && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                  QRIS Dinamis
                </span>
              )}
            </div>

            {!isEditingAmount ? (
              <div className="mt-1 flex items-center justify-center gap-2">
                <div className="text-3xl sm:text-4xl font-extrabold text-white tabular-nums tracking-tight">
                  {formatRupiah(finalAmount)}
                </div>
                {allowAdjust && !isSaving && (
                  <button
                    type="button"
                    onClick={() => setIsEditingAmount(true)}
                    title="Sesuaikan / bulatkan nominal"
                    className="w-9 h-9 rounded-xl bg-zinc-900 border border-white/15 text-zinc-300 hover:text-white hover:border-[#E50914] flex items-center justify-center transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-zinc-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={rawInput}
                    onChange={handleAmountChange}
                    autoFocus
                    className="w-full min-h-12 pl-11 pr-4 rounded-xl input-dark text-center text-2xl font-extrabold tabular-nums"
                  />
                </div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleRoundUp(500)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs font-semibold text-zinc-200 hover:border-[#E50914]"
                  >
                    Bulatkan Rp 500
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoundUp(1000)}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-white/15 text-xs font-semibold text-zinc-200 hover:border-[#E50914]"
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
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-zinc-300 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsEditingAmount(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#E50914] text-white text-xs font-semibold"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            )}

            {merchantLabel && (
              <div className="mt-1.5 text-xs font-medium text-[#A1A1AA]">
                Merchant: <span className="font-semibold text-zinc-200">{merchantLabel}</span>
              </div>
            )}
          </div>

          {/* Area Putih Polos di belakang QR Code agar kamera pembeli mudah scan */}
          <div className="flex flex-col items-center">
            <div className="bg-white p-4 rounded-xl shadow-lg w-full max-w-[270px] aspect-square flex flex-col items-center justify-center">
              {dynamicQrisPayload ? (
                <QRCodeSVG
                  value={dynamicQrisPayload}
                  size={232}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#000000"
                  className="w-full h-full max-w-[232px] max-h-[232px]"
                />
              ) : !imgError ? (
                <img
                  src="/images/qris-sample.jpeg"
                  alt="Kode QRIS Pembayaran"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-4 text-zinc-600">
                  <QrCode className="w-16 h-16 mx-auto mb-2 text-zinc-400" />
                  <p className="text-xs font-semibold text-zinc-800">
                    Gambar QRIS belum tersedia
                  </p>
                  <p className="text-[11px] mt-1 text-zinc-500">
                    Letakkan file di <code>public/images/qris-sample.jpeg</code>
                  </p>
                </div>
              )}
            </div>
            <p className="mt-2.5 text-[11px] font-medium text-[#A1A1AA] text-center">
              {dynamicQrisPayload
                ? 'Nominal otomatis terisi saat di-scan (DANA, GoPay, OVO, ShopeePay, Mobile Banking)'
                : 'Scan menggunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking'}
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 pt-3 pb-4 safe-bottom border-t border-white/10 bg-[#0B0B0D]/90 space-y-2">
          <button
            type="button"
            disabled={isSaving || finalAmount <= 0}
            onClick={() => onConfirm(finalAmount)}
            className="w-full min-h-14 rounded-2xl btn-netflix active:scale-[0.99] disabled:opacity-50 text-white font-bold text-base flex items-center justify-center gap-2 transition-all"
          >
            <CheckCircle2 className="w-5 h-5" />
            {isSaving ? 'Menyimpan...' : 'Pembayaran Diterima / Selesai'}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="w-full min-h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 font-semibold text-sm transition-colors disabled:opacity-40"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  ShieldCheck,
  Store,
  Leaf,
  KeyRound,
  UserCheck,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
} from 'lucide-react';
import BrandLogo from './BrandLogo';

export default function LoginModal({ users, onLogin }) {
  const [userId, setUserId] = useState('PDG-001');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleQuickSelect = (selectedId) => {
    setUserId(selectedId);
    setPin('');
    setError('');
  };

  const handlePinChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPin(digitsOnly);
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const normalizedId = userId.trim().toUpperCase();

    if (!normalizedId) {
      setError('Masukkan ID User terlebih dahulu (contoh: PDG-001).');
      return;
    }

    if (pin.length < 4 || pin.length > 6) {
      setError('PIN harus terdiri dari 4 sampai 6 angka.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      const result = await onLogin(normalizedId, pin);
      if (result && !result.ok) {
        setError(result.error || 'Gagal masuk. Periksa kembali ID User dan PIN.');
      }
    } catch (err) {
      setError(err?.message || 'Terjadi kesalahan saat masuk.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderRoleIcon = (role) => {
    if (role === 'admin') return <ShieldCheck className="w-4 h-4 shrink-0 text-[#E50914]" />;
    if (role === 'sayuran') return <Leaf className="w-4 h-4 shrink-0 text-emerald-400" />;
    return <Store className="w-4 h-4 shrink-0 text-zinc-300" />;
  };

  return (
    <div className="min-h-dvh bg-[#0B0B0D] flex flex-col justify-center px-4 py-8 relative overflow-hidden">
      {/* Subtle glossy red ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-140px] left-1/2 -translate-x-1/2 w-[520px] h-[320px] rounded-full bg-[#E50914]/15 blur-[120px]"
      />

      <div className="w-full max-w-md mx-auto relative z-10">
        {/* Brand Header + Logo */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3.5">
            <BrandLogo size="xl" rounded="rounded-2xl" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#F5F5F5] tracking-tight">
            Keuangan H.Komeng
          </h1>
          <p className="text-[#A1A1AA] text-sm mt-1">
            Sistem Kasir &amp; Pencatatan Keuangan
          </p>
        </div>

        {/* Glossy Dark Glass Login Card */}
        <div className="glass-card rounded-3xl p-5 sm:p-6">
          {/* Quick Account Picker */}
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2.5">
              Pilih Cepat Akun
            </p>
            <div className="grid grid-cols-2 gap-2">
              {users.map((u) => {
                const isSelected = userId.trim().toUpperCase() === u.id_user;
                const isInactive = u.status !== 'aktif';

                return (
                  <button
                    key={u.id_user}
                    type="button"
                    onClick={() => handleQuickSelect(u.id_user)}
                    className={`min-h-12 px-3 py-2 rounded-xl border text-left transition-all active:scale-[0.98] flex items-center gap-2.5 ${
                      isSelected
                        ? 'border-[#E50914] bg-[#E50914]/15 text-white shadow-[0_0_16px_rgba(229,9,20,0.22)]'
                        : 'border-white/10 bg-zinc-950/70 text-zinc-300 hover:border-white/25'
                    } ${isInactive ? 'opacity-45' : ''}`}
                  >
                    {renderRoleIcon(u.role)}
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight truncate text-[#F5F5F5]">
                        {u.id_user}
                        {isInactive ? ' (OFF)' : ''}
                      </div>
                      <div className="text-[11px] text-[#A1A1AA] truncate">{u.nama}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* ID User */}
            <div>
              <label
                htmlFor="login-user-id"
                className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
              >
                ID User
              </label>
              <div className="relative">
                <UserCheck className="w-5 h-5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-user-id"
                  type="text"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value.toUpperCase());
                    if (error) setError('');
                  }}
                  placeholder="Contoh: PDG-001, SYR-001, ADM-001"
                  autoCapitalize="characters"
                  autoComplete="username"
                  className="w-full min-h-12 pl-11 pr-4 rounded-xl input-dark font-bold text-base tracking-wide placeholder:text-zinc-500"
                />
              </div>
            </div>

            {/* PIN */}
            <div>
              <label
                htmlFor="login-pin"
                className="block text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-1.5"
              >
                PIN (4–6 Angka)
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={pin}
                  onChange={handlePinChange}
                  placeholder="Masukkan PIN"
                  autoComplete="current-password"
                  className="w-full min-h-12 pl-11 pr-12 rounded-xl input-dark font-extrabold text-xl tracking-[0.35em] tabular-nums placeholder:text-zinc-500 placeholder:tracking-normal placeholder:text-sm placeholder:font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                >
                  {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Error Alert */}
            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-950/70 border border-[#E50914]/40 text-red-200 text-xs sm:text-sm font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#E50914] mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-14 rounded-2xl btn-netflix active:scale-[0.99] disabled:opacity-60 text-white font-bold text-base flex items-center justify-center gap-2 transition-all"
            >
              <LogIn className="w-5 h-5" />
              {isSubmitting ? 'Memverifikasi...' : 'Masuk Kasir'}
            </button>
          </form>

          {/* Info PIN Default */}
          <div className="mt-5 pt-4 border-t border-white/10 text-center text-xs text-[#A1A1AA] space-y-1">
            <p className="font-semibold text-zinc-300">PIN Default</p>
            <p>
              Pedagang Ayam (<span className="font-mono text-zinc-200">PDG-001..003</span>):{' '}
              <span className="font-mono font-bold text-[#E50914]">1234</span>
            </p>
            <p>
              Toko Sayuran (<span className="font-mono text-zinc-200">SYR-001</span>) &amp; Admin (
              <span className="font-mono text-zinc-200">ADM-001</span>):{' '}
              <span className="font-mono font-bold text-[#E50914]">123456</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

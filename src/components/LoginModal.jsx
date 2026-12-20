import { useState } from 'react';
import {
  ShieldCheck,
  Store,
  KeyRound,
  UserCheck,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
} from 'lucide-react';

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

  return (
    <div className="min-h-dvh bg-gradient-to-b from-emerald-900 via-emerald-800 to-slate-900 flex flex-col justify-center px-4 py-6">
      <div className="w-full max-w-md mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center mx-auto mb-3 shadow-lg">
            <Store className="w-9 h-9 text-emerald-200" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Sistem Dagang Ayam
          </h1>
          <p className="text-emerald-200/90 text-sm mt-1">
            Kasir Mobile Satu Tangan &bull; Manajemen Pasar
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-2xl p-5 sm:p-6 border border-slate-200">
          {/* Quick Account Picker */}
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Pilih Cepat Akun
            </p>
            <div className="grid grid-cols-2 gap-2">
              {users.map((u) => {
                const isSelected = userId.trim().toUpperCase() === u.id_user;
                const isAdmin = u.role === 'admin';
                const isInactive = u.status !== 'aktif';

                return (
                  <button
                    key={u.id_user}
                    type="button"
                    onClick={() => handleQuickSelect(u.id_user)}
                    className={`min-h-12 px-3 py-2 rounded-xl border-2 text-left transition-all active:scale-[0.98] flex items-center gap-2 ${
                      isSelected
                        ? isAdmin
                          ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-sm'
                          : 'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    } ${isInactive ? 'opacity-60' : ''}`}
                  >
                    {isAdmin ? (
                      <ShieldCheck className="w-5 h-5 shrink-0 text-amber-600" />
                    ) : (
                      <Store className="w-5 h-5 shrink-0 text-emerald-600" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold leading-tight truncate">
                        {u.id_user}
                        {isInactive ? ' (OFF)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {u.nama}
                      </div>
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
                className="block text-sm font-bold text-slate-700 mb-1.5"
              >
                ID User
              </label>
              <div className="relative">
                <UserCheck className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-user-id"
                  type="text"
                  value={userId}
                  onChange={(e) => {
                    setUserId(e.target.value.toUpperCase());
                    if (error) setError('');
                  }}
                  placeholder="Contoh: PDG-001 atau ADM-001"
                  autoCapitalize="characters"
                  autoComplete="username"
                  className="w-full min-h-12 pl-11 pr-4 rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-900 font-bold text-base tracking-wide focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* PIN */}
            <div>
              <label
                htmlFor="login-pin"
                className="block text-sm font-bold text-slate-700 mb-1.5"
              >
                PIN (4–6 Angka)
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={pin}
                  onChange={handlePinChange}
                  placeholder="Masukkan PIN..."
                  autoComplete="current-password"
                  className="w-full min-h-12 pl-11 pr-12 rounded-xl border-2 border-slate-300 bg-slate-50 text-slate-900 font-extrabold text-xl tracking-[0.35em] focus:border-emerald-600 focus:bg-white focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800"
                >
                  {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Error Alert */}
            {error && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit Button (>= 48px, extra tall 56px for thumb) */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-14 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white font-extrabold text-lg shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
            >
              <LogIn className="w-5 h-5" />
              {isSubmitting ? 'MEMVERIFIKASI...' : 'MASUK KASIR'}
            </button>
          </form>

          {/* Info PIN Demo */}
          <div className="mt-5 pt-4 border-t border-slate-200 text-center text-xs text-slate-500 space-y-1">
            <p className="font-semibold text-slate-600">Info PIN Demo:</p>
            <p>
              Pedagang (<span className="font-mono font-bold text-slate-700">Musa / Hucen / Aldi</span>):{' '}
              <span className="font-mono font-bold text-emerald-700">1234</span>
            </p>
            <p>
              Admin Super (<span className="font-mono font-bold text-slate-700">ADM-001</span>):{' '}
              <span className="font-mono font-bold text-amber-700">123456</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

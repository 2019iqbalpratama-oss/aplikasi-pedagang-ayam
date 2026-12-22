import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export default function ConnectionBanner() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showBackOnline, setShowBackOnline] = useState(false);

  useEffect(() => {
    let timer;

    const handleOffline = () => {
      clearTimeout(timer);
      setShowBackOnline(false);
      setIsOnline(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setShowBackOnline(true);
      timer = setTimeout(() => setShowBackOnline(false), 3000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (isOnline && !showBackOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`sticky top-0 z-50 w-full px-3 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 border-b backdrop-blur-md transition-colors ${
        !isOnline
          ? 'bg-red-950/95 border-[#E50914]/40 text-red-100'
          : 'bg-emerald-950/95 border-emerald-500/40 text-emerald-100'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-3.5 h-3.5 text-[#E50914] shrink-0" />
          <span>Sinyal terputus (Offline) &mdash; periksa koneksi sebelum menyimpan transaksi.</span>
        </>
      ) : (
        <>
          <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Koneksi internet kembali terhubung.</span>
        </>
      )}
    </div>
  );
}

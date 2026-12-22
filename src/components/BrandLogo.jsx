import { useState } from 'react';

const LOGO_SOURCES = [
  '/images/logo-h-komeng.jpeg',
  '/images/logo-h-komeng.jpg',
  '/images/logo-h-komeng.png',
];

export default function BrandLogo({
  size = 'md',
  className = '',
  rounded = 'rounded-xl',
}) {
  const [srcIndex, setSrcIndex] = useState(0);

  const sizeClasses =
    size === 'xl'
      ? 'w-20 h-20 text-2xl'
      : size === 'lg'
        ? 'w-14 h-14 text-lg'
        : size === 'sm'
          ? 'w-8 h-8 text-xs'
          : 'w-10 h-10 text-sm';

  if (srcIndex >= LOGO_SOURCES.length) {
    return (
      <div
        className={`${sizeClasses} ${rounded} bg-zinc-900 border border-[#E50914]/50 flex items-center justify-center font-black tracking-tight text-white shadow-[0_0_20px_rgba(229,9,20,0.3)] shrink-0 ${className}`}
        aria-label="Logo Keuangan H.Komeng"
      >
        <span>H</span>
        <span className="text-[#E50914]">K</span>
      </div>
    );
  }

  return (
    <img
      src={LOGO_SOURCES[srcIndex]}
      alt="Logo Keuangan H.Komeng"
      onError={() => setSrcIndex((prev) => prev + 1)}
      className={`${sizeClasses} ${rounded} object-cover border border-white/15 bg-zinc-950 shadow-[0_4px_20px_rgba(229,9,20,0.28)] shrink-0 ${className}`}
    />
  );
}

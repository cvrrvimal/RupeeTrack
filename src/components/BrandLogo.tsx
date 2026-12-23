import { useState } from 'react';

interface BrandLogoMarkProps {
  size?: number;
  className?: string;
  alt?: string;
}

/** Crisp RupeeTrack rounded-square icon mark using the 1024px master asset. */
export function BrandLogoMark({
  size = 36,
  className = '',
  alt = 'RupeeTrack logo',
}: BrandLogoMarkProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center rounded-xl bg-emerald-500 text-white font-display font-bold shrink-0 ${className}`}
        aria-label={alt}
      >
        ₹
      </span>
    );
  }

  return (
    <img
      src="/pwa-192x192.png"
      alt={alt}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

interface BrandWordmarkProps {
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** Renders "RupeeTrack" with signature Emerald highlight or custom user-renamed app title. */
export function BrandWordmark({
  name = 'RupeeTrack',
  size = 'md',
  className = '',
}: BrandWordmarkProps) {
  const textSize =
    size === 'lg' ? 'text-xl sm:text-2xl' : size === 'sm' ? 'text-sm' : 'text-[16px]';

  if (name.trim().toLowerCase() === 'rupeetrack') {
    return (
      <span
        className={`font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap ${textSize} ${className}`}
      >
        Rupee<span className="text-emerald-600 dark:text-emerald-400">Track</span>
      </span>
    );
  }

  return (
    <span
      className={`font-display font-bold tracking-tight text-slate-900 dark:text-white truncate ${textSize} ${className}`}
    >
      {name}
    </span>
  );
}

import React from 'react';

export type PageLoaderVariant = 'rings' | 'toast' | 'heart' | 'ribbon' | 'petals';

const PETALS = [
  ['12%', '3.4s', '0s', '30px'], ['26%', '4.2s', '.8s', '-20px'], ['40%', '3.8s', '1.6s', '25px'],
  ['55%', '4.6s', '.3s', '-30px'], ['68%', '3.6s', '1.1s', '20px'], ['82%', '4.4s', '2s', '-25px'], ['92%', '3.9s', '.6s', '15px'],
];

const HEART = 'M42 70 6 32C-4 18 4 4 20 4c9 0 16 4 22 12C48 8 55 4 64 4c16 0 24 14 14 28z';

interface Props {
  variant?: PageLoaderVariant;
  label?: string;
  fullscreen?: boolean;
  className?: string;
}

/** Loaders de page LeOui.net : alliances (initial), trinquement (action longue), cœur (résultats), ruban (filtres), pétales (galeries). */
export default function PageLoader({ variant = 'rings', label, fullscreen = false, className = '' }: Props) {
  const body: Record<PageLoaderVariant, React.ReactNode> = {
    rings: <div className="lo-rings"><i /><i /></div>,
    toast: <div className="lo-toast"><div className="lo-flute a" /><div className="lo-flute b" /><b /></div>,
    heart: (
      <div className="lo-heart">
        <svg viewBox="0 0 84 76"><path className="o" d={HEART} /></svg>
        <svg viewBox="0 0 84 76"><path className="f" d={HEART} /></svg>
      </div>
    ),
    ribbon: <div className="w-60 max-w-[80%]"><div className="lo-ribbon"><div className="fill" /></div></div>,
    petals: (
      <div className="absolute inset-0 overflow-hidden">
        {PETALS.map(([x, d, w, s]) => (
          <i key={x} className="lo-petal" style={{ ['--x' as string]: x, ['--d' as string]: d, ['--w' as string]: w, ['--s' as string]: s }} />
        ))}
      </div>
    ),
  };
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-5 relative ${fullscreen ? 'fixed inset-0 z-[100] bg-[#FAF6F8]/95 backdrop-blur-sm' : 'py-16'} ${className}`}
    >
      {body[variant]}
      {(label || variant === 'petals') && (
        <p className="font-serif text-[#5B1A2E] text-xl relative">{label ?? 'On prépare la fête…'}</p>
      )}
      <span className="sr-only">Chargement</span>
    </div>
  );
}

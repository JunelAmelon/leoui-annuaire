import React from 'react';

interface Props {
  kicker: string;
  title: React.ReactNode;
  subtitle?: string;
  image: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  position?: string;
}

/** Hero éditorial : texte sur fond ivoire à gauche, photo dans sa propre colonne à droite. */
export default function ProPageHero({ kicker, title, subtitle, image, actions, children, position = 'center 30%' }: Props) {
  return (
    <section className="bg-white shadow-sm mb-10 overflow-hidden">
      <div className="grid lg:grid-cols-[1.25fr_1fr]">
        <div className="px-6 sm:px-10 py-9 sm:py-12 flex flex-col justify-center order-2 lg:order-1">
          <p className="text-[10px] font-semibold tracking-[0.26em] uppercase text-rose-600">{kicker}</p>
          <h1 className="font-serif text-charcoal-900 mt-3 leading-[1.1]" style={{ fontSize: 'clamp(1.9rem, 3vw, 2.7rem)', fontWeight: 400, letterSpacing: '-0.01em' }}>
            {title}
          </h1>
          {subtitle && <p className="text-charcoal-500 text-sm sm:text-[15px] mt-3 max-w-lg leading-relaxed">{subtitle}</p>}
          {actions && <div className="flex flex-wrap gap-3 mt-6">{actions}</div>}
        </div>
        <div className="relative h-52 sm:h-64 lg:h-auto lg:min-h-[300px] order-1 lg:order-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: position }} />
        </div>
      </div>
      {children && <div className="border-t border-stone-100 px-6 sm:px-10 py-6">{children}</div>}
    </section>
  );
}

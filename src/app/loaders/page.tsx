'use client';

import { useState } from 'react';
import PageLoader from '@/components/loaders/PageLoader';
import BubbleSpinner from '@/components/loaders/BubbleSpinner';
import { VendorSkeletonList } from '@/components/loaders/VendorCardSkeleton';

/** Vitrine des loaders LeOui.net : chaque bloc s'anime en continu pour validation visuelle. */
export default function LoadersShowcase() {
  const [sending, setSending] = useState(false);
  const send = () => { setSending(true); setTimeout(() => setSending(false), 3500); };

  return (
    <div className="min-h-screen bg-[#FAF6F8] px-5 py-12">
      <div className="max-w-5xl mx-auto">
        <p className="text-[10px] font-semibold tracking-[0.26em] uppercase text-rose-600">LeOui.net</p>
        <h1 className="font-serif text-4xl text-charcoal-900 mt-2">Les loaders</h1>

        <div className="grid sm:grid-cols-2 gap-5 mt-10">
          {([
            ['toast', 'Le trinquement', 'Chargement de page et actions longues'],
            ['rings', 'Les alliances', 'Chargement initial'],
            ['heart', 'Le cœur qui se remplit', 'Résultats de recherche'],
            ['ribbon', 'Le ruban d’amour', 'Changements de filtres'],
            ['petals', 'La pluie de pétales', 'Pages lourdes (galerie)'],
          ] as const).map(([v, title, hint]) => (
            <div key={v} className="bg-white shadow-sm overflow-hidden">
              <div className="relative h-48 flex items-center justify-center bg-rose-50/60 overflow-hidden">
                <PageLoader variant={v} className="!py-0" />
              </div>
              <div className="p-4">
                <p className="font-serif text-xl text-charcoal-900">{title}</p>
                <p className="text-sm text-charcoal-500">{hint}</p>
              </div>
            </div>
          ))}

          <div className="bg-white shadow-sm overflow-hidden">
            <div className="h-48 flex items-center justify-center bg-rose-50/60">
              <button
                onClick={send}
                disabled={sending}
                className="relative overflow-hidden px-7 h-12 rounded-full bg-rose-600 disabled:bg-[#5B1A2E] text-white text-sm font-semibold"
              >
                {sending && <BubbleSpinner />}
                {sending ? 'Envoi de votre demande…' : 'Envoyer ma demande'}
              </button>
            </div>
            <div className="p-4">
              <p className="font-serif text-xl text-charcoal-900">Les bulles de champagne</p>
              <p className="text-sm text-charcoal-500">Boutons d’envoi (cliquez pour tester)</p>
            </div>
          </div>
        </div>

        <h2 className="font-serif text-2xl text-charcoal-900 mt-12 mb-4">La fiche prestataire fantôme</h2>
        <VendorSkeletonList count={2} />
      </div>
    </div>
  );
}

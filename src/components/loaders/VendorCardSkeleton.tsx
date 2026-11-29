/** Fiche prestataire fantôme : même structure que les cartes de la liste, avec reflet rosé. */
export default function VendorCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-charcoal-100 overflow-hidden flex flex-col sm:flex-row" aria-hidden="true">
      <div className="lo-shimmer sm:w-48 h-44 sm:h-auto flex-shrink-0" style={{ borderRadius: 0 }} />
      <div className="flex-1 p-5 grid gap-2.5 content-start">
        <div className="lo-shimmer h-5 w-[55%]" />
        <div className="flex gap-1">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="lo-shimmer w-3.5 h-3.5 rounded-full" />)}</div>
        <div className="lo-shimmer h-3" />
        <div className="lo-shimmer h-3 w-[80%]" />
        <div className="flex justify-between items-center mt-2">
          <div className="lo-shimmer h-4 w-24" />
          <div className="lo-shimmer h-9 w-32 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function VendorSkeletonList({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-4" role="status" aria-label="Chargement des prestataires">
      {Array.from({ length: count }, (_, i) => <VendorCardSkeleton key={i} />)}
    </div>
  );
}

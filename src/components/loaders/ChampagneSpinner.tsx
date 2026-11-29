/** Mini bulles de champagne : remplace les spinners inline (boutons, champs, pastilles de statut). */
export default function ChampagneSpinner({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <span role="status" aria-label="Chargement" className={`lo-spinner ${className}`}>
      <s /><s /><s />
    </span>
  );
}

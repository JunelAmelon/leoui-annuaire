export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'elite';

export interface PlanConfig {
  id: SubscriptionTier;
  name: string;
  tagline: string;
  price: number;
  tierWeight: number;
  badgeLabel: string;
  badgeClasses: string;
  accentClass: string;
  features: string[];
  focus: string;
  audience: string;
  goals: string[];
  popular?: boolean;
}

export const PAID_PLANS: PlanConfig[] = [
  {
    id: 'starter',
    name: 'Le Oui Essentiel',
    tagline: 'Offre principale',
    focus: 'Acquisition',
    audience: 'Pour les indépendants qui veulent une présence professionnelle.',
    goals: ['Constituer votre base de contacts et développer votre réseau'],
    price: 49,
    tierWeight: 100,
    badgeLabel: 'Offre principale',
    badgeClasses: 'bg-stone-100 text-stone-700 border-stone-200',
    accentClass: 'border-stone-300',
    features: [
      'Référencement dans l\'annuaire',
      'Page professionnelle optimisée',
      'Présentation des prestations et portfolio',
      'Conseils de visibilité',
      'Accès aux outils professionnels disponibles',
      'Une mise en avant éditoriale collective selon le calendrier du média',
    ],
  },
  {
    id: 'pro',
    name: 'Le Oui Visibilité',
    tagline: 'Premium',
    focus: 'Récurrence',
    audience: 'Pour les professionnels qui veulent une présence digitale plus active.',
    goals: ['Installer une présence régulière et mesurer vos résultats chaque mois'],
    price: 149,
    tierWeight: 500,
    badgeLabel: 'Premium',
    badgeClasses: 'bg-blue-100 text-blue-700 border-blue-200',
    accentClass: 'border-blue-500',
    features: [
      'Tout Essentiel inclus',
      'Audit initial de présence digitale',
      'Optimisation de la présentation et des réseaux sociaux',
      '4 contenus par mois',
      '1 vidéo courte à partir des ressources fournies',
      'Calendrier éditorial',
      'Une mise en avant sur les canaux du média selon programmation',
      'Bilan mensuel des actions réalisées',
    ],
    popular: true,
  },
  {
    id: 'elite',
    name: 'Le Oui Signature',
    tagline: 'Accompagnement complet',
    focus: 'Délégation',
    audience: 'Pour les professionnels qui souhaitent déléguer davantage.',
    goals: ['Augmenter votre panier moyen et fidéliser vos clients'],
    price: 299,
    tierWeight: 1000,
    badgeLabel: 'Signature',
    badgeClasses: 'bg-amber-100 text-amber-700 border-amber-200',
    accentClass: 'border-amber-500',
    features: [
      'Tout Visibilité inclus',
      'Site internet',
      '8 contenus par mois',
      '2 vidéos courtes',
      'Gestion éditoriale de deux réseaux sociaux',
      'Optimisation Google Business Profile',
      'Accompagnement stratégique mensuel',
      'Une interview ou un portrait éditorial selon programmation',
    ],
  },
];

export const TIER_WEIGHTS: Record<SubscriptionTier, number> = {
  free: 0,
  starter: 100,
  pro: 500,
  elite: 1000,
};

export const TIER_BADGE: Record<SubscriptionTier, { label: string; classes: string } | null> = {
  free: null,
  starter: { label: 'Profil vérifié', classes: 'bg-stone-100 text-stone-600 border border-stone-200' },
  pro: { label: 'Recommandé', classes: 'bg-blue-100 text-blue-700 border border-blue-200' },
  elite: { label: 'Top Prestataire', classes: 'bg-amber-100 text-amber-700 border border-amber-200' },
};

export function computeVendorScore(vendor: any): number {
  const tier = (vendor.subscriptionTier || 'free') as SubscriptionTier;
  const tierWeight = TIER_WEIGHTS[tier] ?? 0;
  const rating = Number(vendor.rating || 0) * 20;
  const reviews = Math.min(Number(vendor.reviewCount || 0), 100);
  const weddings = Math.min(Number(vendor.weddingsCompleted || 0) * 0.5, 50);
  return tierWeight + Math.round(rating + reviews + weddings);
}

export function getPlanById(id: SubscriptionTier): PlanConfig | null {
  return PAID_PLANS.find(p => p.id === id) || null;
}

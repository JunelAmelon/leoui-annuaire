'use client';

import { VendorSkeletonList } from '@/components/loaders/VendorCardSkeleton';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useClientData } from '@/contexts/ClientDataContext';
import { getDocuments, updateDocument } from '@/lib/db';
import { VENDOR_CATEGORIES } from '@/lib/vendor-categories';
import CategoryPicker from '@/components/CategoryPicker';
import {
  Star, MapPin, Camera, ChevronLeft, ChevronRight,
  Heart, List, Grid3X3,
  Tag, CheckCircle2, Users,
} from 'lucide-react';
import VendorSearchAutocomplete from '@/components/VendorSearchAutocomplete';
import CityAutocompleteInput from '@/components/CityAutocompleteInput';
import VendorCardUnified from '@/components/VendorCardUnified';
import type { SubscriptionTier } from '@/lib/subscription-plans';

interface Vendor {
  id: string;
  uid?: string;
  name: string;
  category: string;
  location?: string;
  address?: string;
  rating?: number;
  reviewCount?: number;
  imageUrl?: string;
  images?: string[];
  photo?: string;
  startingPrice?: string;
  description?: string;
  email?: string;
  subscriptionTier?: SubscriptionTier;
  hasPromo?: boolean;
  vendorScore?: number;
}



const PRICE_OPTIONS = ['Moins de 500€', '500€ – 1 000€', '1 000€ – 2 000€', 'Plus de 2 000€'];
const SERVICE_OPTIONS = ['Séance d’engagement', 'Après le mariage', 'Album photo', 'Photos HD', 'Blu-ray / DVD'];
const PER_PAGE = 6;

export default function PrestatairesPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { client, loading: dataLoading, refresh } = useClientData();

  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(searchParams.get('cat') || 'Tous');
  const [search, setSearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [hasPromo, setHasPromo] = useState(false);
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [serviceFilters, setServiceFilters] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('recommandés');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);
  const [selectedVendorIds, setSelectedVendorIds] = useState<Set<string>>(new Set());
  const [selectedVendors, setSelectedVendors] = useState<Vendor[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);

  const togglePrice = (v: string) => setPriceFilters(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);
  const toggleService = (v: string) => setServiceFilters(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);

  const toggleFavorite = useCallback(async (id: string) => {
    const next = new Set(favorites);
    if (next.has(id)) next.delete(id); else next.add(id);
    setFavorites(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('favorite_vendor_ids', JSON.stringify(Array.from(next)));
    }
    if (client?.id) {
      try {
        await updateDocument('clients', client.id, { favorite_vendor_ids: Array.from(next) } as any);
        await refresh();
      } catch { /* ignore */ }
    }
  }, [favorites, client?.id, refresh]);

  useEffect(() => {
    const cat = searchParams.get('cat');
    if (cat) setCategory(cat);
  }, [searchParams]);

  // 🔄 Utiliser l'API avec ranking basé sur les formules
  useEffect(() => {
    fetch('/api/public/vendors')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok || !json?.ok) throw new Error(json?.error || 'Failed');
        const docs = Array.isArray(json.vendors) ? json.vendors : [];
        // Les vendors sont déjà triés par vendorScore (formule + note + avis)
        setVendors(docs as Vendor[]);
      })
      .catch(() => setVendors([]))
      .finally(() => setLoading(false));
  }, []);

  // Charger les prestataires déjà sélectionnés via collaborations
  useEffect(() => {
    if (!client?.id) return;
    getDocuments('collaborations', [{ field: 'client_id', operator: '==', value: client.id }])
      .then(collabs => {
        const ids = new Set((collabs as any[]).map(c => c.vendor_id).filter(Boolean) as string[]);
        setSelectedVendorIds(ids);
        // Charger le détail de ces vendors
        if (ids.size > 0) {
          getDocuments('vendors', [])
            .then(allVendors => {
              const sel = (allVendors as Vendor[]).filter(v => ids.has(v.id) || ids.has((v as any).uid));
              setSelectedVendors(sel);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [client?.id]);

  // Charger les favoris (clients puis localStorage)
  useEffect(() => {
    const fromClient = client?.favorite_vendor_ids;
    if (fromClient && fromClient.length > 0) {
      setFavorites(new Set(fromClient));
      return;
    }
    const stored = typeof window !== 'undefined' ? localStorage.getItem('favorite_vendor_ids') : null;
    if (stored) {
      try { setFavorites(new Set(JSON.parse(stored))); } catch {}
    }
  }, [client?.favorite_vendor_ids]);

  const parsePrice = (s: string) => { const n = (s || '').replace(/[^\d]/g, ''); return n ? parseInt(n) : 0; };

  // 🔄 Filtrer les vendors (déjà triés par l'API selon la formule)
  const baseVendors = useMemo(() => {
    return vendors.filter(v => {
      const q = search.toLowerCase();
      const matchSearch = !q || v.name.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
      const matchCity = !citySearch || (v.location || v.address || '').toLowerCase().includes(citySearch.toLowerCase());
      const matchPromo = !hasPromo || v.hasPromo;
      const price = parsePrice(v.startingPrice || '');
      const matchPrice = priceFilters.length === 0 || priceFilters.some(f => {
        if (f === 'Moins de 500€') return price > 0 && price < 500;
        if (f === '500€ – 1 000€') return price >= 500 && price < 1000;
        if (f === '1 000€ – 2 000€') return price >= 1000 && price < 2000;
        if (f === 'Plus de 2 000€') return price >= 2000;
        return true;
      });
      const matchService = serviceFilters.length === 0 ||
        serviceFilters.some(s => (v as any).services?.includes(s) || (v as any).tags?.includes(s));
      const matchSelected = !showSelectedOnly || selectedVendorIds.has(v.id) || selectedVendorIds.has((v as any).uid);
      const matchFavorites = !showFavoritesOnly || favorites.has(v.id) || favorites.has((v as any).uid);
      return matchSearch && matchCity && matchPromo && matchPrice && matchService && matchSelected && matchFavorites;
    });
  }, [vendors, search, citySearch, hasPromo, priceFilters, serviceFilters, showSelectedOnly, showFavoritesOnly, selectedVendorIds, favorites]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    baseVendors.forEach(v => { counts[v.category] = (counts[v.category] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  }, [baseVendors]);

  const stats = useMemo(() => {
    const top = categoryCounts.slice(0, 3);
    return [{ label: 'Prestataires', value: baseVendors.length }, ...top.map(([label, value]) => ({ label, value }))];
  }, [baseVendors, categoryCounts]);

  const filtered = useMemo(() => {
    return baseVendors
      .filter(v => category === 'Tous' || v.category === category)
      .sort((a, b) => {
        if (sortBy === 'note') return ((b as any).rating || 0) - ((a as any).rating || 0);
        if (sortBy === 'prix-asc') return parsePrice(a.startingPrice || '') - parsePrice(b.startingPrice || '');
        if (sortBy === 'prix-desc') return parsePrice(b.startingPrice || '') - parsePrice(a.startingPrice || '');
        // Par défaut: garder l'ordre de l'API (vendorScore = formule + note + avis)
        return (b.vendorScore || 0) - (a.vendorScore || 0);
      });
  }, [baseVendors, category, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const openProfile = useCallback((v: Vendor) => {
    router.push(`/espace-client/prestataires/${v.id}`);
  }, [router]);

  if (dataLoading || loading) return (
    <div className="space-y-5 animate-pulse">
      <div className="h-10 w-56 bg-white/60 rounded-xl" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => <div key={i} className="h-20 bg-white/60 rounded-2xl" />)}
      </div>
      <div className="flex gap-5">
        <div className="w-52 flex-shrink-0 hidden lg:block space-y-3">
          {[1,2,3,4].map(i => <div key={i} className="h-8 bg-white/60 rounded-xl" />)}
        </div>
        <div className="flex-1 space-y-4">
          <VendorSkeletonList count={3} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">

      {/* ── GREETING + SEARCH ROW ── */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-serif text-charcoal-900" style={{ fontSize: 'clamp(1.4rem, 2.5vw, 1.8rem)', fontWeight: 400, letterSpacing: '-0.01em' }}>
            {showFavoritesOnly ? 'Mes prestataires favoris' : showSelectedOnly ? 'Mes prestataires réservés' : category === 'Tous' ? 'Vos prestataires' : category}
          </h1>
          <p className="text-sm text-charcoal-500 mt-0.5">
            {filtered.length} prestataire{filtered.length !== 1 ? 's' : ''} {showFavoritesOnly ? 'favori' : showSelectedOnly ? 'réservé' : 'disponible'}{filtered.length !== 1 ? 's' : ''}
          </p>
        </div>
        {/* Search row */}
        <div className="flex items-center gap-2 flex-wrap">
          <VendorSearchAutocomplete
            placeholder="Nom, catégorie…"
            value={search}
            onValueChange={v => { setSearch(v); setPage(1); }}
            className="w-48"
            inputClassName="flex items-center border border-stone-200 rounded-xl bg-white shadow-sm"
          />
          <CityAutocompleteInput
            value={citySearch}
            onChange={v => { setCitySearch(v); setPage(1); }}
            placeholder="Ville…"
            showPostalCode={false}
            className="w-36"
            icon={false}
            inputClassName="border border-stone-200 rounded-xl shadow-sm w-full"
          />
          <button
            onClick={() => { setShowSelectedOnly(p => !p); setShowFavoritesOnly(false); setPage(1); }}
            disabled={selectedVendorIds.size === 0}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${
              showSelectedOnly
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-rose-600 text-white hover:bg-rose-700'
            } ${selectedVendorIds.size === 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
            title={selectedVendorIds.size === 0 ? 'Aucun prestataire réservé' : 'Afficher uniquement mes prestataires réservés'}
          >
            <Users className="w-3.5 h-3.5" />
            {showSelectedOnly ? 'Voir tous' : 'Voir mes réservés'}
          </button>
        </div>
      </div>

      {/* ── STATS STRIP ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map(({ label, value }) => (
          <button
            key={label}
            onClick={() => { if (label !== 'Prestataires') { setCategory(label); setPage(1); } }}
            className="bg-white rounded-2xl shadow-sm p-4 text-left hover:shadow-md transition-shadow"
          >
            <p className="font-serif text-charcoal-900 leading-none" style={{ fontSize: '1.75rem', fontWeight: 300 }}>{value}</p>
            <p className="text-xs text-charcoal-500 mt-1">{label}</p>
          </button>
        ))}
      </div>

      {/* ── CATEGORY PILLS ── */}
      <div className="flex items-center gap-3 pb-1">
        <CategoryPicker
          value={category === 'Tous' ? 'Tous' : category}
          onChange={v => { setCategory(v === 'Tous' ? 'Tous' : v); setPage(1); }}
          allLabel="Tous"
          className="w-auto"
        />
        {category !== 'Tous' && (
          <button
            onClick={() => { setCategory('Tous'); setPage(1); }}
            className="text-xs text-rose-600 hover:text-rose-700 font-medium whitespace-nowrap"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* ── MAIN CONTENT — sidebar + results ── */}
      <div className="flex gap-5 items-start">

        {/* LEFT SIDEBAR */}
        <aside className="w-52 flex-shrink-0 hidden lg:block" data-tour="filters">
          <div className="bg-white rounded-2xl shadow-sm p-4 space-y-5">
            <div>
              <p className="text-xs font-semibold text-charcoal-500 uppercase tracking-wider mb-3">Filtres</p>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-charcoal-700 flex items-center gap-2"><Tag className="w-3.5 h-3.5 text-rose-500" /> Promotions</span>
                <div onClick={() => setHasPromo(p => !p)} className={`w-10 h-5 rounded-full transition-colors cursor-pointer relative ${hasPromo ? 'bg-rose-600' : 'bg-stone-200'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${hasPromo ? 'left-5' : 'left-0.5'}`} />
                </div>
              </label>
              <label className="flex items-center justify-between cursor-pointer mt-3">
                <span className="text-sm text-charcoal-700 flex items-center gap-2"><Heart className="w-3.5 h-3.5 text-rose-500" /> Mes favoris</span>
                <div onClick={() => { setShowFavoritesOnly(p => !p); setShowSelectedOnly(false); setPage(1); }} className={`w-10 h-5 rounded-full transition-colors cursor-pointer relative ${showFavoritesOnly ? 'bg-rose-600' : 'bg-stone-200'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${showFavoritesOnly ? 'left-5' : 'left-0.5'}`} />
                </div>
              </label>
            </div>
            <div className="border-t border-stone-100 pt-4">
              <p className="text-xs font-semibold text-charcoal-500 uppercase tracking-wider mb-3">Prix</p>
              <div className="space-y-2">
                {PRICE_OPTIONS.map(opt => (
                  <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                    <input type="checkbox" checked={priceFilters.includes(opt)} onChange={() => togglePrice(opt)} className="w-3.5 h-3.5 rounded accent-charcoal-900" />
                    <span className="text-sm text-charcoal-600">{opt}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="border-t border-stone-100 pt-4">
              <p className="text-xs font-semibold text-charcoal-500 uppercase tracking-wider mb-3">Services</p>
              <div className="space-y-2">
                {SERVICE_OPTIONS.map(opt => (
                  <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                    <input type="checkbox" checked={serviceFilters.includes(opt)} onChange={() => toggleService(opt)} className="w-3.5 h-3.5 rounded accent-charcoal-900" />
                    <span className="text-sm text-charcoal-600">{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* RESULTS */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-charcoal-500">{filtered.length} résultat{filtered.length !== 1 ? 's' : ''}</p>
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
              <div className="flex w-fit bg-white rounded-xl border border-stone-200 overflow-hidden shadow-sm flex-shrink-0">
                <button onClick={() => setViewMode('list')} className={`px-3 py-2 flex items-center gap-1.5 text-sm transition-colors ${viewMode === 'list' ? 'bg-rose-600 text-white' : 'text-charcoal-600 hover:bg-stone-100'}`}>
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Liste</span>
                </button>
                <button onClick={() => setViewMode('grid')} className={`px-3 py-2 flex items-center gap-1.5 text-sm transition-colors ${viewMode === 'grid' ? 'bg-rose-600 text-white' : 'text-charcoal-600 hover:bg-stone-100'}`}>
                  <Grid3X3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Photos</span>
                </button>
              </div>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}
                className="w-full sm:w-auto bg-white border border-stone-200 rounded-xl px-3 py-2 text-sm text-charcoal-700 outline-none shadow-sm">
                <option value="recommandés">Recommandés</option>
                <option value="note">Note</option>
                <option value="prix-asc">Prix croissant</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm py-20 text-center">
              <p className="text-charcoal-500 font-medium">Aucun prestataire trouvé</p>
              <p className="text-sm text-charcoal-400 mt-1">Modifiez votre recherche ou vos filtres</p>
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-3">
              {paginated.map(vendor => (
                <VendorCardUnified
                  key={vendor.id}
                  id={vendor.id}
                  name={vendor.name}
                  category={vendor.category}
                  location={vendor.location || vendor.address}
                  rating={vendor.rating}
                  reviewCount={vendor.reviewCount}
                  imageUrl={vendor.imageUrl || vendor.images?.[0] || vendor.photo || ''}
                  images={vendor.images}
                  startingPrice={vendor.startingPrice}
                  subscriptionTier={vendor.subscriptionTier}
                  description={vendor.description}
                  hasPromo={vendor.hasPromo}
                  hrefBase="/espace-client/prestataires"
                  variant="horizontal"
                  showFavorite
                  isFavorite={favorites.has(vendor.id)}
                  onFavoriteToggle={toggleFavorite}
                  isReserved={selectedVendorIds.has(vendor.id) || selectedVendorIds.has((vendor as any).uid)}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {paginated.map(vendor => (
                <VendorCardUnified
                  key={vendor.id}
                  id={vendor.id}
                  name={vendor.name}
                  category={vendor.category}
                  location={vendor.location || vendor.address}
                  rating={vendor.rating}
                  reviewCount={vendor.reviewCount}
                  imageUrl={vendor.imageUrl || vendor.images?.[0] || vendor.photo || ''}
                  images={vendor.images}
                  startingPrice={vendor.startingPrice}
                  subscriptionTier={vendor.subscriptionTier}
                  description={vendor.description}
                  hasPromo={vendor.hasPromo}
                  hrefBase="/espace-client/prestataires"
                  variant="compact"
                  showFavorite
                  isFavorite={favorites.has(vendor.id)}
                  onFavoriteToggle={toggleFavorite}
                  isReserved={selectedVendorIds.has(vendor.id) || selectedVendorIds.has((vendor as any).uid)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="flex items-center gap-1 px-3 py-2 bg-white rounded-xl border border-stone-200 text-sm text-charcoal-600 hover:bg-stone-100 disabled:opacity-40 transition-colors shadow-sm">
                <ChevronLeft className="w-3.5 h-3.5" /> Préc.
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button key={p} onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-xl text-sm font-medium transition-colors shadow-sm ${
                    p === page ? 'bg-rose-600 text-white' : 'bg-white border border-stone-200 text-charcoal-700 hover:bg-stone-100'
                  }`}>{p}</button>
              ))}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="flex items-center gap-1 px-3 py-2 bg-white rounded-xl border border-stone-200 text-sm text-charcoal-600 hover:bg-stone-100 disabled:opacity-40 transition-colors shadow-sm">
                Suiv. <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}

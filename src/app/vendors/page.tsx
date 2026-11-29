'use client';

import PageLoader from '@/components/loaders/PageLoader';
import { VendorSkeletonList } from '@/components/loaders/VendorCardSkeleton';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Search, MapPin, Star, Heart, Zap, ChevronDown, Grid3X3, List, Tag, ChevronLeft, ChevronRight, Crown, ArrowRight, Gift } from 'lucide-react';
import { TIER_BADGE } from '@/lib/subscription-plans';
import type { SubscriptionTier } from '@/lib/subscription-plans';
import { VENDOR_CATEGORIES, categoryMatchValues } from '@/lib/vendor-categories';
import CategoryPicker from '@/components/CategoryPicker';
import VendorSearchAutocomplete from '@/components/VendorSearchAutocomplete';
import CityAutocompleteInput, { LocationSuggestion } from '@/components/CityAutocompleteInput';
import TitleDecoration from '@/components/market/TitleDecoration';

const bounceXKeyframes = `
@keyframes bounce-x {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(3px); }
}
`;

const PER_PAGE = 6;

async function resolveAreaCities(type: 'department' | 'region', code: string): Promise<string[]> {
  const base = 'https://geo.api.gouv.fr';
  const names = new Set<string>();
  try {
    if (type === 'department') {
      const res = await fetch(`${base}/departements/${encodeURIComponent(code)}/communes?fields=nom&limit=10000`);
      if (res.ok) {
        const data = await res.json();
        for (const c of data) names.add((c.nom as string).toLowerCase());
      }
    } else if (type === 'region') {
      const resDept = await fetch(`${base}/regions/${encodeURIComponent(code)}/departements`);
      if (!resDept.ok) return [];
      const depts = (await resDept.json()) as { code: string }[];
      await Promise.all(
        (depts || []).map(async (d) => {
          const res = await fetch(`${base}/departements/${encodeURIComponent(d.code)}/communes?fields=nom&limit=10000`);
          if (res.ok) {
            const data = await res.json();
            for (const c of data) names.add((c.nom as string).toLowerCase());
          }
        })
      );
    }
  } catch (e) {
    console.error('Failed to resolve area cities:', e);
  }
  return Array.from(names);
}

function VendorsPageContent() {
  const searchParams = useSearchParams();
  const catFromUrl = searchParams.get('cat');
  const [selectedCategory, setSelectedCategory] = useState(catFromUrl || 'Tous');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [priceFilters, setPriceFilters] = useState<string[]>([]);
  const [serviceFilters, setServiceFilters] = useState<string[]>([]);
  const [hasPromo, setHasPromo] = useState(false);
  const [hasAward, setHasAward] = useState(false);
  const [sortBy, setSortBy] = useState('recommandés');
  const [searchQuery, setSearchQuery] = useState('');
  const [allVendors, setAllVendors] = useState<any[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  const [cityFilter, setCityFilter] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationSuggestion | null>(null);
  const [areaCities, setAreaCities] = useState<Set<string>>(new Set());
  const [areaLoading, setAreaLoading] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleSection = (key: string) =>
    setCollapsed(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const parsePrice = (priceStr: string): number => {
    const num = (priceStr || '').replace(/[^\d]/g, '');
    return num ? parseInt(num) : 0;
  };

  const togglePrice = (v: string) =>
    setPriceFilters(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);
  const toggleService = (v: string) =>
    setServiceFilters(prev => prev.includes(v) ? prev.filter(x => x !== v) : [...prev, v]);

  useEffect(() => {
    const minDelay = new Promise((r) => setTimeout(r, 700));
    fetch('/api/public/vendors')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok || !json?.ok) throw new Error(json?.error || 'Failed');
        const vendors = Array.isArray(json.vendors) ? json.vendors : [];
        setAllVendors(vendors);
      })
      .catch(() => setAllVendors([]))
      .finally(() => minDelay.then(() => setVendorsLoading(false)));
  }, []);

  // Update selected category when URL changes
  useEffect(() => {
    const cat = searchParams.get('cat');
    if (cat) {
      setSelectedCategory(cat);
    }
  }, [searchParams]);

  // Update city / region filter when URL changes
  useEffect(() => {
    const city = searchParams.get('city') || '';
    const locType = searchParams.get('locType') as 'city' | 'department' | 'region' | null;
    const locCode = searchParams.get('locCode') || '';
    if (city) {
      setCityFilter(city);
    }
    if (locType && locCode && locType !== 'city') {
      const labelSuffix = locType === 'department' ? 'département' : 'région';
      setSelectedLocation({ type: locType, name: city, code: locCode, label: `${city} (${labelSuffix})` });
    } else {
      setSelectedLocation(null);
    }
  }, [searchParams]);

  // Resolve area communes when a department or region is selected
  useEffect(() => {
    if (!selectedLocation) {
      setAreaCities(new Set());
      return;
    }
    if (selectedLocation.type === 'city') {
      setAreaCities(new Set([selectedLocation.name.toLowerCase()]));
      return;
    }
    let cancelled = false;
    setAreaLoading(true);
    resolveAreaCities(selectedLocation.type, selectedLocation.code)
      .then((names) => {
        if (!cancelled) setAreaCities(new Set(names));
      })
      .finally(() => {
        if (!cancelled) setAreaLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedLocation]);

  // Update search query when URL changes
  useEffect(() => {
    const q = searchParams.get('q');
    if (q) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  const priceOptions = ['Moins de 500€', '500€ - 1 000€', '1 000€ - 1 500€', 'Plus de 1 500€'];
  const serviceOptions = ['Séance d\'engagement', 'Après le mariage', 'Album photo', 'Album digital', 'Photos haute résolution', 'Blu-ray / DVD'];

  const categoryMapping: Record<string, string[]> = {};
  VENDOR_CATEGORIES.forEach(c => { categoryMapping[c] = categoryMatchValues(c); });

  const normalizedLocation = (loc: string) => (loc || '').split(',')[0].trim().toLowerCase();

  const filteredVendors = allVendors
    .filter(v => {
      const possibleMatches = categoryMapping[selectedCategory] || categoryMatchValues(selectedCategory);
      const matchCategory = selectedCategory === 'Tous' || possibleMatches.some(cat => 
        v.category?.toLowerCase().includes(cat.toLowerCase())
      );
      const matchPromo = !hasPromo || v.hasPromo;
      const matchAward = !hasAward || (v as any).weddingAward || (v as any).award;
      const matchSearch = !searchQuery || v.name.toLowerCase().includes(searchQuery.toLowerCase()) || v.category.toLowerCase().includes(searchQuery.toLowerCase());

      let matchCity = true;
      if (cityFilter) {
        const cityName = normalizedLocation(v.location);
        if (selectedLocation && (selectedLocation.type === 'region' || selectedLocation.type === 'department')) {
          matchCity = areaCities.size > 0 && areaCities.has(cityName);
        } else {
          matchCity = v.location?.toLowerCase().includes(cityFilter.toLowerCase());
        }
      }

      const price = parsePrice(v.startingPrice);
      const matchPrice = priceFilters.length === 0 || priceFilters.some(f => {
        if (f === 'Moins de 500€') return price > 0 && price < 500;
        if (f === '500€ - 1 000€') return price >= 500 && price < 1000;
        if (f === '1 000€ - 1 500€') return price >= 1000 && price < 1500;
        if (f === 'Plus de 1 500€') return price >= 1500;
        return true;
      });
      const matchRating = !ratingFilter || (v.rating || 0) >= ratingFilter;
      const matchService = serviceFilters.length === 0 ||
        serviceFilters.some(s => (v as any).services?.includes(s) || (v as any).tags?.includes(s));
      return matchCategory && matchPromo && matchAward && matchSearch && matchCity && matchPrice && matchRating && matchService;
    })
    .sort((a, b) => {
      if (sortBy === 'note') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'prix-asc') return parsePrice(a.startingPrice) - parsePrice(b.startingPrice);
      if (sortBy === 'prix-desc') return parsePrice(b.startingPrice) - parsePrice(a.startingPrice);
      return (b.vendorScore || 0) - (a.vendorScore || 0);
    });

  const totalPages = Math.max(1, Math.ceil(filteredVendors.length / PER_PAGE));
  const pagedVendors = filteredVendors.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);

  const handleCityChange = (v: string) => {
    setCityFilter(v);
    setCurrentPage(1);
    if (selectedLocation && v !== selectedLocation.name) {
      setSelectedLocation(null);
    }
  };

  const handleCitySelect = (loc: LocationSuggestion) => {
    setCityFilter(loc.name);
    setSelectedLocation(loc.type === 'city' ? null : loc);
    setCurrentPage(1);
  };

  return (
    <div className="min-h-screen bg-white">
      <style>{bounceXKeyframes}</style>
      <Header />

      {/* HERO — même dégradé et style calligraphique */}
      <section className="relative overflow-hidden bg-charcoal-900" style={{ minHeight: '380px' }}>
        <div className="absolute inset-0">
          <img
            src="https://images.pexels.com/photos/32291227/pexels-photo-32291227.jpeg"
            alt="Prestataires de mariage"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#5B1A2E]/95 via-[#5B1A2E]/75 sm:via-[#5B1A2E]/60 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-body-sm text-white/60 mb-4">
              <Link href="/" className="hover:text-white transition-colors">Accueil</Link>
              <span>/</span>
              <span className="text-white/90">{selectedCategory === 'Tous' ? 'Tous les prestataires' : selectedCategory}</span>
            </div>
            <h1 className="font-serif text-white mb-3" style={{ fontSize: 'clamp(2rem, 3.8vw, 3.2rem)', fontWeight: 400, lineHeight: 1.15 }}>
              {selectedCategory === 'Tous' ? (
                <>
                  Prestataires de{' '}
                  <span className="relative inline-block">
                    mariage
                    <TitleDecoration />
                  </span>
                </>
              ) : (
                <>
                  {selectedCategory} de{' '}
                  <span className="relative inline-block">
                    mariage
                    <TitleDecoration />
                  </span>
                </>
              )}
            </h1>
            <p className="text-white/85 mb-7 max-w-lg text-sm sm:text-base leading-relaxed font-light">
              Choisir le bon prestataire est essentiel pour capturer l'essence de votre union. Explorez notre sélection et trouvez celui qui saura mettre en lumière votre amour unique.
            </p>
            {/* Search bar matching LeOui Market style (pilule blanche slim) */}
            <div className="flex flex-col sm:flex-row items-stretch bg-white compact-search rounded-2xl sm:rounded-full p-1 shadow-soft-xl max-w-lg">
              <div className="flex items-center flex-[1.4] px-3 border-b sm:border-b-0 sm:border-r border-charcoal-100">
                <VendorSearchAutocomplete
                  placeholder={selectedCategory === 'Tous' ? 'Photographe, traiteur...' : selectedCategory + '...'}
                  value={searchQuery}
                  onValueChange={v => { setSearchQuery(v); setCurrentPage(1); }}
                  dropdownPosition="top"
                  maxHeight="max-h-48"
                  className="w-full"
                  inputClassName="flex items-center bg-transparent !border-transparent py-1.5 text-[13px] text-charcoal-900 placeholder-charcoal-400 focus:!ring-0"
                  showIcon
                />
              </div>
              <CityAutocompleteInput
                value={cityFilter}
                onChange={handleCityChange}
                onSelectLocation={handleCitySelect}
                types="all"
                dropdownPosition="top"
                maxHeight="max-h-48"
                placeholder="Où ? Ville, département..."
                icon
                showPostalCode={false}
                className="flex-1"
                inputClassName="!border-transparent !bg-transparent focus:!ring-0 focus:!border-transparent py-1.5 text-[13px]"
              />
              <button
                onClick={() => setCurrentPage(1)}
                className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-5 py-2 rounded-xl sm:rounded-full text-[13px] transition-colors flex-shrink-0"
              >
                Rechercher
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Category filter pills */}
      <div className="bg-white border-b border-charcoal-100 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-2 overflow-x-auto py-3">
            {['Tous', ...VENDOR_CATEGORIES].map(cat => (
              <button
                key={cat}
                onClick={() => { setSelectedCategory(cat); setCurrentPage(1); }}
                className={`px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 rounded-full ${
                  selectedCategory === cat
                    ? 'bg-rose-600 text-white'
                    : 'bg-charcoal-50 text-charcoal-700 hover:bg-charcoal-100 border border-charcoal-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex gap-8 items-start">

          {/* LEFT SIDEBAR */}
          <aside className="w-56 flex-shrink-0 hidden lg:block">
            {/* Filtres spéciaux */}
            <div className="mb-6">
              <button
                type="button"
                onClick={() => toggleSection('speciaux')}
                aria-expanded={!collapsed.has('speciaux')}
                className="flex items-center justify-between w-full text-sm font-semibold text-charcoal-900 mb-3"
              >
                <span>Filtres spéciaux</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${collapsed.has('speciaux') ? '-rotate-90' : ''}`} />
              </button>
              {!collapsed.has('speciaux') && (
              <div className="space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm text-charcoal-700 flex items-center gap-2">
                    <Tag className="w-3.5 h-3.5 text-rose-500" /> Promotions
                  </span>
                  <div
                    onClick={() => setHasPromo(p => !p)}
                    className={`w-10 h-5 rounded-full transition-colors cursor-pointer relative ${hasPromo ? 'bg-rose-600' : 'bg-charcoal-200'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${hasPromo ? 'left-5' : 'left-0.5'}`} />
                  </div>
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-sm text-charcoal-700 flex items-center gap-2">
                    <Star className="w-3.5 h-3.5 text-amber-400" /> Gagnants Wedding Awards
                  </span>
                  <div
                    onClick={() => setHasAward(p => !p)}
                    className={`w-10 h-5 rounded-full transition-colors cursor-pointer relative ${hasAward ? 'bg-rose-600' : 'bg-charcoal-200'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${hasAward ? 'left-5' : 'left-0.5'}`} />
                  </div>
                </label>
              </div>
              )}
            </div>

            <div className="border-t border-charcoal-100 pt-5 mb-5">
              <button
                type="button"
                onClick={() => toggleSection('prix')}
                aria-expanded={!collapsed.has('prix')}
                className="flex items-center justify-between w-full text-sm font-semibold text-charcoal-900 mb-3"
              >
                <span>Prix</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${collapsed.has('prix') ? '-rotate-90' : ''}`} />
              </button>
              {!collapsed.has('prix') && (
              <div className="space-y-2">
                {priceOptions.map(opt => (
                  <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={priceFilters.includes(opt)}
                      onChange={() => togglePrice(opt)}
                      className="w-4 h-4 rounded border-charcoal-300 text-rose-600 accent-rose-600"
                    />
                    <span className="text-sm text-charcoal-700">{opt}</span>
                  </label>
                ))}
              </div>
              )}
            </div>

            <div className="border-t border-charcoal-100 pt-5 mb-5">
              <button
                type="button"
                onClick={() => toggleSection('services')}
                aria-expanded={!collapsed.has('services')}
                className="flex items-center justify-between w-full text-sm font-semibold text-charcoal-900 mb-3"
              >
                <span>Services</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${collapsed.has('services') ? '-rotate-90' : ''}`} />
              </button>
              {!collapsed.has('services') && (
              <div className="space-y-2">
                {serviceOptions.map(opt => (
                  <label key={opt} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceFilters.includes(opt)}
                      onChange={() => toggleService(opt)}
                      className="w-4 h-4 rounded border-charcoal-300 text-rose-600 accent-rose-600"
                    />
                    <span className="text-sm text-charcoal-700">{opt}</span>
                  </label>
                ))}
              </div>
              )}
            </div>

            <div className="border-t border-charcoal-100 pt-5">
              <button
                type="button"
                onClick={() => toggleSection('note')}
                aria-expanded={!collapsed.has('note')}
                className="flex items-center justify-between w-full text-sm font-semibold text-charcoal-900 mb-3"
              >
                <span>Note minimum</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${collapsed.has('note') ? '-rotate-90' : ''}`} />
              </button>
              {!collapsed.has('note') && (
              <div className="space-y-2">
                {([{label: '4.5+ étoiles', val: 4.5}, {label: '4.0+ étoiles', val: 4.0}, {label: '3.5+ étoiles', val: 3.5}] as const).map(opt => (
                  <label key={opt.label} className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ratingFilter === opt.val}
                      onChange={() => { setRatingFilter(ratingFilter === opt.val ? null : opt.val); setCurrentPage(1); }}
                      className="w-4 h-4 rounded border-charcoal-300 accent-rose-600"
                    />
                    <span className="text-sm text-charcoal-700">{opt.label}</span>
                  </label>
                ))}
              </div>
              )}
            </div>
          </aside>

          {/* MAIN RESULTS */}
          <main className="flex-1 min-w-0">
            {/* Results bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <p className="text-sm font-semibold text-charcoal-700 uppercase tracking-wide">
                {vendorsLoading || areaLoading ? 'Chargement…' : `${filteredVendors.length.toLocaleString()} résultats`}
                {selectedLocation && selectedLocation.type !== 'city' && !areaLoading && (
                  <span className="ml-2 normal-case text-charcoal-500 font-normal">{selectedLocation.label}</span>
                )}
              </p>
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
                {/* View toggle */}
                <div className="flex w-fit border border-charcoal-200 rounded-lg overflow-hidden flex-shrink-0">
                  <button
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-2 flex items-center gap-1.5 text-sm transition-colors ${viewMode === 'list' ? 'bg-rose-600 text-white' : 'text-charcoal-600 hover:bg-charcoal-50'}`}
                  >
                    <List className="w-4 h-4" />
                    <span className="hidden sm:inline">Liste</span>
                  </button>
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`px-3 py-2 flex items-center gap-1.5 text-sm transition-colors ${viewMode === 'grid' ? 'bg-rose-600 text-white' : 'text-charcoal-600 hover:bg-charcoal-50'}`}
                  >
                    <Grid3X3 className="w-4 h-4" />
                    <span className="hidden sm:inline">Photos</span>
                  </button>
                </div>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="w-full sm:w-auto border border-charcoal-200 rounded-lg px-3 py-2 text-sm text-charcoal-700 bg-white outline-none focus:ring-2 focus:ring-rose-200"
                >
                  <option value="recommandés">Recommandés</option>
                  <option value="note">Note</option>
                  <option value="prix-asc">Prix croissant</option>
                  <option value="prix-desc">Prix décroissant</option>
                </select>
              </div>
            </div>

            {vendorsLoading ? (
              <VendorSkeletonList count={6} />
            ) : filteredVendors.length === 0 ? (
              <div className="bg-white rounded-2xl border border-charcoal-100 py-20 text-center">
                <p className="text-charcoal-500 font-medium">Aucun prestataire trouvé</p>
                <p className="text-sm text-charcoal-400 mt-1">Modifiez votre recherche ou vos filtres</p>
              </div>
            ) : viewMode === 'list' ? (
              <div className="space-y-4">
                {pagedVendors.map((vendor: any) => (
                  <article key={vendor.id} className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col sm:flex-row border-0 sm:border sm:border-charcoal-100">
                    {/* Image */}
                    <Link href={`/vendors/${vendor.id}`} className="sm:w-48 h-44 sm:h-auto flex-shrink-0 overflow-hidden relative">
                      <img
                        src={vendor.imageUrl}
                        alt={vendor.name}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                      />
                      {(() => {
                        const tier = (vendor.subscriptionTier || 'free') as SubscriptionTier;
                        const badge = TIER_BADGE[tier];
                        return badge ? (
                          <span className={`absolute top-2 left-2 px-2 py-0.5 text-xs font-semibold rounded-full border flex items-center gap-1 ${badge.classes}`}>
                            <Crown className="w-2.5 h-2.5" />{badge.label}
                          </span>
                        ) : null;
                      })()}
                    </Link>

                    {/* Content */}
                    <div className="flex-1 p-5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-1">
                          <Link href={`/vendors/${vendor.id}`}>
                            <h3 className="font-serif text-heading-md text-charcoal-900 hover:text-rose-600 transition-colors">
                              {vendor.name}
                            </h3>
                          </Link>
                          <button className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-rose-50 transition-colors ml-2 flex-shrink-0">
                            <Heart className="w-4 h-4 text-charcoal-400 hover:text-rose-500" />
                          </button>
                        </div>
                        {vendor.hasPromo && (
                          <p className="text-xs font-medium text-rose-600 flex items-center gap-1.5 mb-2">
                            <Gift className="w-3 h-3" /> Promo en cours
                          </p>
                        )}
                        <div className="flex items-center gap-2 mb-1.5">
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-3.5 h-3.5 ${i < Math.floor(vendor.rating) ? 'text-amber-400 fill-amber-400' : 'text-charcoal-200'}`} />
                            ))}
                          </div>
                          <span className="text-sm font-semibold text-charcoal-900">{vendor.rating}</span>
                          <span className="text-sm text-charcoal-500">({vendor.reviewCount})</span>
                          <span className="text-charcoal-300">·</span>
                          <span className="text-sm text-charcoal-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {vendor.location}
                          </span>
                        </div>
                        <p className="text-sm text-charcoal-600 line-clamp-2 leading-relaxed">
                          {vendor.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-4 pt-3 border-t border-charcoal-100 gap-2">
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-sm text-charcoal-700 flex items-center gap-1.5 font-medium">
                            À partir de <span className="text-charcoal-900 font-semibold">{vendor.startingPrice}</span>
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-2 flex-shrink-0">
                          <span className="hidden sm:flex text-xs text-charcoal-500 items-center gap-1">
                            <Zap className="w-3 h-3 text-amber-500" /> Réponse en {vendor.responseTime}
                          </span>
                          <Link
                            href={`/vendors/${vendor.id}`}
                            className="group inline-flex items-center justify-center gap-1.5 bg-white border border-rose-200 text-charcoal-700 hover:border-rose-400 hover:bg-rose-50 font-medium px-3 sm:px-4 py-2 rounded-full text-sm transition-all duration-200 shadow-sm hover:shadow-md whitespace-nowrap flex-shrink-0"
                          >
                            <span className="hidden sm:inline">Voir le profil</span>
                            <span className="sm:hidden text-xs">Voir profil</span>
                            <span className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 bg-rose-100 rounded-full group-hover:bg-rose-500 transition-colors duration-200 flex-shrink-0">
                              <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 text-rose-500 group-hover:text-white animate-[bounce-x_1s_ease-in-out_infinite]" />
                            </span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {pagedVendors.map((vendor: any) => (
                  <Link key={vendor.id} href={`/vendors/${vendor.id}`} className="group block">
                    <article className="relative h-64 rounded-2xl overflow-hidden shadow-soft hover:shadow-soft-lg transition-all duration-300">
                      <img src={vendor.imageUrl} alt={vendor.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} className={`w-3 h-3 ${i < Math.floor(vendor.rating) ? 'text-amber-400 fill-amber-400' : 'text-white/25'}`} />
                            ))}
                          </div>
                          <span className="text-xs text-white/80 font-medium">{vendor.rating}</span>
                        </div>
                        {vendor.hasPromo && (
                          <p className="text-xs text-rose-300 font-medium truncate flex items-center gap-1 mb-0.5">
                            <Gift className="w-3 h-3" /> Promo en cours
                          </p>
                        )}
                        <p className="text-white font-semibold text-sm truncate">{vendor.name}</p>
                        <p className="text-xs text-white/70 truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {vendor.location}
                        </p>
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="flex items-center gap-1 px-4 py-2 border border-charcoal-200 rounded-lg text-sm text-charcoal-600 hover:bg-charcoal-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" /> Précédent
                  </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p)}
                    className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                        p === currentPage ? 'bg-rose-600 text-white' : 'border border-charcoal-200 text-charcoal-700 hover:bg-charcoal-50'
                      }`}
                  >
                    {p}
                  </button>
                ))}
                <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="flex items-center gap-1 px-4 py-2 border border-charcoal-200 rounded-lg text-sm text-charcoal-600 hover:bg-charcoal-50 disabled:opacity-40 transition-colors"
                  >
                    Suivant <ChevronRight className="w-4 h-4" />
                  </button>
              </div>
            )}
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}

// Wrapper component with Suspense
export default function VendorsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white flex items-center justify-center">
        <PageLoader variant="toast" className="!py-8" />
      </div>
    }>
      <VendorsPageContent />
    </Suspense>
  );
}

'use client';

import ChampagneSpinner from '@/components/loaders/ChampagneSpinner';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CityAutocompleteInput from '@/components/CityAutocompleteInput';
import { VENDOR_CATEGORY_GROUPS } from '@/lib/vendor-categories';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import {
  ArrowRight, Star, MessageCircle, Loader2, X,
} from 'lucide-react';
import TitleDecoration from '@/components/market/TitleDecoration';

// --- DATA CONSTANTS ---

const STATS = [
  { value: '2,400+', label: 'Prestataires actifs' },
  { value: '50K+', label: 'Couples fiancés' },
  { value: '€4.2K', label: 'Panier moyen' },
  { value: '35%', label: 'Taux conversion' },
];


const FAQS = [
  {
    q: 'Comment puis-je m\'inscrire ?',
    a: 'L\'inscription se fait en ligne en quelques minutes. Créez votre compte, complétez votre profil avec photos et description, et commencez à recevoir des demandes dès aujourd\'hui.'
  },
  {
    q: 'Quand vais-je recevoir mes premiers leads ?',
    a: 'La plupart de nos prestataires reçoivent leur première demande sous 48h après l\'activation de leur profil. La visibilité dépend de votre localisation et de votre catégorie.'
  },
  {
    q: 'Puis-je changer de formule à tout moment ?',
    a: 'Oui, vous pouvez upgrader ou downgrader votre abonnement à tout moment. La modification prend effet immédiatement.'
  },
  {
    q: 'Comment sont qualifiés les couples ?',
    a: 'Les couples vérifient leur identité et indiquent leur budget, date et lieu de mariage. Vous ne recevez que des demandes correspondant à vos critères.'
  },
  {
    q: 'Y a-t-il un engagement de durée ?',
    a: 'Non, tous nos abonnements sont sans engagement. Vous pouvez résilier à tout moment depuis votre espace prestataire.'
  },
];

// --- SUB-COMPONENTS ---

function FAQItem({ index, question, answer, isOpen, onClick }: { index: number; question: string; answer: string; isOpen: boolean; onClick: () => void }) {
  return (
    <div className="border-b border-stone-200 last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        aria-expanded={isOpen}
        className="w-full flex items-baseline gap-5 py-5 text-left group"
      >
        <span
          className={`text-lg leading-none tabular-nums select-none transition-colors ${
            isOpen ? 'text-rose-500' : 'text-[#EBD5DC] group-hover:text-rose-300'
          }`}
          style={{ fontFamily: "'Bodoni Moda', 'Didot', serif" }}
        >
          {String(index + 1).padStart(2, '0')}
        </span>
        <span
          className={`flex-1 font-serif text-lg sm:text-xl leading-snug transition-colors ${
            isOpen ? 'text-rose-700' : 'text-charcoal-900 group-hover:text-rose-700'
          }`}
        >
          {question}
        </span>
        <span
          className={`text-2xl leading-none font-light transition-transform duration-200 ${
            isOpen ? 'text-rose-600 rotate-45' : 'text-charcoal-300 group-hover:text-rose-500'
          }`}
        >
          +
        </span>
      </button>
      {isOpen && (
        <p className="pb-6 pl-9 sm:pl-10 pr-4 text-[15px] leading-relaxed text-charcoal-500 italic" style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.1rem' }}>
          {answer}
        </p>
      )}
    </div>
  );
}

// --- MAIN COMPONENT ---

export default function VendorJoinPage() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: '', lastName: '', businessName: '', category: '', city: '', email: '', phone: '', password: '', terms: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [platformStats, setPlatformStats] = useState<{ vendorsCount: number; weddingsCount: number } | null>(null);

  useEffect(() => {
    fetch('/api/public/stats')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok || !json?.ok) throw new Error(json?.error || 'Failed');
        setPlatformStats({
          vendorsCount: Number(json.vendorsCount || 0),
          weddingsCount: Number(json.weddingsCount || 0),
        });
      })
      .catch(() => setPlatformStats(null));
  }, []);

  const setField = (field: string, value: string | boolean) => setForm(p => ({ ...p, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.terms) { setError('Vous devez accepter les conditions d\'utilisation.'); return; }
    if (form.password.length < 8) { setError('Le mot de passe doit contenir au moins 8 caractères.'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register-vendor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          name: `${form.firstName} ${form.lastName}`.trim(),
          businessName: form.businessName,
          category: form.category,
          city: form.city,
          phone: form.phone,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Erreur lors de l\'inscription');
      await signInWithCustomToken(auth, data.customToken);
      router.push('/espace-prestataire');
    } catch (e: any) {
      setError(e?.message || 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-white">
      <Header />

      {/* HERO — Harmonized Style */}
      <section className="relative overflow-hidden bg-charcoal-900" style={{ minHeight: '580px' }}>
        <div className="absolute inset-0">
          <img
            src="https://images.pexels.com/photos/31953104/pexels-photo-31953104.jpeg?auto=compress&cs=tinysrgb&w=1920"
            alt="Espace prestataire"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#5B1A2E]/95 via-[#5B1A2E]/75 sm:via-[#5B1A2E]/60 to-black/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-3xl">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-white/60 mb-4">
              <Link href="/" className="hover:text-white transition-colors">Accueil</Link>
              <span>/</span>
              <span className="text-white/90">Espace prestataire</span>
            </div>

            {/* Title */}
            <h1 className="font-serif text-white mb-3" style={{ fontSize: 'clamp(2.1rem, 4vw, 3.5rem)', fontWeight: 400, lineHeight: 1.15 }}>
              Développez votre activité de{' '}
              <span className="relative inline-block">
                mariage
                <TitleDecoration />
              </span>
              <span className="block italic text-champagne-300 mt-1">avec LeOui.net</span>
            </h1>

            {/* Subtitle */}
            <p className="text-white/85 text-base sm:text-lg mb-6 max-w-xl leading-relaxed font-light">
              Rejoignez la communauté de professionnels du mariage. Recevez des demandes qualifiées et gérez votre activité depuis un seul espace.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 mb-8">
              <a
                href="#register"
                className="inline-flex items-center justify-center gap-2 bg-white hover:bg-rose-50 text-charcoal-900 font-semibold px-6 py-3 rounded-xl transition-colors"
              >
                Créer mon profil <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#comment-ca-marche"
                className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-medium px-6 py-3 rounded-xl transition-colors"
              >
                Découvrir comment ça marche
              </a>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap gap-6 sm:gap-8">
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  {['https://images.pexels.com/photos/1181686/pexels-photo-1181686.jpeg?w=100',
                    'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?w=100',
                    'https://images.pexels.com/photos/3764119/pexels-photo-3764119.jpeg?w=100',
                    'https://images.pexels.com/photos/2379005/pexels-photo-2379005.jpeg?w=100'
                  ].map((src, i) => (
                    <img key={i} src={src} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-rose-600" />
                  ))}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    {[1,2,3,4,5].map((i) => (
                      <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                    ))}
                    <span className="text-white/80 text-sm ml-1">4.8</span>
                  </div>
                  <p className="text-white/50 text-xs">Recommandé par 2,400+ pros</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATS — ligne éditoriale, grands chiffres Bodoni */}
      <section className="bg-white border-b border-stone-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-y-10 md:gap-x-0 md:divide-x md:divide-stone-200">
            {STATS.map((stat, i) => (
              <div key={i} className="md:px-8 md:first:pl-0 md:last:pr-0">
                <p
                  className="text-4xl sm:text-5xl leading-none tracking-tight"
                  style={{ fontFamily: "'Bodoni Moda', 'Didot', serif", color: i === STATS.length - 1 ? '#E11D48' : '#1C1614' }}
                >
                  {stat.value}
                </p>
                <p className="mt-3 text-[11px] font-semibold tracking-[0.18em] uppercase text-charcoal-400">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BENEFITS — 3 piliers impactants */}
      <section className="py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-rose-600 text-xs font-medium tracking-[0.2em] uppercase mb-4 block">Pourquoi nous rejoindre</span>
            <h2 className="font-display text-3xl sm:text-4xl text-charcoal-900 mb-4">
              Trois raisons de vous lancer
            </h2>
            <p className="text-charcoal-500 max-w-lg mx-auto">
              Des outils concrets pour développer votre activité sans complexité.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
            {[
              {
                n: '01',
                tag: 'Visibilité ciblée',
                img: 'https://images.pexels.com/photos/37710459/pexels-photo-37710459.jpeg?auto=compress&cs=tinysrgb&w=600',
                title: 'Apparaissez où ça compte',
                text: 'Votre profil est visible par les couples qui recherchent activement vos services dans votre région. Pas de visiteurs passifs, que des prospects qualifiés.',
              },
              {
                n: '02',
                tag: 'Demandes qualifiées',
                img: 'https://images.pexels.com/photos/9870230/pexels-photo-9870230.jpeg?auto=compress&cs=tinysrgb&w=600',
                title: 'Recevez les bons contacts',
                text: 'Chaque demande inclut le budget, la date et les besoins précis du couple. Fini les échanges interminables qui ne mènent nulle part.',
              },
              {
                n: '03',
                tag: 'Gestion simplifiée',
                img: 'https://images.pexels.com/photos/590022/pexels-photo-590022.jpeg?auto=compress&cs=tinysrgb&w=600',
                title: 'Tout centralisé',
                text: 'Contrats, planning et messagerie dans un seul espace. Gagnez du temps sur l\u2019administratif pour vous concentrer sur vos prestations.',
              },
            ].map((p) => (
              <article key={p.n} className="group">
                <div className="relative overflow-hidden aspect-[4/3] bg-stone-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.img}
                    alt={p.tag}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <span className="absolute top-4 left-4 px-2.5 py-1 bg-white/95 text-[10px] font-semibold tracking-[0.18em] uppercase text-rose-700">
                    {p.tag}
                  </span>
                </div>
                <div className="flex items-baseline gap-3 border-t border-charcoal-900/10 pt-5 mt-5">
                  <span
                    className="text-3xl leading-none select-none text-[#EBD5DC] group-hover:text-rose-300 transition-colors"
                    style={{ fontFamily: "'Bodoni Moda', 'Didot', serif" }}
                  >
                    {p.n}
                  </span>
                  <h3 className="font-serif text-xl text-charcoal-900">{p.title}</h3>
                </div>
                <p className="text-sm text-charcoal-500 leading-relaxed mt-2.5">{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS — Conversion oriented */}
      <section id="comment-ca-marche" className="py-20 lg:py-24 px-4 sm:px-6 bg-stone-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <span className="text-rose-600 text-xs font-medium tracking-[0.2em] uppercase mb-4 block">Comment ça marche</span>
            <h2 className="font-display text-3xl sm:text-4xl text-charcoal-900 mb-4">
              Trois étapes pour décrocher vos premiers clients
            </h2>
            <p className="text-charcoal-500 max-w-2xl mx-auto">
              Un processus pensé pour vous faire gagner du temps et convertir plus de couples.
            </p>
          </div>

          <div className="space-y-14 lg:space-y-20">
            {[
              {
                n: '01',
                tag: 'Inscription',
                img: 'https://images.pexels.com/photos/1264210/pexels-photo-1264210.jpeg?auto=compress&cs=tinysrgb&w=900',
                title: 'Créez votre profil',
                text: 'Photos, portfolio, tarifs, disponibilités : montrez votre savoir-faire aux couples qui recherchent exactement ce que vous proposez.',
              },
              {
                n: '02',
                tag: 'Mise en relation',
                img: 'https://images.pexels.com/photos/2253870/pexels-photo-2253870.jpeg?auto=compress&cs=tinysrgb&w=900',
                title: 'Recevez des demandes qualifiées',
                text: 'Date, lieu, budget, nombre d\u2019invités : chaque demande contient les informations dont vous avez besoin pour répondre en 1 clic.',
              },
              {
                n: '03',
                tag: 'Réservation',
                img: 'https://images.pexels.com/photos/33642063/pexels-photo-33642063.jpeg?auto=compress&cs=tinysrgb&w=900',
                title: 'Convertissez',
                text: 'Discutez dans la messagerie, suivez vos contacts et transformez vos premiers échanges en réservations confirmées.',
              },
            ].map((step, i) => (
              <div key={step.n} className="grid md:grid-cols-2 gap-8 lg:gap-14 items-center">
                {/* Visuel avec ordinal Bodoni incrusté */}
                <div className={`relative overflow-hidden aspect-[16/10] ${i % 2 ? 'md:order-2' : ''}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={step.img}
                    alt={step.tag}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1A1013]/55 via-transparent to-transparent" />
                  <span
                    aria-hidden
                    className="absolute bottom-3 left-5 text-7xl leading-none text-white/90 select-none"
                    style={{ fontFamily: "'Bodoni Moda', 'Didot', serif", textShadow: '0 2px 14px rgba(0,0,0,0.35)' }}
                  >
                    {step.n}
                  </span>
                </div>

                {/* Texte de l'étape */}
                <div className={i % 2 ? 'md:order-1' : ''}>
                  <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-rose-600">
                    {step.tag}
                  </p>
                  <h3 className="font-serif text-2xl sm:text-3xl text-charcoal-900 mt-3 leading-snug">
                    {step.title}
                  </h3>
                  <p className="text-[15px] text-charcoal-500 leading-relaxed mt-4 max-w-md">
                    {step.text}
                  </p>
                  <span className="block w-12 h-px bg-rose-600 mt-6" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* FAQ — Réassurance */}
      <section className="py-20 lg:py-24 px-4 sm:px-6 bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <span className="text-rose-600 text-xs font-medium tracking-[0.2em] uppercase mb-4 block">FAQ</span>
            <h2 className="font-display text-3xl sm:text-4xl text-charcoal-900 mb-4">
              Vous avez des <span className="italic text-rose-600">questions</span> ?
            </h2>
          </div>

          <div>
            {FAQS.map((faq, i) => (
              <FAQItem
                key={i}
                index={i}
                question={faq.q}
                answer={faq.a}
                isOpen={openFaq === i}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              />
            ))}
          </div>

          {/* Support contact — bandeau visuel */}
          <div className="relative overflow-hidden mt-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://images.pexels.com/photos/31953104/pexels-photo-31953104.jpeg?auto=compress&cs=tinysrgb&w=1400"
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#5B1A2E]/95 via-[#5B1A2E]/85 to-black/45" />
            <div className="relative z-10 px-8 sm:px-12 py-14 text-center">
              <p className="text-[10px] font-semibold tracking-[0.24em] uppercase text-rose-200">
                Une question reste en suspens&nbsp;?
              </p>
              <p
                className="font-serif text-white text-2xl sm:text-3xl mt-3 leading-snug"
                style={{ fontWeight: 400 }}
              >
                Vous ne trouvez pas votre réponse&nbsp;?
              </p>
              <Link
                href="/contact"
                className="mt-7 inline-flex items-center justify-center gap-2 h-11 px-8 bg-white text-rose-700 text-[13px] font-semibold rounded-sm hover:bg-rose-50 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Contactez notre équipe
              </Link>
              <p className="text-xs text-white/60 mt-5">
                Réponse sous 24h ouvrées, du lundi au vendredi.
              </p>
            </div>
          </div>
        </div>
      </section>



      {/* REGISTRATION FORM — Conversion maximisée */}
      <section id="register" className="py-14 lg:py-20 px-4 sm:px-6 bg-stone-50 scroll-mt-20">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-5 gap-10 lg:gap-12 items-start">
            {/* Left: pitch */}
            <div className="lg:col-span-2 lg:sticky lg:top-28">
              <span className="text-rose-600 text-xs font-medium tracking-[0.2em] uppercase mb-4 block">Espace prestataire</span>
              <h2 className="font-serif text-3xl sm:text-4xl text-charcoal-900 mb-4">
                Rejoignez LeOui.net et recevez vos premières demandes
              </h2>
              <p className="text-charcoal-600 mb-8 leading-relaxed">
                Des milliers de couples recherchent leurs prestataires sur notre plateforme. Créez votre compte, présentez votre travail et soyez contacté par les bons clients.
              </p>

              <figure className="border-l-2 border-rose-600 pl-6 mb-8">
                <blockquote
                  className="italic text-lg text-charcoal-800 leading-relaxed"
                  style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: '1.25rem' }}
                >
                  « Depuis mon inscription, j'ai doublé mes demandes. Les couples arrivent déjà avec une vision claire du budget et de la date. »
                </blockquote>
                <figcaption className="flex items-center gap-3 mt-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.pexels.com/photos/3764119/pexels-photo-3764119.jpeg?auto=compress&cs=tinysrgb&w=100"
                    alt="Lauria"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-semibold text-charcoal-900">Lauria</p>
                    <p className="text-[11px] tracking-[0.12em] uppercase text-charcoal-400">Photographe, Bordeaux</p>
                  </div>
                </figcaption>
              </figure>
            </div>

            {/* Right: form */}
            <div className="lg:col-span-3 bg-white border border-stone-200 p-8 md:p-10">
            {error && (
              <div className="mb-6 px-4 py-3 bg-red-50 border-l-2 border-red-500 text-sm text-red-700 flex items-start gap-2">
                <X className="w-5 h-5 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Prénom *</label>
                  <input 
                    type="text" 
                    required 
                    value={form.firstName} 
                    onChange={e => setField('firstName', e.target.value)} 
                    className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                    placeholder="Jean"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Nom *</label>
                  <input 
                    type="text" 
                    required 
                    value={form.lastName} 
                    onChange={e => setField('lastName', e.target.value)} 
                    className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                    placeholder="Dupont"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Nom de l'entreprise</label>
                <input 
                  type="text" 
                  value={form.businessName} 
                  onChange={e => setField('businessName', e.target.value)} 
                  className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                  placeholder="Atelier Photo, Maison des Fleurs..."
                />
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Secteur d'activité *</label>
                  <select
                    required
                    value={form.category}
                    onChange={e => setField('category', e.target.value)}
                    className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                  >
                    <option value="">Sélectionnez votre spécialité...</option>
                    {VENDOR_CATEGORY_GROUPS.map(group => (
                      <optgroup key={group.label} label={group.label}>
                        {group.items.map(item => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Ville principale *</label>
                  <CityAutocompleteInput
                    value={form.city}
                    onChange={v => setField('city', v)}
                    placeholder="Paris, Lyon, Bordeaux..."
                    showPostalCode={false}
                    icon={false}
                  />
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Email professionnel *</label>
                  <input 
                    type="email" 
                    required 
                    value={form.email} 
                    onChange={e => setField('email', e.target.value)} 
                    className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                    placeholder="contact@entreprise.fr"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Téléphone</label>
                  <input 
                    type="tel" 
                    value={form.phone} 
                    onChange={e => setField('phone', e.target.value)} 
                    className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                    placeholder="06 12 34 56 78"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-charcoal-500 mb-2">Mot de passe *</label>
                <input 
                  type="password" 
                  required 
                  minLength={8} 
                  value={form.password} 
                  onChange={e => setField('password', e.target.value)} 
                  className="w-full px-4 py-3 rounded-sm border border-charcoal-200 focus:border-rose-600 focus:ring-1 focus:ring-rose-200 outline-none transition-all bg-white"
                  placeholder="8 caractères minimum"
                />
              </div>

              <div className="flex items-start gap-3 pt-2">
                <input 
                  type="checkbox" 
                  id="terms" 
                  checked={form.terms} 
                  onChange={e => setField('terms', e.target.checked)} 
                  className="mt-0.5 w-4 h-4 rounded-sm border-charcoal-300 text-rose-600 accent-rose-600"
                />
                <label htmlFor="terms" className="text-sm text-charcoal-600">
                  J'accepte les <Link href="/terms" className="text-rose-600 hover:underline font-medium">conditions d'utilisation</Link> et la <Link href="/privacy" className="text-rose-600 hover:underline font-medium">politique de confidentialité</Link> *
                </label>
              </div>

              <button 
                type="submit" 
                disabled={loading} 
                className="w-full inline-flex items-center justify-center gap-2 h-12 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-[15px] font-medium rounded-sm transition-colors"
              >
                {loading ? (
                  <><ChampagneSpinner className="w-5 h-5" /> Création en cours...</>
                ) : (
                  <>Créer mon compte gratuit <ArrowRight className="w-4 h-4" /></>
                )}
              </button>

              <p className="text-center text-sm text-charcoal-500">
                Déjà membre ? <Link href="/login" className="text-rose-600 font-medium hover:underline">Connectez-vous</Link>
              </p>
            </form>
          </div>
        </div>
      </div>
      </section>

      <Footer />
    </div>
  );
}
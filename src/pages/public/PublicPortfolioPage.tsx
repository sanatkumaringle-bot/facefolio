import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { MOCK_EVENTS } from '../../data/mockData';
import {
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchPublicPortfolioBySlug,
  submitPublicPortfolioEnquiry,
} from '../../services/studioWorkspace';
import { PortfolioPhotoItem, StudioPortfolioRecord } from '../../types';

export const PublicPortfolioPage: React.FC = () => {
  const { studioSlug = 'atelier-aarav' } = useParams();
  const { showToast } = useToast();

  const [portfolio, setPortfolio] = useState<StudioPortfolioRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxPhoto, setLightboxPhoto] = useState<PortfolioPhotoItem | null>(
    null
  );

  // Enquiry Form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+91 ');
  const [city, setCity] = useState('Mumbai');
  const [eventDate, setEventDate] = useState('2027-02-14');
  const [selectedPkg, setSelectedPkg] = useState('');
  const [budget, setBudget] = useState('185000');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const data = await fetchPublicPortfolioBySlug(studioSlug);
      if (active) {
        setPortfolio(data);
        if (data?.packages?.[0]) {
          setSelectedPkg(data.packages[0].name);
          setBudget(String(data.packages[0].priceInr));
        }
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [studioSlug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-light-background px-6 py-12 max-w-6xl mx-auto space-y-6">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!portfolio || !portfolio.published) {
    return (
      <div className="min-h-screen bg-light-background flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-[24px] border border-light-outline-variant p-8 text-center space-y-4 shadow-editorial-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-gold">
            Studio Portfolio
          </p>
          <h1 className="font-display text-2xl font-semibold text-light-on-surface">
            Portfolio Not Published Yet
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            This photographer showcase is either unpublished or unavailable.
          </p>
          <Link
            to="/p/atelier-aarav"
            className="inline-flex px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold"
          >
            View Atelier Aarav Showcase
          </Link>
        </div>
      </div>
    );
  }

  const featuredStories = MOCK_EVENTS.filter((e) =>
    portfolio.featuredEventIds.includes(e.id)
  );

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Please enter your name.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitPublicPortfolioEnquiry({
        portfolio,
        name,
        phone,
        city,
        eventType: selectedPkg || 'Wedding Photography',
        date: eventDate,
        budget: Number(budget) || 150000,
        notes,
      });
      setSubmitted(true);
      showToast(
        `Enquiry sent to ${portfolio.studioName}!`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to send enquiry.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-background text-light-on-surface">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-semibold text-light-on-surface whitespace-nowrap shrink-0"
          >
            {portfolio.studioName}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-light-on-surface-variant">
            <a
              href="#stories"
              className="hover:text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Stories
            </a>
            <a
              href="#gallery"
              className="hover:text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Gallery
            </a>
            <a
              href="#packages"
              className="hover:text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Packages
            </a>
            <a
              href="#enquire"
              className="hover:text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              Enquire
            </a>
          </nav>

          <a
            href="#enquire"
            className="px-4 py-2 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm whitespace-nowrap shrink-0"
          >
            Book Consultation
          </a>
        </div>
      </header>

      <PageTransition id-top="" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-16">
        {/* Split Editorial Hero */}
        <section id="top" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5 py-2">
            <p className="text-xs font-medium text-brand-gold tracking-[0.08em] uppercase">
              {portfolio.city} · Wedding &amp; Editorial House
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-light-on-surface leading-[1.12] text-balance">
              {portfolio.tagline}
            </h1>
            <p className="text-sm sm:text-base text-light-on-surface-variant leading-relaxed max-w-xl">
              {portfolio.bio}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#enquire"
                className="px-6 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm"
              >
                Check Date Availability
              </a>
              <a
                href={`https://wa.me/${portfolio.whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:border-brand-indigo/40"
              >
                <MessageCircle className="w-4 h-4 text-success stroke-[1.75]" />
                WhatsApp Studio
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[340px] lg:min-h-[440px] rounded-[24px] overflow-hidden border border-light-outline-variant shadow-editorial-md">
              <SafeImage
                src={portfolio.coverUrl}
                alt={portfolio.studioName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Full-Width Proof Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-light-outline-variant py-6">
          <div>
            <p className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
              140+
            </p>
            <p className="text-xs text-light-on-surface-variant mt-1">
              Multi-day Indian weddings documented across Udaipur, Jaipur &amp; Mumbai
            </p>
          </div>
          <div>
            <p className="font-display text-3xl font-semibold text-brand-indigo tabular-nums">
              72 Hours
            </p>
            <p className="text-xs text-light-on-surface-variant mt-1">
              Curated wedding sneak peeks &amp; AI guest selfie delivery via WhatsApp
            </p>
          </div>
          <div>
            <p className="font-display text-3xl font-semibold text-brand-gold tabular-nums">
              4K Archive
            </p>
            <p className="text-xs text-light-on-surface-variant mt-1">
              Private Google Drive-backed galleries with album proofing
            </p>
          </div>
        </section>

        {/* Featured Stories */}
        {featuredStories.length > 0 && (
          <section id="stories" className="space-y-6">
            <div>
              <p className="text-xs font-medium text-brand-indigo uppercase tracking-[0.1em]">
                Selected Weddings
              </p>
              <h2 className="font-display text-3xl font-semibold text-light-on-surface mt-1">
                Featured Wedding Stories
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {featuredStories.map((story) => (
                <MotionCard key={story.id} className="overflow-hidden">
                  <div className="aspect-[4/3] overflow-hidden">
                    <SafeImage
                      src={story.coverUrl}
                      alt={story.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-1.5">
                    <p className="text-xs text-light-on-surface-variant">
                      {story.city} · {story.date}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-light-on-surface">
                      {story.coupleNames}
                    </h3>
                    <p className="text-xs text-light-on-surface-variant tabular-nums">
                      {story.photoCount.toLocaleString('en-IN')} curated moments
                    </p>
                  </div>
                </MotionCard>
              ))}
            </div>
          </section>
        )}

        {/* Masonry / Bento Gallery */}
        <section id="gallery" className="space-y-6">
          <div>
            <p className="text-xs font-medium text-brand-indigo uppercase tracking-[0.1em]">
              Portfolio Curation
            </p>
            <h2 className="font-display text-3xl font-semibold text-light-on-surface mt-1">
              Curated Frames
            </h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {portfolio.featuredPhotos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className={`group relative overflow-hidden rounded-[20px] border border-light-outline-variant bg-light-surface-container text-left cursor-pointer ${
                  idx === 0 ? 'col-span-2 md:col-span-2 aspect-[16/10]' : 'aspect-[4/5]'
                }`}
              >
                <SafeImage
                  src={photo.url}
                  alt={photo.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
                  <p className="text-[11px] uppercase tracking-wider opacity-85">
                    {photo.ceremony}
                  </p>
                  <p className="text-xs sm:text-sm font-medium line-clamp-1">
                    {photo.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Package Cards */}
        <section id="packages" className="space-y-6">
          <div>
            <p className="text-xs font-medium text-brand-gold uppercase tracking-[0.1em]">
              Transparent Collections
            </p>
            <h2 className="font-display text-3xl font-semibold text-light-on-surface mt-1">
              Wedding Photography Packages
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {portfolio.packages.map((pkg) => (
              <MotionCard
                key={pkg.id}
                className={`p-6 flex flex-col justify-between space-y-5 ${
                  pkg.popular ? 'border-brand-indigo ring-1 ring-brand-indigo/25' : ''
                }`}
              >
                <div className="space-y-3">
                  <p className="text-xs font-medium text-brand-indigo">
                    {pkg.popular ? 'Most Requested Collection' : 'Bespoke Coverage'}
                  </p>
                  <h3 className="font-display text-2xl font-semibold text-light-on-surface">
                    {pkg.name}
                  </h3>
                  <p className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
                    {formatInr(pkg.priceInr)}
                  </p>
                  <p className="text-xs sm:text-sm text-light-on-surface-variant leading-relaxed">
                    {pkg.deliverables}
                  </p>
                </div>

                <a
                  href="#enquire"
                  onClick={() => {
                    setSelectedPkg(pkg.name);
                    setBudget(String(pkg.priceInr));
                  }}
                  className={`w-full py-3 px-4 rounded-2xl text-xs sm:text-sm font-semibold text-center transition-opacity ${
                    pkg.popular
                      ? 'bg-indigo-gradient text-white shadow-editorial-sm'
                      : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-brand-indigo/40'
                  }`}
                >
                  Enquire for This Collection
                </a>
              </MotionCard>
            ))}
          </div>
        </section>

        {/* Enquiry Form */}
        <section
          id="enquire"
          className="bg-white rounded-[24px] border border-light-outline-variant p-6 sm:p-10 shadow-editorial-sm"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                Book Your Dates
              </p>
              <h2 className="font-display text-3xl font-semibold text-light-on-surface">
                Request Availability &amp; Custom Quote
              </h2>
              <p className="text-sm text-light-on-surface-variant leading-relaxed">
                Share your wedding dates, city, and preferred collection. Enquiries go directly into {portfolio.studioName}&apos;s CRM so we can reply on WhatsApp within 2 hours.
              </p>
              <p className="inline-flex items-center gap-2 text-xs text-light-on-surface-variant pt-2">
                <MapPin className="w-4 h-4 text-brand-gold stroke-[1.75]" />
                Available across {portfolio.city} &amp; destination venues
              </p>
            </div>

            <div className="lg:col-span-7">
              {submitted ? (
                <div className="p-8 rounded-2xl bg-success/10 border border-success/25 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-success mx-auto stroke-[1.75]" />
                  <h3 className="font-display text-2xl font-semibold text-light-on-surface">
                    Enquiry Received!
                  </h3>
                  <p className="text-sm text-light-on-surface-variant">
                    Thank you, {name}. {portfolio.studioName} will reach out on{' '}
                    {phone} with availability and sample full galleries.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="px-4 py-2 rounded-xl bg-white border border-light-outline-variant text-xs font-semibold cursor-pointer"
                  >
                    Send Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitEnquiry} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        Couple / Your Name
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Aditi & Kabir"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        WhatsApp Number (+91)
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        Wedding City
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        Primary Wedding Date
                      </label>
                      <input
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        Preferred Collection
                      </label>
                      <select
                        value={selectedPkg}
                        onChange={(e) => setSelectedPkg(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                      >
                        {portfolio.packages.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name} ({formatInr(p.priceInr)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                        Estimated Budget (₹)
                      </label>
                      <input
                        type="number"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                      Events &amp; Venue Details
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Share venue name, rituals (Haldi, Sangeet, Pheras), and vision..."
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-4 h-4 stroke-[1.75]" />
                    {submitting ? 'Sending Enquiry...' : 'Submit Wedding Enquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </PageTransition>

      <footer className="border-t border-light-outline-variant bg-white/80 py-6 text-center text-xs text-light-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
          {portfolio.studioName} • Powered by FaceFolio
        </span>
      </footer>

      {/* Lightbox Modal */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 bg-light-on-surface/85 backdrop-blur-sm flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close lightbox"
            className="absolute top-5 right-5 px-4 py-2 rounded-full bg-white text-light-on-surface text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            ESC
          </button>
          <div className="max-w-3xl w-full space-y-3">
            <div className="rounded-2xl overflow-hidden max-h-[78vh] bg-black/20">
              <SafeImage
                src={lightboxPhoto.url}
                alt={lightboxPhoto.title}
                className="w-full h-full max-h-[78vh] object-contain"
              />
            </div>
            <p className="text-center text-xs sm:text-sm text-white/90">
              {lightboxPhoto.ceremony} · {lightboxPhoto.title}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

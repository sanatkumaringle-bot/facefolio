import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { MOCK_EVENTS, MOCK_PHOTOS } from '../../data/mockData';
import {
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchEventPhotos, fetchStudioEvents } from '../../services/eventsFirestore';
import {
  buildDefaultPortfolio,
  fetchOwnerPortfolio,
  saveOwnerPortfolio,
  slugifyStudioName,
} from '../../services/studioWorkspace';
import {
  PhotoRecord,
  PortfolioPhotoItem,
  StudioPortfolioRecord,
  WeddingEvent,
} from '../../types';

export const StudioPortfolioPage: React.FC = () => {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const studioName = profile?.studioName || 'Atelier Aarav Photography';
  const { showToast } = useToast();

  const [portfolio, setPortfolio] = useState<StudioPortfolioRecord>(() =>
    buildDefaultPortfolio(ownerId, studioName)
  );
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [availablePhotos, setAvailablePhotos] = useState<PhotoRecord[]>(MOCK_PHOTOS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [loadedPortfolio, loadedEvents] = await Promise.all([
          fetchOwnerPortfolio(ownerId, studioName),
          ownerId ? fetchStudioEvents(ownerId) : Promise.resolve(MOCK_EVENTS),
        ]);
        if (!active) return;

        const evtList = loadedEvents.length > 0 ? loadedEvents : MOCK_EVENTS;
        setPortfolio(loadedPortfolio);
        setEvents(evtList);

        if (ownerId && loadedEvents.length > 0) {
          const firstPhotos = await fetchEventPhotos(ownerId, loadedEvents[0].id, 24);
          if (active && firstPhotos.length > 0) {
            setAvailablePhotos([...firstPhotos, ...MOCK_PHOTOS].slice(0, 24));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId, studioName]);

  const publicUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://facefolio.in';
    return `${origin}/p/${portfolio.studioSlug}`;
  }, [portfolio.studioSlug]);

  const selectedPhotoUrls = useMemo(
    () => new Set(portfolio.featuredPhotos.map((p) => p.url)),
    [portfolio.featuredPhotos]
  );

  const toggleFeaturedEvent = (eventId: string) => {
    setPortfolio((prev) => {
      const exists = prev.featuredEventIds.includes(eventId);
      return {
        ...prev,
        featuredEventIds: exists
          ? prev.featuredEventIds.filter((id) => id !== eventId)
          : [...prev.featuredEventIds, eventId].slice(0, 20),
      };
    });
  };

  const toggleFeaturedPhoto = (photo: PhotoRecord) => {
    setPortfolio((prev) => {
      const exists = prev.featuredPhotos.some((p) => p.url === photo.thumbUrl);
      if (exists) {
        return {
          ...prev,
          featuredPhotos: prev.featuredPhotos.filter(
            (p) => p.url !== photo.thumbUrl
          ),
        };
      }
      const nextItem: PortfolioPhotoItem = {
        id: photo.id,
        url: photo.thumbUrl,
        title: photo.alt,
        ceremony: photo.ceremony,
      };
      return {
        ...prev,
        featuredPhotos: [...prev.featuredPhotos, nextItem].slice(0, 30),
      };
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      const saved = await saveOwnerPortfolio(portfolio);
      setPortfolio(saved);
      showToast(
        saved.published
          ? `Portfolio published live at /p/${saved.studioSlug}`
          : 'Portfolio draft saved',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save portfolio.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      showToast(`Copied public portfolio link`, 'success');
    } catch {
      showToast(`/p/${portfolio.studioSlug}`, 'info');
    }
  };

  if (loading) {
    return (
      <PageTransition className="space-y-6">
        <SkeletonCard />
        <SkeletonCard />
      </PageTransition>
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Portfolio Builder
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Public Studio Showcase (/p/{portfolio.studioSlug})
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Pick your best events, photos, and INR wedding packages to publish an editorial studio site.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/p/${portfolio.studioSlug}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-xs sm:text-sm font-semibold text-light-on-surface hover:border-brand-indigo/40"
          >
            <ExternalLink className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
            Open Public Page
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4 stroke-[1.75]" />
            {saving ? 'Saving...' : 'Save & Publish'}
          </button>
        </div>
      </div>

      {/* Live Link + Publish Toggle */}
      <MotionCard className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 stroke-[1.75]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-light-on-surface-variant">
              Public Portfolio URL
            </p>
            <p className="text-sm font-semibold text-light-on-surface truncate">
              {publicUrl}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-brand-indigo" />
            Copy URL
          </button>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={portfolio.published}
              onChange={(e) =>
                setPortfolio({ ...portfolio, published: e.target.checked })
              }
              className="rounded border-light-outline text-brand-indigo focus:ring-brand-indigo"
            />
            {portfolio.published ? 'Published Live' : 'Draft Mode'}
          </label>
        </div>
      </MotionCard>

      {/* Studio Identity + Bio */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
        <h2 className="font-display text-xl font-semibold text-light-on-surface">
          Studio Identity &amp; Story
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
              Studio Display Name
            </label>
            <input
              type="text"
              value={portfolio.studioName}
              onChange={(e) =>
                setPortfolio({ ...portfolio, studioName: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
              Public Slug (`/p/...`)
            </label>
            <input
              type="text"
              value={portfolio.studioSlug}
              onChange={(e) =>
                setPortfolio({
                  ...portfolio,
                  studioSlug: slugifyStudioName(e.target.value),
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
              Cities Covered
            </label>
            <input
              type="text"
              value={portfolio.city}
              onChange={(e) =>
                setPortfolio({ ...portfolio, city: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
              WhatsApp Number
            </label>
            <input
              type="tel"
              value={portfolio.whatsapp}
              onChange={(e) =>
                setPortfolio({ ...portfolio, whatsapp: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
              Editorial Headline Tagline
            </label>
            <input
              type="text"
              value={portfolio.tagline}
              onChange={(e) =>
                setPortfolio({ ...portfolio, tagline: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
            About Your Studio
          </label>
          <textarea
            rows={3}
            value={portfolio.bio}
            onChange={(e) =>
              setPortfolio({ ...portfolio, bio: e.target.value })
            }
            className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
          />
        </div>
      </div>

      {/* Step 1: Pick Featured Wedding Events */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Pick Featured Wedding Events
            </h2>
            <p className="text-xs text-light-on-surface-variant">
              Selected stories appear as editorial case-study cards on your public page.
            </p>
          </div>
          <span className="text-xs font-semibold text-brand-indigo tabular-nums">
            {portfolio.featuredEventIds.length} selected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {events.map((evt) => {
            const active = portfolio.featuredEventIds.includes(evt.id);
            return (
              <button
                key={evt.id}
                type="button"
                onClick={() => toggleFeaturedEvent(evt.id)}
                className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                  active
                    ? 'bg-brand-indigo-tint/45 border-brand-indigo ring-1 ring-brand-indigo/30'
                    : 'bg-light-surface-container-low border-light-outline-variant hover:border-brand-indigo/35'
                }`}
              >
                <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                  <SafeImage
                    src={evt.coverUrl}
                    alt={evt.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-light-on-surface truncate">
                    {evt.coupleNames}
                  </p>
                  <p className="text-[11px] text-light-on-surface-variant truncate">
                    {evt.city} • {evt.date}
                  </p>
                </div>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    active
                      ? 'bg-indigo-gradient text-white'
                      : 'bg-white border border-light-outline-variant text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Pick Curated Gallery Photos */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Pick Portfolio Photographs
            </h2>
            <p className="text-xs text-light-on-surface-variant">
              Tap photos to include in your public portfolio masonry showcase.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-indigo tabular-nums">
            <ImageIcon className="w-4 h-4 stroke-[1.75]" />
            {portfolio.featuredPhotos.length} photos picked
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {availablePhotos.map((photo) => {
            const active = selectedPhotoUrls.has(photo.thumbUrl);
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => toggleFeaturedPhoto(photo)}
                className={`relative aspect-[4/5] rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                  active
                    ? 'border-brand-indigo ring-2 ring-brand-indigo/40'
                    : 'border-light-outline-variant opacity-80 hover:opacity-100'
                }`}
              >
                <SafeImage
                  src={photo.thumbUrl}
                  alt={photo.alt}
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center shadow-sm ${
                    active
                      ? 'bg-indigo-gradient text-white'
                      : 'bg-white/85 text-transparent border border-light-outline-variant'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 3: Package Cards Editor */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Wedding Coverage Packages (INR)
            </h2>
            <p className="text-xs text-light-on-surface-variant">
              Displayed as clean pricing cards above your public enquiry form.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setPortfolio((prev) => ({
                ...prev,
                packages: [
                  ...prev.packages,
                  {
                    id: `pkg-${Date.now()}`,
                    name: 'Pre-Wedding Editorial Shoot',
                    priceInr: 45000,
                    deliverables: '1-Day Location Shoot • 120 Color-Graded Portraits',
                  },
                ].slice(0, 6),
              }))
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-indigo hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Package
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {portfolio.packages.map((pkg, idx) => (
            <div
              key={pkg.id}
              className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-brand-gold">
                  Package {idx + 1} · {formatInr(pkg.priceInr)}
                </span>
                {portfolio.packages.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPortfolio((prev) => ({
                        ...prev,
                        packages: prev.packages.filter((p) => p.id !== pkg.id),
                      }))
                    }
                    className="text-light-on-surface-variant hover:text-light-error cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <input
                type="text"
                value={pkg.name}
                onChange={(e) =>
                  setPortfolio((prev) => ({
                    ...prev,
                    packages: prev.packages.map((p) =>
                      p.id === pkg.id ? { ...p, name: e.target.value } : p
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-sm font-semibold"
              />
              <input
                type="number"
                min={0}
                value={pkg.priceInr}
                onChange={(e) =>
                  setPortfolio((prev) => ({
                    ...prev,
                    packages: prev.packages.map((p) =>
                      p.id === pkg.id
                        ? { ...p, priceInr: Number(e.target.value) || 0 }
                        : p
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-sm tabular-nums"
              />
              <textarea
                rows={2}
                value={pkg.deliverables}
                onChange={(e) =>
                  setPortfolio((prev) => ({
                    ...prev,
                    packages: prev.packages.map((p) =>
                      p.id === pkg.id
                        ? { ...p, deliverables: e.target.value }
                        : p
                    ),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant text-xs"
              />
            </div>
          ))}
        </div>
      </div>
    </PageTransition>
  );
};

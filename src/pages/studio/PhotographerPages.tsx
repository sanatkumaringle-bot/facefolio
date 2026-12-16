import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Plus,
  Settings,
} from 'lucide-react';
import { MOCK_EVENTS } from '../../data/mockData';
import {
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import { WeddingEvent } from '../../types';

export { StudioDashboardPage } from './StudioDashboardPage';
export { StudioLeadsPage } from './StudioLeadsPage';
export { StudioInvoicesPage } from './StudioInvoicesPage';
export { StudioCalendarPage } from './StudioCalendarPage';
export { StudioPortfolioPage } from './StudioPortfolioPage';
export { StudioBillingPage } from './StudioBillingPage';

const ShellBanner: React.FC<{
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ eyebrow, title, description, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
        {eyebrow}
      </p>
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
        {title}
      </h1>
      <p className="text-sm text-light-on-surface-variant mt-1">{description}</p>
    </div>
    {action}
  </div>
);

function useStudioEventsList() {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!ownerId) {
        setEvents(MOCK_EVENTS);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const saved = await fetchStudioEvents(ownerId);
        if (!active) return;
        setEvents(saved.length > 0 ? saved : MOCK_EVENTS);
      } catch {
        if (!active) return;
        setEvents(MOCK_EVENTS);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId]);

  return { events, loading };
}

export const StudioEventsPage: React.FC = () => {
  const { events, loading } = useStudioEventsList();

  return (
    <PageTransition className="space-y-6">
      <ShellBanner
        eyebrow="Events"
        title="Wedding & Shoot Galleries"
        description="Manage connected Google Drive galleries, album limits, and client proofing links."
        action={
          <Link
            to="/app/events/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            Create Event
          </Link>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {events.map((evt) => (
            <MotionCard key={evt.id} className="overflow-hidden">
              <div className="aspect-[16/9] overflow-hidden">
                <SafeImage src={evt.coverUrl} alt={evt.title} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={evt.status} />
                  <span className="text-xs text-light-on-surface-variant">
                    {evt.date} • {evt.city}
                  </span>
                </div>
                <h2 className="font-display text-xl font-semibold text-light-on-surface">
                  {evt.title}
                </h2>
                <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant text-xs">
                  <span className="text-light-on-surface-variant tabular-nums">
                    {evt.photoCount.toLocaleString('en-IN')} photos
                  </span>
                  <Link
                    to={`/app/events/${evt.id}`}
                    className="font-semibold text-brand-indigo hover:underline inline-flex items-center gap-1"
                  >
                    Open Event Details
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </MotionCard>
          ))}
        </div>
      )}
    </PageTransition>
  );
};

export const StudioSettingsPage: React.FC = () => {
  const { profile } = useAuth();
  return (
    <PageTransition className="space-y-6 max-w-2xl">
      <ShellBanner
        eyebrow="Studio Settings"
        title="Studio Identity & GSTIN"
        description="Account details synced from your FaceFolio email studio account."
      />
      <MotionCard className="p-6 space-y-4">
        <div className="flex items-center gap-3 text-brand-indigo">
          <Settings className="w-5 h-5 stroke-[1.75]" />
          <span className="text-sm font-semibold">Connected Studio Profile</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">Studio Name</p>
            <p className="font-semibold text-light-on-surface mt-0.5">{profile?.studioName}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">Verified Email</p>
            <p className="font-semibold text-light-on-surface mt-0.5 truncate">{profile?.email}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">Role</p>
            <p className="font-semibold text-light-on-surface mt-0.5 capitalize">{profile?.role}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">Plan Tier</p>
            <p className="font-semibold text-brand-indigo mt-0.5 capitalize">{profile?.plan}</p>
          </div>
        </div>
        <div className="pt-2 flex flex-wrap gap-3 text-xs">
          <Link
            to="/app/billing"
            className="font-semibold text-brand-indigo hover:underline"
          >
            Manage Plan & Usage →
          </Link>
          <Link
            to="/app/portfolio"
            className="font-semibold text-brand-indigo hover:underline"
          >
            Configure Public Portfolio →
          </Link>
        </div>
      </MotionCard>
    </PageTransition>
  );
};

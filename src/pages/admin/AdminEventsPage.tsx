import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Flag,
  FolderKanban,
  PauseCircle,
  PlayCircle,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchAllAdminEvents,
  saveAdminComplianceLog,
  updateEventAbuseAndStatus,
} from '../../services/adminWorkspace';
import { WeddingEvent } from '../../types';

export const AdminEventsPage: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [abuseFilter, setAbuseFilter] = useState<string>('all');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const list = await fetchAllAdminEvents();
        if (active) setEvents(list);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((e) => {
      const matchesQ =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.slug.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
      const flag = e.abuseFlag || 'none';
      const matchesAbuse =
        abuseFilter === 'all'
          ? true
          : abuseFilter === 'flagged_only'
          ? flag === 'flagged' || flag === 'under_review'
          : flag === abuseFilter;
      return matchesQ && matchesStatus && matchesAbuse;
    });
  }, [events, searchQuery, statusFilter, abuseFilter]);

  const handleFlagToggle = async (
    evt: WeddingEvent,
    nextFlag: 'flagged' | 'cleared'
  ) => {
    const reason =
      nextFlag === 'flagged'
        ? 'Flagged by Super Admin for content / DPDP review'
        : '';
    try {
      await updateEventAbuseAndStatus(evt.id, {
        abuseFlag: nextFlag,
        abuseReason: reason,
        status: nextFlag === 'flagged' ? 'draft' : evt.status,
      });
      setEvents((prev) =>
        prev.map((item) =>
          item.id === evt.id
            ? {
                ...item,
                abuseFlag: nextFlag,
                abuseReason: reason,
                status: nextFlag === 'flagged' ? 'draft' : item.status,
              }
            : item
        )
      );
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: evt.title,
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action:
          nextFlag === 'flagged'
            ? `Abuse flag raised & gallery paused (${evt.slug})`
            : `Abuse flag cleared (${evt.slug})`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast(
        nextFlag === 'flagged'
          ? `Flagged "${evt.title}" and paused public access.`
          : `Cleared abuse flag for "${evt.title}".`,
        nextFlag === 'flagged' ? 'info' : 'success'
      );
    } catch {
      showToast('Could not update event moderation status.', 'error');
    }
  };

  const handleStatusToggle = async (
    evt: WeddingEvent,
    nextStatus: WeddingEvent['status']
  ) => {
    try {
      await updateEventAbuseAndStatus(evt.id, { status: nextStatus });
      setEvents((prev) =>
        prev.map((item) =>
          item.id === evt.id ? { ...item, status: nextStatus } : item
        )
      );
      showToast(`Event "${evt.title}" set to ${nextStatus}.`, 'success');
    } catch {
      showToast('Failed to update event status.', 'error');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Events Monitor
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Platform Galleries, Photo Counts & Abuse Flags
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Inspect indexed Google Drive photo volumes, live guest portals, and safety flags.
          </p>
        </div>

        <span className="text-xs text-light-on-surface-variant tabular-nums">
          {filtered.length} galleries shown
        </span>
      </div>

      {/* Filters */}
      <MotionCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event title, slug, or city…"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand-indigo"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by event status"
            className="px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
          >
            <option value="all">All Event Statuses</option>
            <option value="live">Live</option>
            <option value="scanning">Scanning</option>
            <option value="draft">Draft</option>
            <option value="delivered">Delivered</option>
          </select>

          <select
            value={abuseFilter}
            onChange={(e) => setAbuseFilter(e.target.value)}
            aria-label="Filter by abuse flag"
            className="px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
          >
            <option value="all">All Safety States</option>
            <option value="flagged_only">Flagged / Under Review</option>
            <option value="none">Clean (No Flags)</option>
            <option value="cleared">Cleared</option>
          </select>
        </div>
      </MotionCard>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <MotionCard className="p-10 text-center space-y-2">
          <FolderKanban className="w-8 h-8 text-brand-gold mx-auto stroke-[1.75]" />
          <p className="font-display text-xl font-semibold text-light-on-surface">
            No matching galleries
          </p>
        </MotionCard>
      ) : (
        <div className="space-y-3">
          {filtered.map((evt) => {
            const flag = evt.abuseFlag || 'none';
            const isFlagged = flag === 'flagged' || flag === 'under_review';
            return (
              <MotionCard
                key={evt.id}
                className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isFlagged ? 'border-light-error/45' : ''
                }`}
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 border border-light-outline-variant">
                    <SafeImage
                      src={evt.coverUrl}
                      alt={evt.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={evt.status} />
                      {isFlagged && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-blush-rose text-light-error text-[11px] font-semibold">
                          <ShieldAlert className="w-3 h-3" />
                          {flag === 'flagged' ? 'Abuse Flagged' : 'Under Review'}
                        </span>
                      )}
                      {flag === 'cleared' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-success/12 text-success text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Cleared
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-light-on-surface truncate">
                      {evt.title}
                    </h2>
                    <p className="text-xs text-light-on-surface-variant">
                      /{evt.slug} · {evt.city} · {evt.date} ·{' '}
                      <span className="font-semibold text-light-on-surface tabular-nums">
                        {evt.photoCount.toLocaleString('en-IN')} photos
                      </span>
                    </p>
                    {evt.abuseReason && (
                      <p className="text-xs text-light-error">{evt.abuseReason}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/e/${evt.slug}`}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-light-outline-variant bg-white text-xs font-medium text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-brand-indigo" />
                    Guest Page
                  </Link>

                  {evt.status === 'live' ? (
                    <button
                      type="button"
                      onClick={() => void handleStatusToggle(evt, 'draft')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-light-outline-variant bg-white text-xs font-medium text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <PauseCircle className="w-3.5 h-3.5 text-brand-gold" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleStatusToggle(evt, 'live')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-light-outline-variant bg-white text-xs font-medium text-success hover:bg-success/10 cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      Set Live
                    </button>
                  )}

                  {isFlagged ? (
                    <button
                      type="button"
                      onClick={() => void handleFlagToggle(evt, 'cleared')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-success/12 text-success text-xs font-semibold hover:bg-success/20 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Clear Flag
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleFlagToggle(evt, 'flagged')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blush-rose/70 text-light-error text-xs font-semibold hover:bg-blush-rose cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Flag Abuse
                    </button>
                  )}
                </div>
              </MotionCard>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
};

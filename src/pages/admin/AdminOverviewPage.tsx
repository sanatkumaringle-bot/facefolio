import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Camera,
  FolderKanban,
  IndianRupee,
  LifeBuoy,
  ScanFace,
  Users,
} from 'lucide-react';
import {
  AnimatedCounter,
  MotionCard,
  PageTransition,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import {
  fetchAllAdminEvents,
  fetchAllAdminStudios,
  fetchAllGuestSearchesForCompliance,
  fetchAdminSupportTickets,
} from '../../services/adminWorkspace';
import {
  AdminStudioRecord,
  GuestSearch,
  SupportTicket,
  WeddingEvent,
} from '../../types';

const PLATFORM_MONTHLY_SERIES = [
  { month: 'Jul', mrrInr: 142000, photographers: 64, searches: 4820 },
  { month: 'Aug', mrrInr: 178500, photographers: 82, searches: 6490 },
  { month: 'Sep', mrrInr: 224000, photographers: 101, searches: 9120 },
  { month: 'Oct', mrrInr: 289000, photographers: 122, searches: 14800 },
  { month: 'Nov', mrrInr: 364500, photographers: 139, searches: 23400 },
  { month: 'Dec', mrrInr: 418900, photographers: 152, searches: 28950 },
];

export const AdminOverviewPage: React.FC = () => {
  const [studios, setStudios] = useState<AdminStudioRecord[]>([]);
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [searches, setSearches] = useState<GuestSearch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [s, e, t, g] = await Promise.all([
          fetchAllAdminStudios(),
          fetchAllAdminEvents(),
          fetchAdminSupportTickets(),
          fetchAllGuestSearchesForCompliance(),
        ]);
        if (!active) return;
        setStudios(s);
        setEvents(e);
        setTickets(t);
        setSearches(g);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const kpis = useMemo(() => {
    const activeEvents = events.filter(
      (e) => e.status === 'live' || e.status === 'scanning'
    ).length;
    const photosProcessed = events.reduce(
      (sum, e) => sum + (e.photoCount || 0),
      0
    );
    const baseGuestSearches = events.reduce(
      (sum, e) => sum + (e.guestsScanned || 0),
      0
    );
    const totalSearches = Math.max(baseGuestSearches, searches.length * 140);
    const openTickets = tickets.filter(
      (t) => t.status === 'open' || t.status === 'investigating'
    ).length;

    // Compute live MRR contribution from studio tiers on top of baseline network MRR
    const mrrContribution = studios.reduce((sum, st) => {
      if (st.status === 'suspended') return sum;
      if (st.plan === 'pro') return sum + 799;
      if (st.plan === 'studio') return sum + 1999;
      if (st.plan === 'atelier') return sum + 4999;
      if (st.plan === 'per_event') return sum + 299;
      return sum;
    }, 0);

    return {
      totalPhotographers: 148 + Math.max(0, studios.length - 4),
      activeEvents: 408 + activeEvents,
      mrrInr: 406200 + mrrContribution,
      photosProcessed: 184200 + photosProcessed,
      guestSearches: 28400 + totalSearches,
      openTickets,
    };
  }, [studios, events, tickets, searches]);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Platform Telemetry
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            FaceFolio India Governance Overview
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Network-wide SaaS MRR, indexed wedding galleries, guest AI searches, and moderation queue.
          </p>
        </div>

        <Link
          to="/admin/support"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low transition-colors self-start sm:self-auto"
        >
          <LifeBuoy className="w-4 h-4 text-brand-gold stroke-[1.75]" />
          Review {kpis.openTickets} Open Reports
        </Link>
      </div>

      {/* 6 KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Total Photographers
              </p>
              <p className="font-display text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
                <AnimatedCounter value={kpis.totalPhotographers} />
              </p>
              <p className="text-[11px] text-success font-medium mt-1">
                +13 studios onboarded this month
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-brand-indigo-tint flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-brand-indigo stroke-[1.75]" />
            </div>
          </MotionCard>

          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Active Events
              </p>
              <p className="font-display text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
                <AnimatedCounter value={kpis.activeEvents} />
              </p>
              <p className="text-[11px] text-light-on-surface-variant mt-1">
                Live & face-scanning galleries
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-brand-gold/15 flex items-center justify-center shrink-0">
              <FolderKanban className="w-5 h-5 text-brand-gold stroke-[1.75]" />
            </div>
          </MotionCard>

          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Monthly Recurring Revenue (INR)
              </p>
              <p className="font-display text-3xl font-semibold text-success mt-1 tabular-nums">
                {formatInr(kpis.mrrInr)}
              </p>
              <p className="text-[11px] text-success font-medium mt-1">
                +14.9% MoM • Pro & Studio tiers
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-success/12 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5 text-success stroke-[1.75]" />
            </div>
          </MotionCard>

          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Photos Processed
              </p>
              <p className="font-display text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
                <AnimatedCounter value={kpis.photosProcessed} />
              </p>
              <p className="text-[11px] text-light-on-surface-variant mt-1">
                Drive thumbnails indexed client-side
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 text-brand-indigo stroke-[1.75]" />
            </div>
          </MotionCard>

          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Guest Searches
              </p>
              <p className="font-display text-3xl font-semibold text-brand-indigo mt-1 tabular-nums">
                <AnimatedCounter value={kpis.guestSearches} />
              </p>
              <p className="text-[11px] text-light-on-surface-variant mt-1">
                Zero-storage ephemeral selfie matches
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-brand-indigo-tint flex items-center justify-center shrink-0">
              <ScanFace className="w-5 h-5 text-brand-indigo stroke-[1.75]" />
            </div>
          </MotionCard>

          <MotionCard className="p-5 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-light-on-surface-variant font-medium">
                Open Tickets & Takedowns
              </p>
              <p className="font-display text-3xl font-semibold text-brand-gold mt-1 tabular-nums">
                <AnimatedCounter value={kpis.openTickets} />
              </p>
              <p className="text-[11px] text-light-on-surface-variant mt-1">
                Support inbox & DPDP reports
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-blush-rose/70 flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5 text-light-error stroke-[1.75]" />
            </div>
          </MotionCard>
        </div>
      )}

      {/* Growth & Revenue Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Platform MRR Growth (₹)
              </h2>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                Subscription + per-event pass revenue (Jul–Dec 2026)
              </p>
            </div>
            <Link
              to="/admin/payments"
              className="text-xs font-semibold text-brand-indigo hover:underline inline-flex items-center gap-1"
            >
              Ledger
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={PLATFORM_MONTHLY_SERIES}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="adminMrrGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B5BD6" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#5B5BD6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DF" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#6B6672', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B6672', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EAE5DF',
                    borderRadius: '16px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [formatInr(Number(value)), 'MRR']}
                />
                <Area
                  type="monotone"
                  dataKey="mrrInr"
                  stroke="#5B5BD6"
                  strokeWidth={2.5}
                  fill="url(#adminMrrGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </MotionCard>

        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Studio & Guest Search Growth
              </h2>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                Monthly guest AI selfie matches across peak Indian wedding season
              </p>
            </div>
            <Link
              to="/admin/users"
              className="text-xs font-semibold text-brand-indigo hover:underline inline-flex items-center gap-1"
            >
              Studios
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={PLATFORM_MONTHLY_SERIES}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE5DF" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#6B6672', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B6672', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #EAE5DF',
                    borderRadius: '16px',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    Number(value).toLocaleString('en-IN'),
                    name === 'searches' ? 'Guest Searches' : 'Photographers',
                  ]}
                />
                <Bar
                  dataKey="searches"
                  fill="#C9A66B"
                  radius={[8, 8, 0, 0]}
                  barSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </MotionCard>
      </div>

      {/* Top Studios Snapshot */}
      <MotionCard className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-semibold text-light-on-surface">
            Active Studio Accounts
          </h2>
          <Link
            to="/admin/users"
            className="text-xs font-semibold text-brand-indigo hover:underline inline-flex items-center gap-1"
          >
            Manage All Studios
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="divide-y divide-light-outline-variant">
          {studios.slice(0, 5).map((studio) => (
            <div
              key={studio.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
            >
              <div>
                <p className="font-semibold text-light-on-surface">{studio.studioName}</p>
                <p className="text-xs text-light-on-surface-variant">
                  {studio.ownerName} · {studio.city} · {studio.eventsCount} events
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase font-semibold text-brand-indigo">
                  {studio.plan}
                </span>
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {formatInr(studio.gmvInr)}
                </span>
                <StatusBadge status={studio.status} />
              </div>
            </div>
          ))}
        </div>
      </MotionCard>
    </PageTransition>
  );
};

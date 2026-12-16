import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  IndianRupee,
  Plus,
  ScanFace,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MOCK_EVENTS } from '../../data/mockData';
import {
  AnimatedCounter,
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import {
  fetchStudioInvoices,
  fetchStudioLeads,
  fetchStudioShoots,
} from '../../services/studioWorkspace';
import {
  InvoiceRecord,
  LeadRecord,
  StudioShootRecord,
  WeddingEvent,
} from '../../types';

const EARNINGS_SERIES = [
  { month: 'Jul', collected: 145000, projected: 175000 },
  { month: 'Aug', collected: 210000, projected: 240000 },
  { month: 'Sep', collected: 185000, projected: 220000 },
  { month: 'Oct', collected: 390000, projected: 420000 },
  { month: 'Nov', collected: 540000, projected: 610000 },
  { month: 'Dec', collected: 475000, projected: 645000 },
];

export const StudioDashboardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';

  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [shoots, setShoots] = useState<StudioShootRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      try {
        const [loadedEvents, loadedLeads, loadedInvoices, loadedShoots] =
          await Promise.all([
            ownerId ? fetchStudioEvents(ownerId) : Promise.resolve(MOCK_EVENTS),
            fetchStudioLeads(ownerId),
            fetchStudioInvoices(ownerId),
            fetchStudioShoots(ownerId),
          ]);
        if (!active) return;
        setEvents(loadedEvents.length > 0 ? loadedEvents : MOCK_EVENTS);
        setLeads(loadedLeads);
        setInvoices(loadedInvoices);
        setShoots(loadedShoots);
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

  const photosProcessed = useMemo(
    () => events.reduce((acc, e) => acc + (e.photoCount || 0), 0),
    [events]
  );

  const pendingPaymentsInr = useMemo(() => {
    const eventDues = events.reduce(
      (acc, e) => acc + Math.max(0, (e.totalAmount || 0) - (e.paidAmount || 0)),
      0
    );
    const unpaidInvoices = invoices
      .filter((i) => i.status === 'sent' || i.status === 'overdue')
      .reduce((acc, i) => acc + (i.total || 0), 0);
    return Math.max(eventDues, unpaidInvoices);
  }, [events, invoices]);

  const newLeadsCount = useMemo(
    () => leads.filter((l) => l.stage === 'inquiry' || l.stage === 'quote_sent').length,
    [leads]
  );

  const upcomingShoots = useMemo(() => {
    const sorted = [...shoots].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.slice(0, 4);
  }, [shoots]);

  const attentionAlerts = useMemo(() => {
    const alerts: {
      id: string;
      title: string;
      detail: string;
      actionLabel: string;
      to: string;
      severity: 'warning' | 'indigo' | 'error';
    }[] = [];

    // Double-booking check on shoot dates
    const countsByDate = new Map<string, number>();
    shoots.forEach((s) => {
      countsByDate.set(s.date, (countsByDate.get(s.date) || 0) + 1);
    });
    for (const [dateStr, count] of countsByDate.entries()) {
      if (count >= 2) {
        alerts.push({
          id: `double-${dateStr}`,
          title: `Double-booking warning on ${dateStr}`,
          detail: `${count} ceremonies scheduled on the same Muhurat date.`,
          actionLabel: 'Inspect Calendar',
          to: '/app/calendar',
          severity: 'error',
        });
      }
    }

    // Payment-locked or balance-due events
    events
      .filter((e) => Math.max(0, e.totalAmount - e.paidAmount) > 0)
      .slice(0, 2)
      .forEach((evt) => {
        const due = Math.max(0, evt.totalAmount - evt.paidAmount);
        alerts.push({
          id: `due-${evt.id}`,
          title: `Balance pending for ${evt.coupleNames}`,
          detail: `${formatInr(due)} remaining${evt.paymentLocked ? ' (gallery locked)' : ''}.`,
          actionLabel: 'Create UPI Invoice',
          to: '/app/invoices',
          severity: 'warning',
        });
      });

    // Incomplete face scans
    events
      .filter((e) => e.status === 'scanning' || e.scanProgressPercent < 100)
      .slice(0, 1)
      .forEach((evt) => {
        alerts.push({
          id: `scan-${evt.id}`,
          title: `Resume face scan on ${evt.title}`,
          detail: `Currently ${evt.scanProgressPercent}% indexed across ${evt.photoCount.toLocaleString('en-IN')} photos.`,
          actionLabel: 'Resume Scan',
          to: `/app/events/${evt.id}`,
          severity: 'indigo',
        });
      });

    // Unquoted leads
    const freshInquiries = leads.filter((l) => l.stage === 'inquiry');
    if (freshInquiries.length > 0) {
      alerts.push({
        id: 'fresh-leads',
        title: `${freshInquiries.length} fresh wedding ${
          freshInquiries.length === 1 ? 'inquiry' : 'inquiries'
        } awaiting quote`,
        detail: `${freshInquiries[0].name} • ${freshInquiries[0].city}`,
        actionLabel: 'Open Leads CRM',
        to: '/app/leads',
        severity: 'indigo',
      });
    }

    return alerts.slice(0, 4);
  }, [events, leads, shoots]);

  return (
    <PageTransition className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Studio Overview
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Namaste, {profile?.name?.split(' ')[0] || 'Photographer'}
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Live snapshot of upcoming shoots, INR settlements, indexed photos, and inquiry pipeline.
          </p>
        </div>

        <Link
          to="/app/events/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          New Wedding Event
        </Link>
      </div>

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MotionCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-light-on-surface-variant font-medium">
              Upcoming Shoots
            </p>
            <CalendarDays className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
          </div>
          <p className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
            <AnimatedCounter value={shoots.length} />
          </p>
          <p className="text-xs text-light-on-surface-variant truncate">
            Next: {upcomingShoots[0]?.date || 'This week'} · {upcomingShoots[0]?.city || 'India'}
          </p>
        </MotionCard>

        <MotionCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-light-on-surface-variant font-medium">
              Pending Payments (₹)
            </p>
            <IndianRupee className="w-4 h-4 text-brand-gold stroke-[1.75]" />
          </div>
          <p className="font-display text-3xl font-semibold text-brand-indigo tabular-nums">
            {formatInr(pendingPaymentsInr)}
          </p>
          <p className="text-xs text-light-on-surface-variant">
            Across active wedding balances
          </p>
        </MotionCard>

        <MotionCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-light-on-surface-variant font-medium">
              Photos Processed
            </p>
            <Camera className="w-4 h-4 text-success stroke-[1.75]" />
          </div>
          <p className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
            <AnimatedCounter value={photosProcessed} />
          </p>
          <p className="text-xs text-light-on-surface-variant">
            Google Drive synced 4K thumbnails
          </p>
        </MotionCard>

        <MotionCard className="p-5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-light-on-surface-variant font-medium">
              New Leads
            </p>
            <Users className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
          </div>
          <p className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
            <AnimatedCounter value={newLeadsCount} />
          </p>
          <p className="text-xs text-light-on-surface-variant">
            {leads.length} total in Kanban CRM
          </p>
        </MotionCard>
      </div>

      {/* Earnings Chart + Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Recharts Earnings Chart */}
        <div className="lg:col-span-7 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Season Earnings (INR)
              </h2>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                UPI collections vs. booked wedding contracts across 6 months
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-indigo" />
                Collected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-gold" />
                Contracted
              </span>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={EARNINGS_SERIES}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="indigoFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B5BD6" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#5B5BD6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C9A66B" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#C9A66B" stopOpacity={0.02} />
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
                  tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`}
                  tick={{ fill: '#6B6672', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatInr(Number(value) || 0),
                    name === 'collected' ? 'Collected' : 'Contracted',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#EAE5DF',
                    borderRadius: '14px',
                    fontSize: '12px',
                    boxShadow: '0 10px 30px -6px rgba(42,39,51,0.1)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="projected"
                  stroke="#C9A66B"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#goldFill)"
                />
                <Area
                  type="monotone"
                  dataKey="collected"
                  stroke="#5B5BD6"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#indigoFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Needs Attention Alerts */}
        <div className="lg:col-span-5 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Needs Attention
            </h2>
            <span className="text-xs font-medium text-light-on-surface-variant tabular-nums">
              {attentionAlerts.length} active
            </span>
          </div>

          {attentionAlerts.length === 0 ? (
            <div className="p-6 rounded-2xl bg-light-surface-container-low text-center space-y-2">
              <CheckCircle2 className="w-7 h-7 text-success mx-auto stroke-[1.75]" />
              <p className="text-sm font-semibold text-light-on-surface">
                Everything is on track
              </p>
              <p className="text-xs text-light-on-surface-variant">
                No double bookings, pending scans, or overdue follow-ups right now.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {attentionAlerts.map((alert) => {
                const iconCls =
                  alert.severity === 'error'
                    ? 'bg-blush-rose text-light-error'
                    : alert.severity === 'warning'
                      ? 'bg-brand-gold/15 text-brand-gold'
                      : 'bg-brand-indigo-tint text-brand-indigo';

                return (
                  <div
                    key={alert.id}
                    className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconCls}`}
                      >
                        {alert.severity === 'indigo' ? (
                          <ScanFace className="w-4 h-4 stroke-[1.75]" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 stroke-[1.75]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-light-on-surface">
                          {alert.title}
                        </p>
                        <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                          {alert.detail}
                        </p>
                      </div>
                    </div>
                    <Link
                      to={alert.to}
                      className="text-xs font-semibold text-brand-indigo hover:underline whitespace-nowrap shrink-0 mt-1"
                    >
                      {alert.actionLabel}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Shoots + Recent Wedding Galleries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Upcoming Shoots
            </h2>
            <Link
              to="/app/calendar"
              className="text-xs font-semibold text-brand-indigo hover:underline"
            >
              Open Calendar
            </Link>
          </div>

          <div className="divide-y divide-light-outline-variant">
            {upcomingShoots.map((shoot) => (
              <div
                key={shoot.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-light-on-surface truncate">
                    {shoot.title}
                  </p>
                  <p className="text-xs text-light-on-surface-variant mt-0.5">
                    {shoot.city} · <span className="capitalize">{shoot.shootType}</span>
                  </p>
                </div>
                <span className="text-xs font-medium text-brand-indigo tabular-nums whitespace-nowrap shrink-0">
                  {shoot.date}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Recent Wedding Events
            </h2>
            <Link
              to="/app/events"
              className="text-xs font-semibold text-brand-indigo hover:underline"
            >
              View All Events
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {events.slice(0, 4).map((evt) => (
                <Link
                  key={evt.id}
                  to={`/app/events/${evt.id}`}
                  className="flex items-center gap-3.5 p-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant hover:border-brand-indigo/40 transition-colors"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                    <SafeImage
                      src={evt.coverUrl}
                      alt={evt.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <StatusBadge status={evt.status} />
                      <span className="text-[11px] text-light-on-surface-variant">
                        {evt.city}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-light-on-surface truncate">
                      {evt.title}
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant tabular-nums mt-0.5">
                      {evt.photoCount.toLocaleString('en-IN')} photos
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
};

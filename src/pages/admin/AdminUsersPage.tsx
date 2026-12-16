import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Search,
  ShieldAlert,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  MotionCard,
  PageTransition,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchAllAdminStudios,
  saveAdminComplianceLog,
  updateAdminUserModeration,
} from '../../services/adminWorkspace';
import { AdminStudioRecord } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [studios, setStudios] = useState<AdminStudioRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const list = await fetchAllAdminStudios();
        if (active) setStudios(list);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const cities = useMemo(() => {
    const set = new Set<string>();
    studios.forEach((s) => {
      if (s.city) set.add(s.city);
    });
    return ['all', ...Array.from(set)];
  }, [studios]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return studios.filter((s) => {
      const matchesQ =
        !q ||
        s.studioName.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q);
      const matchesPlan =
        planFilter === 'all' ||
        (planFilter === 'free'
          ? s.plan === 'free' || s.plan === 'starter'
          : s.plan === planFilter);
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      const matchesCity = cityFilter === 'all' || s.city === cityFilter;
      return matchesQ && matchesPlan && matchesStatus && matchesCity;
    });
  }, [studios, searchQuery, planFilter, statusFilter, cityFilter]);

  const handleToggleStatus = async (
    studio: AdminStudioRecord,
    nextStatus: 'active' | 'suspended'
  ) => {
    setBusyId(studio.id);
    try {
      await updateAdminUserModeration(studio, { status: nextStatus });
      setStudios((prev) =>
        prev.map((s) => (s.id === studio.id ? { ...s, status: nextStatus } : s))
      );
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: studio.studioName,
        subjectContact: studio.email,
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action:
          nextStatus === 'suspended'
            ? `Admin suspended studio account (${studio.email})`
            : `Admin activated studio account (${studio.email})`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast(
        nextStatus === 'suspended'
          ? `${studio.studioName} suspended.`
          : `${studio.studioName} activated.`,
        nextStatus === 'suspended' ? 'info' : 'success'
      );
    } catch {
      showToast('Failed to update studio status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Studios & Users
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Photographer Directory & Account Moderation
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Search studios by city, subscription tier, or KYC state and suspend or activate access.
          </p>
        </div>

        <div className="text-xs text-light-on-surface-variant tabular-nums">
          Showing <span className="font-semibold text-light-on-surface">{filtered.length}</span> of{' '}
          {studios.length} accounts
        </div>
      </div>

      {/* Filter Bar */}
      <MotionCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search studio, owner, email, or city…"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand-indigo"
            />
          </div>

          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            aria-label="Filter by plan"
            className="px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
          >
            <option value="all">All Plans</option>
            <option value="free">Free / Starter</option>
            <option value="pro">Pro (₹799)</option>
            <option value="studio">Studio (₹1,999)</option>
            <option value="atelier">Atelier</option>
            <option value="per_event">Per-event (₹299)</option>
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="pending_kyc">Pending KYC</option>
              <option value="suspended">Suspended</option>
            </select>

            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by city"
              className="px-3 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
            >
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Cities' : c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </MotionCard>

      {/* Table */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <MotionCard className="p-10 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-brand-gold mx-auto stroke-[1.75]" />
          <p className="font-display text-xl font-semibold text-light-on-surface">
            No matching studio accounts
          </p>
          <p className="text-xs text-light-on-surface-variant">
            Clear your search or city/plan filters to see all photographers.
          </p>
        </MotionCard>
      ) : (
        <MotionCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low/70 text-[11px] uppercase tracking-[0.08em] text-light-on-surface-variant">
                  <th className="py-3.5 px-5 font-semibold">Studio & Owner</th>
                  <th className="py-3.5 px-4 font-semibold">Plan</th>
                  <th className="py-3.5 px-4 font-semibold">City</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Events</th>
                  <th className="py-3.5 px-4 font-semibold text-right">GMV (₹)</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-sm">
                {filtered.map((studio) => {
                  const isBusy = busyId === studio.id;
                  return (
                    <tr
                      key={studio.id}
                      className="hover:bg-light-surface-container-low/40 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-light-on-surface">
                          {studio.studioName}
                        </p>
                        <p className="text-xs text-light-on-surface-variant">
                          {studio.ownerName} · {studio.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-xs font-semibold uppercase text-brand-indigo">
                          {studio.plan.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-light-on-surface-variant">
                        {studio.city}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-light-on-surface">
                        {studio.eventsCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-semibold text-light-on-surface">
                        {formatInr(studio.gmvInr)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={studio.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {studio.status === 'suspended' ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleStatus(studio, 'active')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-success/12 text-success text-xs font-semibold hover:bg-success/20 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Activate
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {studio.status === 'pending_kyc' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleStatus(studio, 'active')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold hover:bg-brand-indigo/15 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleStatus(studio, 'suspended')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blush-rose/70 text-light-error text-xs font-semibold hover:bg-blush-rose transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              Suspend
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </MotionCard>
      )}
    </PageTransition>
  );
};

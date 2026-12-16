import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  History,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  MotionCard,
  PageTransition,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchAdminComplianceLogs,
  fetchAllAdminEvents,
  fetchAllGuestSearchesForCompliance,
  saveAdminComplianceLog,
} from '../../services/adminWorkspace';
import { ComplianceNotice, GuestSearch, WeddingEvent } from '../../types';

type ComplianceTab = 'consent' | 'schedule' | 'requests' | 'audit';

export const AdminCompliancePage: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<ComplianceTab>('consent');
  const [logs, setLogs] = useState<ComplianceNotice[]>([]);
  const [searches, setSearches] = useState<GuestSearch[]>([]);
  const [events, setEvents] = useState<WeddingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContact, setNewContact] = useState('');
  const [newEventTitle, setNewEventTitle] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [cLogs, gSearches, evts] = await Promise.all([
          fetchAdminComplianceLogs(),
          fetchAllGuestSearchesForCompliance(),
          fetchAllAdminEvents(),
        ]);
        if (!active) return;
        setLogs(cLogs);
        setSearches(gSearches);
        setEvents(evts);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const deletionRequests = useMemo(
    () => logs.filter((l) => l.kind === 'deletion_request'),
    [logs]
  );
  const auditLogs = useMemo(
    () => logs.filter((l) => l.kind === 'audit'),
    [logs]
  );
  const purgeSchedules = useMemo(
    () => logs.filter((l) => l.kind === 'purge_schedule' || !l.kind),
    [logs]
  );

  const handleCompleteItem = async (item: ComplianceNotice) => {
    const updated: ComplianceNotice = {
      ...item,
      status: 'completed',
    };
    try {
      await saveAdminComplianceLog(updated);
      setLogs((prev) => prev.map((l) => (l.id === item.id ? updated : l)));
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: item.eventTitle,
        subjectContact: item.subjectContact || '',
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action: `Completed DPDP action (${item.id}): ${item.action}`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast(`DPDP record ${item.id} marked completed.`, 'success');
    } catch {
      showToast('Failed to update compliance log.', 'error');
    }
  };

  const handleCreateDeletionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContact.trim() || !newEventTitle.trim()) {
      showToast('Enter guest contact and event title.', 'error');
      return;
    }
    try {
      const created = await saveAdminComplianceLog({
        kind: 'deletion_request',
        eventTitle: newEventTitle.trim(),
        subjectContact: newContact.trim(),
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action: 'DPDP Section 12 right-to-erasure request logged by Super Admin',
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'pending',
      });
      setLogs((prev) => [created, ...prev]);
      setNewContact('');
      setNewEventTitle('');
      showToast('Deletion request logged in DPDP queue.', 'success');
    } catch {
      showToast('Could not save deletion request.', 'error');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            DPDP Act Compliance
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Consent Logs, Biometric Purge & Audit Trail
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Digital Personal Data Protection Act (India) governance for guest consent and 128-D face descriptor retention.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-success/10 text-success text-xs font-semibold self-start sm:self-auto">
          <ShieldCheck className="w-4 h-4" />
          Ephemeral Selfie Mode Active
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-white border border-light-outline-variant shadow-editorial-sm">
        {(
          [
            { id: 'consent', label: `Consent Logs (${searches.length})` },
            { id: 'schedule', label: 'Face-Data Deletion Schedule' },
            { id: 'requests', label: `Deletion Requests (${deletionRequests.length})` },
            { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-brand-indigo-tint text-brand-indigo'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : tab === 'consent' ? (
        <MotionCard className="overflow-hidden">
          <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-brand-indigo" />
              <h2 className="font-display text-lg font-semibold text-light-on-surface">
                Verified Guest Consent Logs
              </h2>
            </div>
            <span className="text-xs text-light-on-surface-variant">
              Selfies discarded immediately post-match
            </span>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {searches.map((gs) => (
              <div
                key={gs.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-light-on-surface font-mono text-xs">
                    {gs.whatsapp}
                  </p>
                  <p className="text-xs text-light-on-surface-variant">
                    Event: {gs.eventId} · Matched{' '}
                    <span className="font-semibold text-light-on-surface tabular-nums">
                      {gs.matchedCount}
                    </span>{' '}
                    photos · {gs.createdAt}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {gs.consent ? 'Explicit Consent Recorded' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </MotionCard>
      ) : tab === 'schedule' ? (
        <div className="space-y-4">
          <MotionCard className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-brand-gold" />
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Scheduled Event Face-Descriptor Auto-Purge
              </h2>
            </div>
            <div className="divide-y divide-light-outline-variant">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-light-on-surface">
                      {evt.title}
                    </p>
                    <p className="text-xs text-light-on-surface-variant">
                      {evt.photoCount.toLocaleString('en-IN')} indexed photos · Auto-delete face descriptors on{' '}
                      <span className="font-semibold text-light-on-surface">
                        {evt.faceDeleteDate || '90 days post-event'}
                      </span>
                    </p>
                  </div>
                  <StatusBadge status={evt.status} />
                </div>
              ))}
            </div>
          </MotionCard>

          <div className="space-y-3">
            {purgeSchedules.map((log) => (
              <MotionCard
                key={log.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-light-on-surface">
                    {log.eventTitle}
                  </p>
                  <p className="text-xs text-light-on-surface-variant mt-0.5">
                    {log.action} · Target: {log.scheduledDate}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge
                    status={log.status === 'completed' ? 'delivered' : 'live'}
                  />
                  {log.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => void handleCompleteItem(log)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blush-rose/80 text-light-error text-xs font-semibold hover:bg-blush-rose cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Execute Purge
                    </button>
                  )}
                </div>
              </MotionCard>
            ))}
          </div>
        </div>
      ) : tab === 'requests' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <MotionCard className="p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-light-on-surface">
              Log Erasure Request
            </h2>
            <form onSubmit={handleCreateDeletionRequest} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Guest Phone / Email
                </label>
                <input
                  type="text"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  placeholder="+91 98204 51209"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Wedding Gallery
                </label>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="Priya & Rohan — Sharma Wedding"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Deletion Request
              </button>
            </form>
          </MotionCard>

          <div className="lg:col-span-2 space-y-3">
            {deletionRequests.map((req) => (
              <MotionCard
                key={req.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-brand-indigo">
                      {req.id}
                    </span>
                    <StatusBadge
                      status={req.status === 'completed' ? 'delivered' : 'pending_kyc'}
                    />
                  </div>
                  <p className="text-sm font-semibold text-light-on-surface mt-1">
                    {req.eventTitle}
                  </p>
                  <p className="text-xs text-light-on-surface-variant mt-0.5">
                    {req.action} · Subject: {req.subjectContact}
                  </p>
                </div>
                {req.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => void handleCompleteItem(req)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-success/12 text-success text-xs font-semibold hover:bg-success/20 cursor-pointer shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Complete Erasure
                  </button>
                )}
              </MotionCard>
            ))}
          </div>
        </div>
      ) : (
        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-brand-indigo" />
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Immutable Admin Audit Logs
            </h2>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-semibold text-light-on-surface">{log.action}</p>
                  <p className="text-xs text-light-on-surface-variant">
                    Target: {log.eventTitle} · Actor: {log.actorEmail || 'Super Admin'} ·{' '}
                    {log.scheduledDate}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  {log.id}
                </span>
              </div>
            ))}
          </div>
        </MotionCard>
      )}
    </PageTransition>
  );
};

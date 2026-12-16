import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  EyeOff,
  LifeBuoy,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  MotionCard,
  PageTransition,
  SkeletonCard,
  StatusBadge,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  fetchAdminSupportTickets,
  saveAdminComplianceLog,
  saveAdminSupportTicket,
} from '../../services/adminWorkspace';
import { SupportTicket } from '../../types';

type SupportView = 'inbox' | 'reports';

export const AdminSupportPage: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [view, setView] = useState<SupportView>('inbox');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick new ticket modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newStudio, setNewStudio] = useState('');
  const [newCategory, setNewCategory] = useState<'support' | 'wrong_photo' | 'takedown'>('support');
  const [newSubject, setNewSubject] = useState('');
  const [newEventSlug, setNewEventSlug] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const list = await fetchAdminSupportTickets();
        if (active) setTickets(list);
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
    return tickets.filter((t) => {
      const cat = t.category || 'support';
      const matchesView =
        view === 'inbox'
          ? cat === 'support'
          : cat === 'wrong_photo' || cat === 'takedown';
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchesQ =
        !q ||
        t.studioName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.eventSlug || '').toLowerCase().includes(q);
      return matchesView && matchesStatus && matchesQ;
    });
  }, [tickets, view, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    const inboxOpen = tickets.filter(
      (t) =>
        (t.category || 'support') === 'support' &&
        (t.status === 'open' || t.status === 'investigating')
    ).length;
    const reportsOpen = tickets.filter(
      (t) =>
        (t.category === 'wrong_photo' || t.category === 'takedown') &&
        (t.status === 'open' || t.status === 'investigating')
    ).length;
    return { inboxOpen, reportsOpen };
  }, [tickets]);

  const handleStatusUpdate = async (
    ticket: SupportTicket,
    nextStatus: SupportTicket['status']
  ) => {
    const updated: SupportTicket = {
      ...ticket,
      status: nextStatus,
      updatedAt: 'Just now',
    };
    try {
      await saveAdminSupportTicket(updated);
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? updated : t)));
      if (nextStatus === 'removed' || nextStatus === 'resolved') {
        await saveAdminComplianceLog({
          kind: 'audit',
          eventTitle: ticket.eventSlug || ticket.studioName,
          subjectContact: ticket.reporterContact || '',
          actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
          action:
            nextStatus === 'removed'
              ? `Photo takedown executed (${ticket.photoRef || ticket.id}) for ${ticket.studioName}`
              : `Support ticket ${ticket.id} marked resolved`,
          scheduledDate: new Date().toISOString().slice(0, 10),
          status: 'completed',
        });
      }
      showToast(
        nextStatus === 'removed'
          ? `Photo removed & takedown logged for ${ticket.id}.`
          : `Ticket ${ticket.id} updated to ${nextStatus}.`,
        'success'
      );
    } catch {
      showToast('Could not update ticket status.', 'error');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudio.trim() || !newSubject.trim()) {
      showToast('Studio name and summary are required.', 'error');
      return;
    }
    const created: SupportTicket = {
      id: `${newCategory === 'support' ? 'TKT' : 'RPT'}-${Math.floor(420 + Math.random() * 500)}`,
      category: newCategory,
      studioName: newStudio.trim(),
      eventSlug: newEventSlug.trim(),
      subject: newSubject.trim(),
      priority: newCategory === 'support' ? 'normal' : 'high',
      status: 'open',
      updatedAt: 'Just now',
    };
    try {
      await saveAdminSupportTicket(created);
      setTickets((prev) => [created, ...prev]);
      setShowNewModal(false);
      setNewStudio('');
      setNewSubject('');
      setNewEventSlug('');
      setView(newCategory === 'support' ? 'inbox' : 'reports');
      showToast(`Ticket ${created.id} added to queue.`, 'success');
    } catch {
      showToast('Failed to log ticket.', 'error');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Support & Trust Queue
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Studio Inbox, Wrong Photo & Takedown Reports
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Resolve studio KYC/onboarding questions and act on guest wrong-photo or privacy takedown flags.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Log Support / Takedown Case
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-white border border-light-outline-variant shadow-editorial-sm self-start">
          <button
            type="button"
            onClick={() => setView('inbox')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              view === 'inbox'
                ? 'bg-brand-indigo-tint text-brand-indigo'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Ticket Inbox ({counts.inboxOpen} open)
          </button>
          <button
            type="button"
            onClick={() => setView('reports')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              view === 'reports'
                ? 'bg-blush-rose text-light-error'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Wrong Photo & Takedowns ({counts.reportsOpen} active)
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tickets…"
              className="pl-9 pr-3.5 py-2 rounded-2xl bg-white border border-light-outline-variant text-xs focus:outline-none focus:border-brand-indigo"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by ticket status"
            className="px-3 py-2 rounded-2xl bg-white border border-light-outline-variant text-xs focus:outline-none focus:border-brand-indigo"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
            <option value="removed">Photo Removed</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <MotionCard className="p-10 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-success mx-auto" />
          <p className="font-display text-lg font-semibold text-light-on-surface">
            Queue is clear
          </p>
          <p className="text-xs text-light-on-surface-variant">
            No {view === 'inbox' ? 'support tickets' : 'wrong-photo or takedown reports'} match your filter.
          </p>
        </MotionCard>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const isReport =
              t.category === 'wrong_photo' || t.category === 'takedown';
            return (
              <MotionCard
                key={t.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                      isReport
                        ? 'bg-blush-rose text-light-error'
                        : 'bg-brand-gold/15 text-brand-gold'
                    }`}
                  >
                    {t.category === 'takedown' ? (
                      <AlertOctagon className="w-5 h-5" />
                    ) : t.category === 'wrong_photo' ? (
                      <ShieldAlert className="w-5 h-5" />
                    ) : (
                      <LifeBuoy className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-brand-indigo">
                        {t.id}
                      </span>
                      <StatusBadge
                        status={
                          t.status === 'resolved' || t.status === 'removed'
                            ? 'delivered'
                            : t.status === 'investigating'
                            ? 'scanning'
                            : 'pending_kyc'
                        }
                      />
                      <span className="text-xs font-semibold text-light-on-surface">
                        {t.studioName}
                      </span>
                      {t.priority === 'high' && (
                        <span className="text-[11px] font-semibold text-light-error">
                          High Priority
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-light-on-surface">
                      {t.subject}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-light-on-surface-variant">
                      <span>Updated {t.updatedAt}</span>
                      {t.eventSlug && (
                        <>
                          <span>·</span>
                          <Link
                            to={`/e/${t.eventSlug}`}
                            className="text-brand-indigo font-medium hover:underline"
                          >
                            /e/{t.eventSlug}
                          </Link>
                        </>
                      )}
                      {t.photoRef && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-light-on-surface">
                            Photo: {t.photoRef}
                          </span>
                        </>
                      )}
                      {t.reporterContact && (
                        <>
                          <span>·</span>
                          <span>Reporter: {t.reporterContact}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {t.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(t, 'investigating')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-light-outline-variant bg-white text-xs font-medium text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5 text-brand-gold" />
                      Investigate
                    </button>
                  )}

                  {isReport && t.status !== 'removed' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(t, 'removed')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blush-rose/80 text-light-error text-xs font-semibold hover:bg-blush-rose cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Execute Takedown
                    </button>
                  )}

                  {t.status !== 'resolved' && t.status !== 'removed' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(t, 'resolved')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-success/12 text-success text-xs font-semibold hover:bg-success/20 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Resolve
                    </button>
                  )}
                </div>
              </MotionCard>
            );
          })}
        </div>
      )}

      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setShowNewModal(false)}
            className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-light-on-surface">
              Log Support or Takedown Case
            </h3>
            <form onSubmit={handleCreateTicket} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Queue Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(
                      e.target.value as 'support' | 'wrong_photo' | 'takedown'
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                >
                  <option value="support">Studio Support Ticket</option>
                  <option value="wrong_photo">Wrong Photo Match Report</option>
                  <option value="takedown">DPDP Privacy Takedown Request</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Studio Name
                </label>
                <input
                  type="text"
                  value={newStudio}
                  onChange={(e) => setNewStudio(e.target.value)}
                  placeholder="Atelier Aarav Photography"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Event Slug (optional)
                </label>
                <input
                  type="text"
                  value={newEventSlug}
                  onChange={(e) => setNewEventSlug(e.target.value)}
                  placeholder="sharma-wedding"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Summary
                </label>
                <textarea
                  rows={3}
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Describe the studio request or takedown reason…"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="flex-1 py-2.5 rounded-2xl border border-light-outline-variant text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold cursor-pointer"
                >
                  Save Case
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageTransition>
  );
};

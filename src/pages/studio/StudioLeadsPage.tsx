import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar,
  GripVertical,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  PageTransition,
  SkeletonCard,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  deleteStudioLead,
  fetchStudioLeads,
  saveStudioLead,
  updateLeadStageInFirestore,
} from '../../services/studioWorkspace';
import { LeadRecord, LeadStage } from '../../types';

const KANBAN_COLUMNS: {
  id: LeadStage;
  label: string;
  accentClass: string;
}[] = [
  { id: 'inquiry', label: 'Inquiry', accentClass: 'bg-brand-indigo-tint text-brand-indigo' },
  { id: 'quote_sent', label: 'Quote Sent', accentClass: 'bg-brand-gold/15 text-brand-gold' },
  { id: 'advance_paid', label: 'Advance Paid', accentClass: 'bg-success/12 text-success' },
  { id: 'shoot_done', label: 'Shoot Done', accentClass: 'bg-blush-rose text-light-on-surface' },
  { id: 'delivered', label: 'Delivered', accentClass: 'bg-light-surface-container text-light-on-surface-variant' },
];

const DraggableLeadCard: React.FC<{
  lead: LeadRecord;
  onOpen: (lead: LeadRecord) => void;
}> = ({ lead, onOpen }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: lead.id,
      data: { lead },
    });

  const style: React.CSSProperties = transform
    ? { transform: CSS.Translate.toString(transform) }
    : {};

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl bg-white border border-light-outline-variant p-4 shadow-editorial-sm transition-shadow hover:shadow-editorial-md space-y-2.5 ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(lead)}
          className="text-left min-w-0 flex-1 cursor-pointer"
        >
          <p className="text-sm font-semibold text-light-on-surface truncate hover:text-brand-indigo transition-colors">
            {lead.name}
          </p>
          <p className="text-xs text-light-on-surface-variant truncate mt-0.5">
            {lead.eventType}
          </p>
        </button>

        <button
          type="button"
          aria-label={`Drag ${lead.name}`}
          {...attributes}
          {...listeners}
          className="p-1.5 rounded-lg text-light-on-surface-variant hover:bg-light-surface-container-low cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-4 h-4 stroke-[1.75]" />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onOpen(lead)}
        className="w-full text-left space-y-2 cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 stroke-[1.75]" />
            {lead.city}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="w-3.5 h-3.5 stroke-[1.75]" />
            {lead.date}
          </span>
        </div>

        <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between">
          <span className="text-[11px] text-light-on-surface-variant">
            {lead.source}
          </span>
          <span className="text-xs font-semibold text-brand-indigo tabular-nums">
            {formatInr(lead.budget)}
          </span>
        </div>
      </button>
    </div>
  );
};

const KanbanColumn: React.FC<{
  column: (typeof KANBAN_COLUMNS)[number];
  leads: LeadRecord[];
  onOpenLead: (lead: LeadRecord) => void;
}> = ({ column, leads, onOpenLead }) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const columnTotal = leads.reduce((sum, l) => sum + (l.budget || 0), 0);

  return (
    <div
      ref={setNodeRef}
      className={`min-w-[272px] flex-1 rounded-[22px] border p-3.5 flex flex-col gap-3 transition-colors ${
        isOver
          ? 'bg-brand-indigo-tint/45 border-brand-indigo/45'
          : 'bg-light-surface-container-low/80 border-light-outline-variant'
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${column.accentClass}`}
          >
            {column.label}
          </span>
          <span className="text-xs font-semibold text-light-on-surface-variant tabular-nums">
            {leads.length}
          </span>
        </div>
        <span className="text-[11px] font-medium text-light-on-surface-variant tabular-nums">
          {formatInr(columnTotal)}
        </span>
      </div>

      <div className="space-y-2.5 min-h-[180px]">
        {leads.map((lead) => (
          <DraggableLeadCard key={lead.id} lead={lead} onOpen={onOpenLead} />
        ))}
        {leads.length === 0 && (
          <div className="h-28 rounded-2xl border border-dashed border-light-outline-variant flex items-center justify-center text-xs text-light-on-surface-variant px-4 text-center">
            Drop lead card here
          </div>
        )}
      </div>
    </div>
  );
};

export const StudioLeadsPage: React.FC = () => {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const { showToast } = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [activeDragLead, setActiveDragLead] = useState<LeadRecord | null>(null);
  const [drawerLead, setDrawerLead] = useState<LeadRecord | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+91 ');
  const [newCity, setNewCity] = useState('Mumbai');
  const [newEventType, setNewEventType] = useState('3-Day Wedding');
  const [newDate, setNewDate] = useState('2027-01-24');
  const [newBudget, setNewBudget] = useState('220000');
  const [newSource, setNewSource] = useState('Instagram Reels');
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const list = await fetchStudioLeads(ownerId);
      if (active) {
        setLeads(list);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId]);

  const filteredLeads = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q) ||
        l.eventType.toLowerCase().includes(q)
    );
  }, [leads, searchText]);

  const handleDragStart = (event: DragStartEvent) => {
    const found = leads.find((l) => l.id === String(event.active.id)) || null;
    setActiveDragLead(found);
  };

  const moveLeadToStage = async (leadId: string, nextStage: LeadStage) => {
    const target = leads.find((l) => l.id === leadId);
    if (!target || target.stage === nextStage) return;

    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, stage: nextStage } : l))
    );
    if (drawerLead?.id === leadId) {
      setDrawerLead({ ...drawerLead, stage: nextStage });
    }

    try {
      await updateLeadStageInFirestore(target, nextStage);
      const colLabel =
        KANBAN_COLUMNS.find((c) => c.id === nextStage)?.label || nextStage;
      showToast(`Moved ${target.name} to ${colLabel}`, 'success');
    } catch (err) {
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, stage: target.stage } : l))
      );
      showToast(
        err instanceof Error ? err.message : 'Unable to update lead stage.',
        'error'
      );
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragLead(null);
    const overId = event.over?.id ? String(event.over.id) : '';
    const leadId = String(event.active.id);
    if (!overId) return;

    const validStage = KANBAN_COLUMNS.find((c) => c.id === overId)?.id;
    if (validStage) {
      void moveLeadToStage(leadId, validStage);
    }
  };

  const handleSaveDrawerLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerLead) return;
    setSaving(true);
    try {
      const saved = await saveStudioLead(ownerId, drawerLead);
      setLeads((prev) =>
        prev.map((l) => (l.id === drawerLead.id ? saved : l))
      );
      setDrawerLead(saved);
      showToast('Lead details saved', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save lead.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    try {
      await deleteStudioLead(leadId);
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      setDrawerLead(null);
      showToast('Lead removed from CRM', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete lead.',
        'error'
      );
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('Please enter client or couple name.', 'error');
      return;
    }
    setSaving(true);
    try {
      const created = await saveStudioLead(ownerId, {
        name: newName,
        phone: newPhone,
        city: newCity,
        eventType: newEventType,
        date: newDate,
        budget: Number(newBudget) || 150000,
        source: newSource,
        notes: newNotes,
        stage: 'inquiry',
      });
      setLeads((prev) => [created, ...prev]);
      setShowNewModal(false);
      setNewName('');
      setNewNotes('');
      showToast('New wedding inquiry added to Inquiry column', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to create lead.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const buildWhatsappHref = (lead: LeadRecord) => {
    const digits = (lead.phone || '919820411408').replace(/\D/g, '');
    const waPhone = digits.length === 10 ? `91${digits}` : digits;
    const msg = `Namaste ${lead.name}! Thank you for contacting ${
      profile?.studioName || 'our studio'
    } for your ${lead.eventType} in ${lead.city} (${lead.date}). Would love to share our bespoke coverage brochure & availability.`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Leads CRM
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Wedding Inquiry Kanban
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Drag couple cards across stages or open any card to reply directly on WhatsApp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search couple or city..."
              className="pl-9 pr-3.5 py-2 rounded-2xl bg-white border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo w-52"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            Add Lead
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-4 overflow-x-auto pb-3 items-start">
            {KANBAN_COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                column={col}
                leads={filteredLeads.filter((l) => l.stage === col.id)}
                onOpenLead={setDrawerLead}
              />
            ))}
          </div>

          <DragOverlay>
            {activeDragLead ? (
              <div className="w-[272px] rounded-2xl bg-white border-2 border-brand-indigo p-4 shadow-editorial-lg space-y-2">
                <p className="text-sm font-semibold text-light-on-surface">
                  {activeDragLead.name}
                </p>
                <p className="text-xs text-light-on-surface-variant">
                  {activeDragLead.city} • {formatInr(activeDragLead.budget)}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Lead Slide-Over Drawer */}
      {drawerLead && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close lead drawer"
            onClick={() => setDrawerLead(null)}
            className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-light-outline-variant shadow-editorial-lg flex flex-col">
            <div className="px-6 py-5 border-b border-light-outline-variant flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-indigo">
                  Lead Details
                </p>
                <h2 className="font-display text-xl font-semibold text-light-on-surface truncate">
                  {drawerLead.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerLead(null)}
                aria-label="Close drawer"
                className="p-2 rounded-xl bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <form
              onSubmit={handleSaveDrawerLead}
              className="flex-1 overflow-y-auto p-6 space-y-4"
            >
              {/* WhatsApp Quick Reply Banner */}
              <a
                href={buildWhatsappHref(drawerLead)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-2xl bg-success text-white text-sm font-semibold shadow-editorial-sm flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
              >
                <MessageCircle className="w-4 h-4 stroke-[2]" />
                Reply on WhatsApp ({drawerLead.phone || '+91'})
              </a>

              {/* Stage Quick Switcher (Accessible Alternative to Drag) */}
              <div>
                <p className="text-xs font-medium text-light-on-surface-variant mb-2">
                  Pipeline Stage
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {KANBAN_COLUMNS.map((col) => {
                    const active = drawerLead.stage === col.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => void moveLeadToStage(drawerLead.id, col.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-gradient border-transparent text-white'
                            : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                        }`}
                      >
                        {col.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Couple / Client Name
                  </label>
                  <input
                    type="text"
                    value={drawerLead.name}
                    onChange={(e) =>
                      setDrawerLead({ ...drawerLead, name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    WhatsApp Number
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={drawerLead.phone || ''}
                      onChange={(e) =>
                        setDrawerLead({ ...drawerLead, phone: e.target.value })
                      }
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={drawerLead.city}
                    onChange={(e) =>
                      setDrawerLead({ ...drawerLead, city: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Shoot Date
                  </label>
                  <input
                    type="date"
                    value={drawerLead.date}
                    onChange={(e) =>
                      setDrawerLead({ ...drawerLead, date: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Estimated Budget (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={drawerLead.budget}
                    onChange={(e) =>
                      setDrawerLead({
                        ...drawerLead,
                        budget: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Event Coverage
                  </label>
                  <input
                    type="text"
                    value={drawerLead.eventType}
                    onChange={(e) =>
                      setDrawerLead({
                        ...drawerLead,
                        eventType: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Studio Notes &amp; Quote Details
                </label>
                <textarea
                  rows={4}
                  value={drawerLead.notes || ''}
                  onChange={(e) =>
                    setDrawerLead({ ...drawerLead, notes: e.target.value })
                  }
                  placeholder="Crew count, venue details, package notes..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void handleDeleteLead(drawerLead.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-light-outline-variant text-xs font-medium text-light-error hover:bg-blush-rose cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 stroke-[1.75]" />
                  Delete
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Close new lead modal"
            onClick={() => setShowNewModal(false)}
            className="fixed inset-0 bg-light-on-surface/30 backdrop-blur-[2px] cursor-pointer"
          />
          <form
            onSubmit={handleCreateLead}
            className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-[24px] sm:rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Add Wedding Lead
              </h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-2 rounded-xl bg-light-surface-container-low text-light-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Couple / Client Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Ananya & Kabir"
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  WhatsApp Phone
                </label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Event Date
                </label>
                <input
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Coverage Type
                </label>
                <input
                  type="text"
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Budget (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newBudget}
                  onChange={(e) => setNewBudget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Lead Source
              </label>
              <select
                value={newSource}
                onChange={(e) => setNewSource(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
              >
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="WedMeGood">WedMeGood</option>
                <option value="WhatsApp Referral">WhatsApp Referral</option>
                <option value="Portfolio Form">Portfolio Form</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Venue, rituals, deliverables requested..."
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="px-4 py-2 rounded-xl bg-light-surface-container-low text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm cursor-pointer"
              >
                {saving ? 'Adding...' : 'Create Lead'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PageTransition>
  );
};

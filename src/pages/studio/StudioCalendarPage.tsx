import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { MOCK_EVENTS } from '../../data/mockData';
import { PageTransition } from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import {
  createStudioShoot,
  fetchStudioShoots,
} from '../../services/studioWorkspace';
import { StudioShootRecord } from '../../types';

const PEAK_WEDDING_MONTHS = new Set([0, 1, 3, 4, 9, 10, 11]); // Jan, Feb, Apr, May, Oct, Nov, Dec
const MUHURAT_DAYS = new Set([4, 8, 12, 15, 19, 22, 26, 29]);

function toIsoDate(year: number, monthZeroIdx: number, day: number): string {
  const m = String(monthZeroIdx + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function normalizeEventDateToIso(raw: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

export const StudioCalendarPage: React.FC = () => {
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const { showToast } = useToast();

  // Default to Dec 2026 so seasonal highlights & sample double-booking are immediately clear
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11);
  const [shoots, setShoots] = useState<StudioShootRecord[]>([]);
  const [selectedDate, setSelectedDate] = useState('2026-12-19');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2026-12-19');
  const [newCity, setNewCity] = useState('Jaipur');
  const [newType, setNewType] =
    useState<StudioShootRecord['shootType']>('wedding');
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const [loadedShoots, loadedEvents] = await Promise.all([
        fetchStudioShoots(ownerId),
        ownerId ? fetchStudioEvents(ownerId) : Promise.resolve(MOCK_EVENTS),
      ]);
      if (!active) return;

      const merged = [...loadedShoots];
      const existingKeys = new Set(
        merged.map((s) => `${s.date}::${s.title.toLowerCase()}`)
      );

      (loadedEvents.length > 0 ? loadedEvents : MOCK_EVENTS).forEach((evt) => {
        const iso = normalizeEventDateToIso(evt.date);
        if (!iso) return;
        const key = `${iso}::${evt.title.toLowerCase()}`;
        if (!existingKeys.has(key)) {
          merged.push({
            id: `evt-cal-${evt.id}`,
            ownerId: evt.ownerId,
            title: evt.title,
            date: iso,
            city: evt.city,
            shootType: 'wedding',
            notes: `${evt.photoCount.toLocaleString('en-IN')} photos • Gallery event`,
          });
        }
      });

      setShoots(merged);
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId]);

  const shootsByDate = useMemo(() => {
    const map = new Map<string, StudioShootRecord[]>();
    shoots.forEach((s) => {
      const list = map.get(s.date) || [];
      list.push(s);
      map.set(s.date, list);
    });
    return map;
  }, [shoots]);

  const doubleBookings = useMemo(() => {
    const conflicts: { date: string; items: StudioShootRecord[] }[] = [];
    shootsByDate.forEach((items, date) => {
      if (items.length >= 2) {
        conflicts.push({ date, items });
      }
    });
    return conflicts.sort((a, b) => a.date.localeCompare(b.date));
  }, [shootsByDate]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    'en-IN',
    { month: 'long', year: 'numeric' }
  );
  const isPeakWeddingSeason = PEAK_WEDDING_MONTHS.has(viewMonth);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday-first grid offset (0 = Mon ... 6 = Sun)
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: {
      day: number | null;
      iso: string | null;
      isMuhurat: boolean;
    }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null, isMuhurat: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        day: d,
        iso: toIsoDate(viewYear, viewMonth, d),
        isMuhurat: isPeakWeddingSeason && MUHURAT_DAYS.has(d),
      });
    }
    return cells;
  }, [viewYear, viewMonth, isPeakWeddingSeason]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedDayShoots = shootsByDate.get(selectedDate) || [];

  const handleAddShoot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) {
      showToast('Enter shoot title and date.', 'error');
      return;
    }
    setSaving(true);
    try {
      const created = await createStudioShoot(ownerId, {
        title: newTitle,
        date: newDate,
        city: newCity,
        shootType: newType,
        notes: newNotes,
      });
      setShoots((prev) => [...prev, created]);
      setSelectedDate(created.date);
      setShowAddModal(false);
      setNewTitle('');
      setNewNotes('');

      const existingCount = shootsByDate.get(created.date)?.length || 0;
      if (existingCount >= 1) {
        showToast(
          `Added shoot — Double-booking alert triggered on ${created.date}!`,
          'info'
        );
      } else {
        showToast(`Shoot scheduled for ${created.date}`, 'success');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to schedule shoot.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Shoot Calendar
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Wedding Season &amp; Muhurat Planner
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Track wedding season peaks, crew allocations, and automatic double-booking warnings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewDate(selectedDate);
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2]" />
          Schedule Shoot / Hold
        </button>
      </div>

      {/* Double-Booking Warning Banner */}
      {doubleBookings.length > 0 && (
        <div className="rounded-[22px] bg-blush-rose/80 border border-light-error/30 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white text-light-error flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 stroke-[1.75]" />
            </span>
            <div>
              <p className="text-sm font-semibold text-light-on-surface">
                Double-Booking Alert: {doubleBookings.length} overlapping{' '}
                {doubleBookings.length === 1 ? 'date' : 'dates'} detected
              </p>
              <p className="text-xs text-light-on-surface-variant mt-0.5">
                {doubleBookings
                  .map(
                    (c) =>
                      `${c.date} (${c.items.map((i) => i.city).join(' & ')})`
                  )
                  .join(' · ')}{' '}
                — Confirm separate photography crews or reassign dates.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const first = doubleBookings[0].date;
              const [y, m] = first.split('-').map(Number);
              if (y && m) {
                setViewYear(y);
                setViewMonth(m - 1);
              }
              setSelectedDate(first);
            }}
            className="px-4 py-2 rounded-xl bg-white border border-light-error/25 text-xs font-semibold text-light-error hover:bg-white/90 shrink-0 self-start md:self-auto cursor-pointer"
          >
            Jump to {doubleBookings[0].date}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Month View Grid */}
        <div className="lg:col-span-8 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-light-on-surface">
                {monthLabel}
              </h2>
              {isPeakWeddingSeason && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-gold/15 text-brand-gold text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5 stroke-[1.75]" />
                  Peak Wedding Season
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="p-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-brand-indigo/40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewYear(now.getFullYear());
                  setViewMonth(now.getMonth());
                }}
                className="px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:border-brand-indigo/40 cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="p-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-brand-indigo/40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-light-on-surface-variant pb-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-brand-gold/25 border border-brand-gold/40" />
              Auspicious Muhurat Date
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-brand-indigo-tint border border-brand-indigo/30" />
              Booked Shoot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-blush-rose border border-light-error/40" />
              Double-Booked Conflict
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-light-on-surface-variant pb-1">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="min-h-[76px] sm:min-h-[88px]" />;
              }

              const dayShoots = shootsByDate.get(cell.iso) || [];
              const hasDouble = dayShoots.length >= 2;
              const isSelected = selectedDate === cell.iso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso!)}
                  className={`min-h-[76px] sm:min-h-[88px] rounded-2xl border p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${
                    hasDouble
                      ? 'bg-blush-rose/70 border-light-error/45'
                      : isSelected
                        ? 'bg-brand-indigo-tint/60 border-brand-indigo ring-2 ring-brand-indigo/20'
                        : cell.isMuhurat
                          ? 'bg-brand-gold/10 border-brand-gold/30 hover:border-brand-indigo/40'
                          : 'bg-light-surface-container-low/65 border-light-outline-variant hover:border-brand-indigo/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isSelected ? 'text-brand-indigo' : 'text-light-on-surface'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {hasDouble ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-light-error shrink-0 stroke-[2]" />
                    ) : cell.isMuhurat ? (
                      <span
                        title="Peak Muhurat Date"
                        className="text-[9px] font-semibold text-brand-gold uppercase tracking-wider hidden sm:inline"
                      >
                        Muhurat
                      </span>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    {dayShoots.slice(0, 2).map((s) => (
                      <div
                        key={s.id}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-medium truncate ${
                          hasDouble
                            ? 'bg-white text-light-error border border-light-error/20'
                            : 'bg-white text-brand-indigo border border-brand-indigo/15'
                        }`}
                      >
                        {s.city}
                      </div>
                    ))}
                    {dayShoots.length > 2 && (
                      <p className="text-[10px] font-semibold text-light-error tabular-nums">
                        +{dayShoots.length - 2} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Agenda */}
        <div className="lg:col-span-4 bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold">
                Day Schedule
              </p>
              <h3 className="font-display text-xl font-semibold text-light-on-surface tabular-nums mt-0.5">
                {selectedDate}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewDate(selectedDate);
                setShowAddModal(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold cursor-pointer"
            >
              + Add
            </button>
          </div>

          {selectedDayShoots.length >= 2 && (
            <div className="p-3.5 rounded-2xl bg-blush-rose border border-light-error/30 text-xs text-light-on-surface space-y-1">
              <p className="font-semibold text-light-error inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 stroke-[2]" />
                Crew Conflict Warning
              </p>
              <p className="text-light-on-surface-variant">
                {selectedDayShoots.length} bookings fall on {selectedDate}. Verify Lead &amp; Second Shooter crew assignments.
              </p>
            </div>
          )}

          {selectedDayShoots.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <CalendarIcon className="w-7 h-7 text-light-on-surface-variant mx-auto stroke-[1.5]" />
              <p className="text-sm font-semibold text-light-on-surface">
                Open Date
              </p>
              <p className="text-xs text-light-on-surface-variant">
                No weddings or pre-wedding shoots booked on {selectedDate}.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedDayShoots.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-indigo">
                      {s.shootType}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-light-on-surface-variant">
                      <MapPin className="w-3 h-3 stroke-[1.75]" />
                      {s.city}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-light-on-surface">
                    {s.title}
                  </p>
                  {s.notes && (
                    <p className="text-xs text-light-on-surface-variant leading-relaxed">
                      {s.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Shoot Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Close shoot modal"
            onClick={() => setShowAddModal(false)}
            className="fixed inset-0 bg-light-on-surface/30 backdrop-blur-[2px] cursor-pointer"
          />
          <form
            onSubmit={handleAddShoot}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-light-on-surface">
                Schedule Wedding Shoot
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl bg-light-surface-container-low text-light-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Shoot / Couple Title
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Kavya & Pranav — Pheras"
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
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
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Ceremony / Shoot Type
              </label>
              <select
                value={newType}
                onChange={(e) =>
                  setNewType(e.target.value as StudioShootRecord['shootType'])
                }
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
              >
                <option value="wedding">Wedding / Pheras</option>
                <option value="haldi">Haldi</option>
                <option value="sangeet">Sangeet</option>
                <option value="prewedding">Pre-Wedding</option>
                <option value="hold">Soft Date Hold</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                Crew &amp; Venue Notes
              </label>
              <textarea
                rows={2}
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Venue, team lead, call time..."
                className="w-full px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-light-surface-container-low text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save to Calendar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PageTransition>
  );
};

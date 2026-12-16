import React, { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CreditCard,
  ExternalLink,
  FolderKanban,
  Globe,
  IndianRupee,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { MOCK_EVENTS } from '../../data/mockData';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import { slugifyStudioName } from '../../services/studioWorkspace';
import { WeddingEvent } from '../../types';

interface StudioCommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STUDIO_ROUTES = [
  { label: 'Dashboard Overview', path: '/app', icon: LayoutDashboard, keywords: 'home kpis earnings' },
  { label: 'Wedding Events', path: '/app/events', icon: FolderKanban, keywords: 'galleries drive folders' },
  { label: 'Create New Wedding Event', path: '/app/events/new', icon: Plus, keywords: 'wizard add event' },
  { label: 'Leads Kanban CRM', path: '/app/leads', icon: Users, keywords: 'pipeline inquiry whatsapp' },
  { label: 'Invoices & GST Builder', path: '/app/invoices', icon: IndianRupee, keywords: 'pdf upi tax' },
  { label: 'Shoot Calendar & Muhurat', path: '/app/calendar', icon: CalendarDays, keywords: 'schedule wedding dates' },
  { label: 'Portfolio Site Builder', path: '/app/portfolio', icon: Globe, keywords: 'public showcase microsite' },
  { label: 'Billing & Usage Meter', path: '/app/billing', icon: CreditCard, keywords: 'plan pricing razorpay' },
  { label: 'Studio Settings', path: '/app/settings', icon: Settings, keywords: 'profile gstin' },
];

export const StudioCommandPalette: React.FC<StudioCommandPaletteProps> = ({
  open,
  onOpenChange,
}) => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const ownerId = profile?.id || user?.uid || '';
  const [events, setEvents] = useState<WeddingEvent[]>(MOCK_EVENTS);

  const studioSlug = slugifyStudioName(
    profile?.studioName || 'Atelier Aarav Photography'
  );

  // Global Cmd+K / Ctrl+K shortcut & Escape close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  // Load studio events when opened so user can jump straight to a wedding
  useEffect(() => {
    if (!open) return;
    let active = true;
    async function load() {
      try {
        const fetched = ownerId ? await fetchStudioEvents(ownerId) : [];
        if (active && fetched.length > 0) {
          setEvents(fetched);
        }
      } catch {
        // Retain fallback events list
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [open, ownerId]);

  if (!open) return null;

  const goTo = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Quick Navigation"
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => onOpenChange(false)}
        className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-xl bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-lg overflow-hidden">
        <Command label="Studio Command Palette" className="w-full">
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-light-outline-variant bg-light-surface-container-low/50">
            <Search className="w-4 h-4 text-brand-indigo shrink-0" />
            <Command.Input
              autoFocus
              placeholder="Jump to studio page, wedding event, or action…"
              className="flex-1 bg-transparent text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close search"
              className="p-1.5 rounded-xl text-light-on-surface-variant hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2 space-y-2">
            <Command.Empty className="py-10 text-center text-xs text-light-on-surface-variant">
              No matching pages or wedding galleries found.
            </Command.Empty>

            <Command.Group
              heading="Studio Navigation"
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-light-on-surface-variant"
            >
              {STUDIO_ROUTES.map((item) => {
                const Icon = item.icon;
                return (
                  <Command.Item
                    key={item.path}
                    value={`${item.label} ${item.keywords}`}
                    onSelect={() => goTo(item.path)}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-sm text-light-on-surface cursor-pointer transition-colors data-[selected=true]:bg-brand-indigo-tint data-[selected=true]:text-brand-indigo"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0 stroke-[1.75]" />
                      <span className="truncate font-medium">{item.label}</span>
                    </div>
                    <span className="text-[11px] text-light-on-surface-variant shrink-0">
                      {item.path}
                    </span>
                  </Command.Item>
                );
              })}
            </Command.Group>

            <Command.Separator className="h-px bg-light-outline-variant mx-2" />

            <Command.Group
              heading="Wedding Events"
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-light-on-surface-variant"
            >
              {events.slice(0, 6).map((evt) => (
                <Command.Item
                  key={evt.id}
                  value={`${evt.title} ${evt.city} ${evt.slug}`}
                  onSelect={() => goTo(`/app/events/${evt.id}`)}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-sm text-light-on-surface cursor-pointer transition-colors data-[selected=true]:bg-brand-indigo-tint data-[selected=true]:text-brand-indigo"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Sparkles className="w-4 h-4 text-brand-gold shrink-0 stroke-[1.75]" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{evt.title}</p>
                      <p className="text-[11px] text-light-on-surface-variant truncate">
                        {evt.city} • {evt.photoCount.toLocaleString('en-IN')} photos
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium capitalize text-light-on-surface-variant shrink-0">
                    {evt.status}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Separator className="h-px bg-light-outline-variant mx-2" />

            <Command.Group
              heading="Live Public Links"
              className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.1em] [&_[cmdk-group-heading]]:text-light-on-surface-variant"
            >
              <Command.Item
                value="Open Public Studio Portfolio Page"
                onSelect={() => goTo(`/p/${studioSlug}`)}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-sm text-light-on-surface cursor-pointer transition-colors data-[selected=true]:bg-brand-indigo-tint data-[selected=true]:text-brand-indigo"
              >
                <div className="flex items-center gap-3">
                  <ExternalLink className="w-4 h-4 shrink-0 stroke-[1.75]" />
                  <span className="font-medium">Open Public Portfolio (/p/{studioSlug})</span>
                </div>
              </Command.Item>
              <Command.Item
                value="Preview Client Proofing Gallery Sharma Wedding"
                onSelect={() => goTo('/g/sharma-wedding')}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-sm text-light-on-surface cursor-pointer transition-colors data-[selected=true]:bg-brand-indigo-tint data-[selected=true]:text-brand-indigo"
              >
                <div className="flex items-center gap-3">
                  <ExternalLink className="w-4 h-4 shrink-0 stroke-[1.75]" />
                  <span className="font-medium">Preview Client Gallery (/g/sharma-wedding)</span>
                </div>
              </Command.Item>
            </Command.Group>
          </Command.List>

          <div className="px-4 py-2.5 border-t border-light-outline-variant bg-light-surface-container-low/50 flex items-center justify-between text-[11px] text-light-on-surface-variant">
            <span>Use ↑ ↓ arrows to navigate, Enter to open</span>
            <span>ESC to close</span>
          </div>
        </Command>
      </div>
    </div>
  );
};

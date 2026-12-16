import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CreditCard,
  FolderKanban,
  Globe,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BrandLogo } from '../components/ui/DesignPrimitives';
import { StudioCommandPalette } from '../components/studio/StudioCommandPalette';

const STUDIO_NAV = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard, end: true },
  { label: 'Events', to: '/app/events', icon: FolderKanban },
  { label: 'Leads CRM', to: '/app/leads', icon: Users },
  { label: 'Invoices & GST', to: '/app/invoices', icon: IndianRupee },
  { label: 'Shoot Calendar', to: '/app/calendar', icon: CalendarDays },
  { label: 'Portfolio Site', to: '/app/portfolio', icon: Globe },
  { label: 'Billing & UPI', to: '/app/billing', icon: CreditCard },
  { label: 'Studio Settings', to: '/app/settings', icon: Settings },
];

export const PhotographerLayout: React.FC = () => {
  const { profile, signOutUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out of Studio Panel', 'info');
    navigate('/');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3">
      {STUDIO_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand-indigo-tint text-brand-indigo font-semibold'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`
            }
          >
            <Icon className="w-4 h-4 stroke-[1.75] shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-light-background text-light-on-surface flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-light-outline-variant z-30">
        <div className="h-16 px-5 flex items-center border-b border-light-outline-variant">
          <Link to="/app">
            <BrandLogo subtitle="Photographer Panel" compact={false} />
          </Link>
        </div>

        <div className="px-4 py-4">
          <Link
            to="/app/events/new"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-medium shadow-editorial-sm hover:opacity-95 transition-opacity"
          >
            <Plus className="w-4 h-4 stroke-[2]" />
            New Wedding Event
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-2">{renderNavLinks()}</div>

        <div className="p-4 border-t border-light-outline-variant space-y-2.5">
          {profile?.role === 'admin' && (
            <Link
              to="/admin"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-brand-gold/12 border border-brand-gold/30 text-light-on-surface text-xs font-medium hover:bg-brand-gold/20 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-brand-gold stroke-[1.75]" />
              Switch to Super Admin
            </Link>
          )}
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-light-on-surface truncate">
                {profile?.studioName || 'Atelier Studio'}
              </p>
              <p className="text-[11px] text-light-on-surface-variant truncate">
                {profile?.email || ''}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="p-2 rounded-xl text-light-on-surface-variant hover:text-light-error hover:bg-blush-rose/60 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 stroke-[1.75]" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open studio navigation"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface cursor-pointer"
            >
              <Menu className="w-5 h-5 stroke-[1.75]" />
            </button>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.12em] text-light-on-surface-variant font-medium">
                Studio Workspace
              </p>
              <p className="text-sm font-semibold text-light-on-surface truncate">
                {profile?.studioName || 'Atelier Aarav Photography'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCmdkOpen(true)}
              aria-label="Open quick navigation palette"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl border border-light-outline-variant bg-light-surface-container-low/70 text-xs text-light-on-surface-variant hover:text-light-on-surface hover:bg-white transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
              <span className="hidden md:inline">Quick Jump</span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-lg bg-white border border-light-outline-variant text-[10px] font-mono text-light-on-surface-variant">
                ⌘K
              </kbd>
            </button>
            <Link
              to="/g/sharma-wedding"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-light-outline-variant bg-white text-xs font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
              Preview Client Gallery
            </Link>
            <Link
              to="/app/events/new"
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-indigo-gradient text-white text-xs font-medium shadow-editorial-sm"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2]" />
              New Event
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-20 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-light-outline-variant flex flex-col shadow-editorial-lg">
            <div className="h-16 px-5 flex items-center justify-between border-b border-light-outline-variant">
              <BrandLogo subtitle="Photographer" compact />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close drawer"
                className="p-2 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[1.75]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {renderNavLinks(() => setSidebarOpen(false))}
            </div>
            <div className="p-4 border-t border-light-outline-variant space-y-2">
              {profile?.role === 'admin' && (
                <Link
                  to="/admin"
                  onClick={() => setSidebarOpen(false)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-brand-gold/15 text-light-on-surface text-xs font-medium"
                >
                  <ShieldCheck className="w-4 h-4 text-brand-gold stroke-[1.75]" />
                  Super Admin Panel
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl border border-light-outline-variant text-light-error text-xs font-medium cursor-pointer"
              >
                <LogOut className="w-4 h-4 stroke-[1.75]" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      <StudioCommandPalette open={cmdkOpen} onOpenChange={setCmdkOpen} />
    </div>
  );
};

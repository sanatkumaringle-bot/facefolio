import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  FolderKanban,
  IndianRupee,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { BrandLogo } from '../components/ui/DesignPrimitives';

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: Activity, end: true },
  { label: 'Studios & Users', to: '/admin/users', icon: Users },
  { label: 'All Events', to: '/admin/events', icon: FolderKanban },
  { label: 'Payments & GST', to: '/admin/payments', icon: IndianRupee },
  { label: 'Support Queue', to: '/admin/support', icon: LifeBuoy },
  { label: 'DPDP Compliance', to: '/admin/compliance', icon: ShieldCheck },
  { label: 'Platform Settings', to: '/admin/settings', icon: Settings },
];

export const AdminLayout: React.FC = () => {
  const { profile, signOutUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out of Super Admin Panel', 'info');
    navigate('/');
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3">
      {ADMIN_NAV.map((item) => {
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
                  ? 'bg-brand-gold/15 text-light-on-surface font-semibold border border-brand-gold/30'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
              }`
            }
          >
            <Icon className="w-4 h-4 stroke-[1.75] shrink-0 text-brand-gold" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-light-background text-light-on-surface flex">
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-light-outline-variant z-30">
        <div className="h-16 px-5 flex items-center border-b border-light-outline-variant">
          <Link to="/admin">
            <BrandLogo subtitle="Super Admin" tone="gold" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-5">{renderLinks()}</div>

        <div className="p-4 border-t border-light-outline-variant space-y-2.5">
          <Link
            to="/app"
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold hover:bg-brand-indigo/15 transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 stroke-[1.75]" />
            Switch to Studio View
          </Link>
          <div className="flex items-center justify-between gap-2 px-2 py-1">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-light-on-surface truncate">
                {profile?.name || 'Platform Admin'}
              </p>
              <p className="text-[11px] text-light-on-surface-variant truncate">
                {profile?.email}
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

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/85 backdrop-blur-md border-b border-light-outline-variant px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface cursor-pointer"
            >
              <Menu className="w-5 h-5 stroke-[1.75]" />
            </button>
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-brand-gold font-semibold">
                Super Admin Governance
              </p>
              <p className="text-sm font-semibold text-light-on-surface">
                FaceFolio India Network
              </p>
            </div>
          </div>

          <Link
            to="/app"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-light-outline-variant bg-white text-xs font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
            Studio View
          </Link>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Close admin menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-light-on-surface/25 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-light-outline-variant flex flex-col shadow-editorial-lg">
            <div className="h-16 px-5 flex items-center justify-between border-b border-light-outline-variant">
              <BrandLogo subtitle="Super Admin" tone="gold" compact />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-xl text-light-on-surface-variant cursor-pointer"
              >
                <X className="w-5 h-5 stroke-[1.75]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {renderLinks(() => setDrawerOpen(false))}
            </div>
            <div className="p-4 border-t border-light-outline-variant space-y-2">
              <Link
                to="/app"
                onClick={() => setDrawerOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold"
              >
                Switch to Studio View
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl border border-light-outline-variant text-light-error text-xs font-medium cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

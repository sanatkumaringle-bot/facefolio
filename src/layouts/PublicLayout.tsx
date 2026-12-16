import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandLogo, MobileBottomSheet } from '../components/ui/DesignPrimitives';

export const PublicLayout: React.FC = () => {
  const { user, profile } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { label: 'How It Works', to: '/#workflow' },
    { label: 'Sample Gallery', to: '/g/sharma-wedding' },
    { label: 'Guest Selfie Finder', to: '/e/sharma-wedding' },
    { label: 'Pricing', to: '/pricing' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-surface">
      <header className="sticky top-0 z-40 h-16 bg-white/85 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-light-on-surface-variant">
            {navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`transition-colors hover:text-light-on-surface ${
                    active ? 'text-brand-indigo font-semibold' : ''
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                {profile?.role === 'admin' && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 text-light-on-surface text-xs font-medium hover:bg-brand-gold/15 transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
                    Admin
                  </Link>
                )}
                <Link
                  to="/app"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-gradient text-white text-sm font-medium shadow-editorial-sm hover:opacity-95 transition-opacity"
                >
                  <LayoutDashboard className="w-4 h-4 stroke-[1.75]" />
                  Open Studio
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-2xl text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-medium shadow-editorial-sm hover:opacity-95 transition-opacity"
                >
                  Start Free Studio
                  <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5 stroke-[1.75]" />
            ) : (
              <Menu className="w-5 h-5 stroke-[1.75]" />
            )}
          </button>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-light-outline-variant bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-light-outline-variant">
            <div className="md:col-span-2 space-y-3">
              <BrandLogo subtitle="Editorial Photo Delivery" />
              <p className="text-sm text-light-on-surface-variant max-w-md leading-relaxed">
                Built for Indian wedding and portrait studios. Sync Google Drive galleries, deliver instant AI selfie matches over WhatsApp, collect UPI print & album payments, and stay GST-ready.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-light-on-surface mb-3">
                Explore Experience
              </h3>
              <ul className="space-y-2 text-sm text-light-on-surface-variant">
                <li>
                  <Link to="/e/sharma-wedding" className="hover:text-brand-indigo transition-colors">
                    Guest Selfie Finder Demo
                  </Link>
                </li>
                <li>
                  <Link to="/g/sharma-wedding" className="hover:text-brand-indigo transition-colors">
                    Client Private Gallery
                  </Link>
                </li>
                <li>
                  <Link to="/pricing" className="hover:text-brand-indigo transition-colors">
                    INR Studio Plans & GST
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-light-on-surface mb-3">
                Studio Access
              </h3>
              <ul className="space-y-2 text-sm text-light-on-surface-variant">
                <li>
                  <Link to="/login" className="hover:text-brand-indigo transition-colors">
                    Google Studio Sign-In
                  </Link>
                </li>
                <li>
                  <Link to="/app" className="hover:text-brand-indigo transition-colors">
                    Photographer Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-brand-indigo transition-colors">
                    Super Admin Console
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-light-on-surface-variant">
            <p>© {new Date().getFullYear()} FaceFolio India Pvt. Ltd. • Made in Pune & Bengaluru</p>
            <p className="inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
              DPDP Act Biometric Auto-Purge & 18% GST Compliant
            </p>
          </div>
        </div>
      </footer>

      <MobileBottomSheet
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title="Navigate FaceFolio"
      >
        <div className="space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between px-4 py-3 rounded-2xl bg-light-surface-container-low text-light-on-surface text-sm font-medium hover:bg-brand-indigo-tint transition-colors"
            >
              <span>{item.label}</span>
              <ArrowRight className="w-4 h-4 text-light-on-surface-variant stroke-[1.75]" />
            </Link>
          ))}
          <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5">
            {user ? (
              <>
                <Link
                  to="/app"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-medium text-center shadow-editorial-sm"
                >
                  Open Photographer Panel
                </Link>
                {profile?.role === 'admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-3 rounded-2xl bg-brand-gold/15 text-light-on-surface text-sm font-medium text-center"
                  >
                    Open Super Admin Panel
                  </Link>
                )}
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-medium text-center shadow-editorial-sm"
              >
                Studio Sign In
              </Link>
            )}
          </div>
        </div>
      </MobileBottomSheet>
    </div>
  );
};

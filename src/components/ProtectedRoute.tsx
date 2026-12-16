import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, profile, authReady } = useAuth();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-light-background flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-[24px] border border-light-outline-variant p-8 shadow-editorial-sm space-y-4">
          <div className="h-5 w-36 rounded-lg skeleton-shimmer" />
          <div className="h-8 w-64 rounded-xl skeleton-shimmer" />
          <div className="h-24 w-full rounded-2xl skeleton-shimmer" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && profile && !allowedRoles.includes(profile.role)) {
    return (
      <div className="min-h-screen bg-light-background text-light-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[24px] border border-light-outline-variant p-8 shadow-editorial-md text-center">
          <div className="w-12 h-12 rounded-2xl bg-blush-rose text-light-error flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-6 h-6 stroke-[1.75]" />
          </div>
          <p className="text-xs uppercase tracking-[0.14em] font-medium text-brand-gold mb-2">
            Super Admin Access Required
          </p>
          <h1 className="font-display text-2xl font-semibold text-light-on-surface mb-2">
            Restricted Governance Area
          </h1>
          <p className="text-sm text-light-on-surface-variant leading-relaxed mb-6">
            You are signed in as <span className="font-medium text-light-on-surface">{profile.email}</span> with the{' '}
            <span className="font-medium text-light-on-surface">{profile.role}</span> role. Only FaceFolio Super Admins can access this panel.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-medium shadow-editorial-sm hover:opacity-95 transition-opacity"
            >
              <LayoutDashboard className="w-4 h-4 stroke-[1.75]" />
              Open Studio Panel
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface text-sm font-medium hover:bg-light-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

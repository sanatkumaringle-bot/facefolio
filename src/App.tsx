import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { ClientGalleryProvider } from './contexts/ClientGalleryContext';
import { GuestFlowProvider } from './contexts/GuestFlowContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicLayout } from './layouts/PublicLayout';
import { GuestClientShell } from './layouts/GuestClientShell';
import { PhotographerLayout } from './layouts/PhotographerLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { LandingPage } from './pages/public/LandingPage';
import { PricingPage } from './pages/public/PricingPage';
import { LoginPage } from './pages/public/LoginPage';
import { PublicPortfolioPage } from './pages/public/PublicPortfolioPage';
import {
  GuestConsentPage,
  GuestEventLandingPage,
  GuestResultsPage,
  GuestSelfiePage,
  GuestVerifyPage,
} from './pages/guest/GuestFlowPages';
import { ClientGalleryPage } from './pages/client/ClientGalleryPage';
import {
  StudioBillingPage,
  StudioCalendarPage,
  StudioDashboardPage,
  StudioEventsPage,
  StudioInvoicesPage,
  StudioLeadsPage,
  StudioPortfolioPage,
  StudioSettingsPage,
} from './pages/studio/PhotographerPages';
import { CreateEventWizardPage } from './pages/studio/CreateEventWizardPage';
import { EventDetailPage } from './pages/studio/EventDetailPage';
import {
  AdminCompliancePage,
  AdminEventsPage,
  AdminOverviewPage,
  AdminPaymentsPage,
  AdminSettingsPage,
  AdminSupportPage,
  AdminUsersPage,
} from './pages/admin/AdminPages';

const NotFoundPage: React.FC = () => (
  <div className="min-h-[65vh] flex items-center justify-center px-4 py-16">
    <div className="max-w-md w-full bg-white rounded-[24px] border border-light-outline-variant p-8 shadow-editorial-sm text-center space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold">
        404 • Gallery Not Found
      </p>
      <h1 className="font-display text-3xl font-semibold text-light-on-surface">
        This page stepped out of frame
      </h1>
      <p className="text-sm text-light-on-surface-variant">
        Check the event link or return to FaceFolio home.
      </p>
      <Link
        to="/"
        className="inline-flex items-center justify-center px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm"
      >
        Return to FaceFolio
      </Link>
    </div>
  </div>
);

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>

                {/* Public Studio Portfolio Showcase (No Login Needed) */}
                <Route path="/p" element={<Navigate to="/p/atelier-aarav" replace />} />
                <Route path="/p/:studioSlug" element={<PublicPortfolioPage />} />

                {/* Guest Flow (No Login Needed, Mobile-First) */}
                <Route
                  path="/e/:eventSlug"
                  element={
                    <GuestFlowProvider>
                      <GuestClientShell mode="guest" />
                    </GuestFlowProvider>
                  }
                >
                  <Route index element={<GuestEventLandingPage />} />
                  <Route path="consent" element={<GuestConsentPage />} />
                  <Route path="verify" element={<GuestVerifyPage />} />
                  <Route path="selfie" element={<GuestSelfiePage />} />
                  <Route path="results" element={<GuestResultsPage />} />
                </Route>

                {/* Client Private Gallery (No Login Needed, Mobile-First) */}
                <Route
                  path="/g/:eventSlug"
                  element={
                    <ClientGalleryProvider>
                      <GuestClientShell mode="client" />
                    </ClientGalleryProvider>
                  }
                >
                  <Route index element={<ClientGalleryPage />} />
                </Route>

                {/* Photographer Panel (Login Required) */}
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute allowedRoles={['photographer', 'admin']}>
                      <PhotographerLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<StudioDashboardPage />} />
                  <Route path="events" element={<StudioEventsPage />} />
                  <Route path="events/new" element={<CreateEventWizardPage />} />
                  <Route path="events/:id" element={<EventDetailPage />} />
                  <Route path="leads" element={<StudioLeadsPage />} />
                  <Route path="invoices" element={<StudioInvoicesPage />} />
                  <Route path="calendar" element={<StudioCalendarPage />} />
                  <Route path="portfolio" element={<StudioPortfolioPage />} />
                  <Route path="settings" element={<StudioSettingsPage />} />
                  <Route path="billing" element={<StudioBillingPage />} />
                </Route>

                {/* Super Admin Panel (Admin Role Only) */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminOverviewPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="events" element={<AdminEventsPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="support" element={<AdminSupportPage />} />
                  <Route path="compliance" element={<AdminCompliancePage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

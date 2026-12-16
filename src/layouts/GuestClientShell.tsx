import React from 'react';
import { Link, Outlet, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Lock, LockOpen, ShieldCheck } from 'lucide-react';
import { MOCK_EVENTS } from '../data/mockData';
import { useOptionalGuestFlow } from '../contexts/GuestFlowContext';
import { useOptionalClientGallery } from '../contexts/ClientGalleryContext';

interface GuestClientShellProps {
  mode: 'guest' | 'client';
}

export const GuestClientShell: React.FC<GuestClientShellProps> = ({ mode }) => {
  const { eventSlug } = useParams();
  const guestFlow = useOptionalGuestFlow();
  const clientGallery = useOptionalClientGallery();
  const fallbackEvent =
    MOCK_EVENTS.find((e) => e.slug === eventSlug) || MOCK_EVENTS[0];

  const displayCoupleNames =
    mode === 'guest'
      ? guestFlow?.publicEvent?.coupleNames ||
        guestFlow?.publicEvent?.title ||
        (guestFlow?.loadingEvent ? 'Loading gallery...' : fallbackEvent.coupleNames)
      : clientGallery?.clientEvent?.coupleNames ||
        clientGallery?.clientEvent?.title ||
        (clientGallery?.loading ? 'Loading gallery...' : fallbackEvent.coupleNames);

  const displayStudioName =
    mode === 'guest'
      ? guestFlow?.publicEvent?.studioName || 'Atelier Aarav Photography'
      : clientGallery?.clientEvent?.studioName || 'Atelier Aarav Photography';

  const displayCity =
    mode === 'guest'
      ? guestFlow?.publicEvent?.city || fallbackEvent.city
      : clientGallery?.clientEvent?.city || fallbackEvent.city;

  const isPaymentLocked =
    mode === 'guest'
      ? Boolean(guestFlow?.publicEvent?.paymentLocked)
      : Boolean(clientGallery?.clientEvent?.paymentLocked);

  return (
    <div className="min-h-screen flex flex-col bg-light-background text-light-on-surface">
      <header className="sticky top-0 z-40 h-16 bg-white/85 backdrop-blur-md border-b border-light-outline-variant">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link
            to={mode === 'guest' && eventSlug ? `/e/${eventSlug}` : '/'}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-light-on-surface-variant hover:text-light-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
            <span className="hidden sm:inline">
              {mode === 'guest' ? 'Event' : 'FaceFolio'}
            </span>
          </Link>

          <div className="text-center min-w-0">
            <p className="font-display text-base sm:text-lg font-semibold text-light-on-surface truncate">
              {displayCoupleNames}
            </p>
            <p className="text-[11px] text-light-on-surface-variant truncate">
              {displayStudioName} • {displayCity}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode === 'guest' ? (
              isPaymentLocked ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-brand-gold text-xs font-medium">
                  <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span className="hidden sm:inline">Preview Mode</span>
                  <span className="sm:hidden">Preview</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-indigo-tint text-brand-indigo text-xs font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 stroke-[1.75]" />
                  <span className="hidden sm:inline">Ephemeral Match</span>
                  <span className="sm:hidden">Private</span>
                </span>
              )
            ) : isPaymentLocked ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-brand-gold text-xs font-medium">
                <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                <span className="hidden sm:inline">Payment Locked</span>
                <span className="sm:hidden">Locked</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success/10 border border-success/25 text-success text-xs font-medium">
                <LockOpen className="w-3.5 h-3.5 stroke-[1.75]" />
                <span className="hidden sm:inline">4K Archive</span>
                <span className="sm:hidden">4K Vault</span>
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full">
        <Outlet />
      </main>

      <footer className="border-t border-light-outline-variant bg-white/80 py-5 px-4 text-center">
        <p className="inline-flex items-center justify-center gap-1.5 text-xs text-light-on-surface-variant">
          <Camera className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
          Curated by {displayStudioName} • Delivered via FaceFolio
        </p>
      </footer>
    </div>
  );
};

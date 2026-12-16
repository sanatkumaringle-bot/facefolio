import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useParams } from 'react-router-dom';
import {
  PublicEventInfo,
  fetchPublicEventBySlug,
} from '../services/guestFlow';
import { PhotoRecord } from '../types';

interface GuestFlowContextValue {
  eventSlug: string;
  publicEvent: PublicEventInfo | null;
  loadingEvent: boolean;
  eventError: string | null;
  reloadEvent: () => void;

  consentAccepted: boolean;
  setConsentAccepted: (accepted: boolean) => void;

  verifiedWhatsapp: string | null;
  setVerifiedWhatsapp: (phone: string | null) => void;

  matchedPhotos: PhotoRecord[];
  setMatchedPhotos: (photos: PhotoRecord[]) => void;
  hasMatchedRun: boolean;
  setHasMatchedRun: (done: boolean) => void;

  favoriteIds: Set<string>;
  toggleFavorite: (photoId: string) => void;

  selectedIds: Set<string>;
  toggleSelected: (photoId: string) => void;
  selectAll: (photoIds: string[]) => void;
  clearSelected: () => void;

  reportedIds: Set<string>;
  reportWrongPhoto: (photoId: string) => void;

  resetSelfieSession: () => void;
}

const GuestFlowContext = createContext<GuestFlowContextValue | undefined>(
  undefined
);

export const GuestFlowProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { eventSlug = '' } = useParams();

  const [publicEvent, setPublicEvent] = useState<PublicEventInfo | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [eventError, setEventError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Transient in-memory session state only (selfie images are never saved)
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [verifiedWhatsapp, setVerifiedWhatsapp] = useState<string | null>(null);
  const [matchedPhotos, setMatchedPhotos] = useState<PhotoRecord[]>([]);
  const [hasMatchedRun, setHasMatchedRun] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());

  const reloadEvent = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!eventSlug) {
        setPublicEvent(null);
        setLoadingEvent(false);
        setEventError('Missing event link.');
        return;
      }

      setLoadingEvent(true);
      setEventError(null);

      try {
        const fetched = await fetchPublicEventBySlug(eventSlug);
        if (!active) return;

        if (!fetched) {
          setPublicEvent(null);
          setEventError('This wedding gallery could not be found or is not live yet.');
        } else {
          setPublicEvent(fetched);
        }
      } catch (err) {
        if (!active) return;
        setEventError(
          err instanceof Error
            ? err.message
            : 'Unable to load this event gallery right now.'
        );
      } finally {
        if (active) setLoadingEvent(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [eventSlug, reloadNonce]);

  // Reset transient guest state when switching to a different event slug
  useEffect(() => {
    setConsentAccepted(false);
    setVerifiedWhatsapp(null);
    setMatchedPhotos([]);
    setHasMatchedRun(false);
    setFavoriteIds(new Set());
    setSelectedIds(new Set());
    setReportedIds(new Set());
  }, [eventSlug]);

  const toggleFavorite = useCallback((photoId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  }, []);

  const toggleSelected = useCallback((photoId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  }, []);

  const selectAll = useCallback((photoIds: string[]) => {
    setSelectedIds(new Set(photoIds));
  }, []);

  const clearSelected = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const reportWrongPhoto = useCallback((photoId: string) => {
    setReportedIds((prev) => {
      const next = new Set(prev);
      next.add(photoId);
      return next;
    });
    setSelectedIds((prev) => {
      if (!prev.has(photoId)) return prev;
      const next = new Set(prev);
      next.delete(photoId);
      return next;
    });
  }, []);

  const resetSelfieSession = useCallback(() => {
    setMatchedPhotos([]);
    setHasMatchedRun(false);
    setSelectedIds(new Set());
    setReportedIds(new Set());
  }, []);

  const value = useMemo<GuestFlowContextValue>(
    () => ({
      eventSlug,
      publicEvent,
      loadingEvent,
      eventError,
      reloadEvent,
      consentAccepted,
      setConsentAccepted,
      verifiedWhatsapp,
      setVerifiedWhatsapp,
      matchedPhotos,
      setMatchedPhotos,
      hasMatchedRun,
      setHasMatchedRun,
      favoriteIds,
      toggleFavorite,
      selectedIds,
      toggleSelected,
      selectAll,
      clearSelected,
      reportedIds,
      reportWrongPhoto,
      resetSelfieSession,
    }),
    [
      eventSlug,
      publicEvent,
      loadingEvent,
      eventError,
      reloadEvent,
      consentAccepted,
      verifiedWhatsapp,
      matchedPhotos,
      hasMatchedRun,
      favoriteIds,
      toggleFavorite,
      selectedIds,
      toggleSelected,
      selectAll,
      clearSelected,
      reportedIds,
      reportWrongPhoto,
      resetSelfieSession,
    ]
  );

  return (
    <GuestFlowContext.Provider value={value}>
      {children}
    </GuestFlowContext.Provider>
  );
};

export function useGuestFlow(): GuestFlowContextValue {
  const ctx = useContext(GuestFlowContext);
  if (!ctx) {
    throw new Error('useGuestFlow must be used inside a GuestFlowProvider');
  }
  return ctx;
}

export function useOptionalGuestFlow(): GuestFlowContextValue | undefined {
  return useContext(GuestFlowContext);
}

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
  ClientEventData,
  fetchClientEventBySlug,
  fetchClientPhotosAndSelections,
  lockClientFinalSelection,
  settleClientBalance,
  signClientContractAndAdvance,
  unlockClientRawFiles,
  upsertClientSelection,
} from '../services/clientGallery';
import { PhotoRecord, SelectionRecord } from '../types';

interface ClientGalleryContextValue {
  eventSlug: string;
  clientEvent: ClientEventData | null;
  loading: boolean;
  error: string | null;
  photos: PhotoRecord[];
  selections: Record<string, SelectionRecord>;
  selectedPhotoIds: Set<string>;
  albumCountPulseKey: number;
  reloadGallery: () => void;
  togglePhotoSelection: (photoId: string) => Promise<{
    ok: boolean;
    reason?: 'locked' | 'limit';
    selected: boolean;
  }>;
  savePinnedComment: (photoId: string, comment: string) => Promise<void>;
  lockFinalSelection: () => Promise<void>;
  completeBalancePayment: () => Promise<void>;
  unlockRawFilesAddon: () => Promise<void>;
  signContractAndPayAdvance: (advanceAmount: number) => Promise<void>;
}

const ClientGalleryContext = createContext<
  ClientGalleryContextValue | undefined
>(undefined);

export const ClientGalleryProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { eventSlug = '' } = useParams();
  const [clientEvent, setClientEvent] = useState<ClientEventData | null>(null);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [selections, setSelections] = useState<Record<string, SelectionRecord>>(
    {}
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [albumCountPulseKey, setAlbumCountPulseKey] = useState(0);

  const reloadGallery = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!eventSlug) {
        setClientEvent(null);
        setPhotos([]);
        setSelections({});
        setLoading(false);
        setError('Missing client gallery link.');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const fetchedEvent = await fetchClientEventBySlug(eventSlug);
        if (!active) return;

        if (!fetchedEvent) {
          setClientEvent(null);
          setPhotos([]);
          setSelections({});
          setError(
            'This private client gallery could not be found or is still in Draft mode.'
          );
          return;
        }

        const { photos: loadedPhotos, selections: loadedSelections } =
          await fetchClientPhotosAndSelections(fetchedEvent);
        if (!active) return;

        setClientEvent(fetchedEvent);
        setPhotos(loadedPhotos);
        setSelections(loadedSelections);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to open your private gallery right now.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [eventSlug, reloadNonce]);

  const selectedPhotoIds = useMemo(() => {
    const ids = new Set<string>();
    Object.values(selections).forEach((rec) => {
      if (rec.favorite) ids.add(rec.photoId);
    });
    return ids;
  }, [selections]);

  const togglePhotoSelection = useCallback(
    async (photoId: string) => {
      if (!clientEvent) {
        return { ok: false, selected: false };
      }
      if (clientEvent.selectionLocked) {
        return { ok: false, reason: 'locked' as const, selected: selectedPhotoIds.has(photoId) };
      }

      const existing = selections[photoId];
      const nextFavorite = !existing?.favorite;

      if (nextFavorite && selectedPhotoIds.size >= clientEvent.albumLimit) {
        return { ok: false, reason: 'limit' as const, selected: false };
      }

      const optimistic: SelectionRecord = {
        id: existing?.id || `${clientEvent.eventId}_${photoId}`,
        eventId: clientEvent.eventId,
        photoId,
        favorite: nextFavorite,
        comment: existing?.comment || '',
      };

      setSelections((prev) => ({ ...prev, [photoId]: optimistic }));
      setAlbumCountPulseKey((k) => k + 1);

      try {
        const saved = await upsertClientSelection({
          event: clientEvent,
          photoId,
          favorite: nextFavorite,
          comment: existing?.comment || '',
        });
        setSelections((prev) => ({ ...prev, [photoId]: saved }));
        return { ok: true, selected: nextFavorite };
      } catch (err) {
        setSelections((prev) => {
          const rollback = { ...prev };
          if (existing) rollback[photoId] = existing;
          else delete rollback[photoId];
          return rollback;
        });
        throw err;
      }
    },
    [clientEvent, selections, selectedPhotoIds]
  );

  const savePinnedComment = useCallback(
    async (photoId: string, comment: string) => {
      if (!clientEvent || clientEvent.selectionLocked) return;
      const existing = selections[photoId];
      const favorite = existing?.favorite ?? false;

      const optimistic: SelectionRecord = {
        id: existing?.id || `${clientEvent.eventId}_${photoId}`,
        eventId: clientEvent.eventId,
        photoId,
        favorite,
        comment: comment.trim().slice(0, 500),
      };

      setSelections((prev) => ({ ...prev, [photoId]: optimistic }));
      const saved = await upsertClientSelection({
        event: clientEvent,
        photoId,
        favorite,
        comment,
      });
      setSelections((prev) => ({ ...prev, [photoId]: saved }));
    },
    [clientEvent, selections]
  );

  const lockFinalSelection = useCallback(async () => {
    if (!clientEvent) return;
    await lockClientFinalSelection(clientEvent);
    setClientEvent((prev) => (prev ? { ...prev, selectionLocked: true } : prev));
  }, [clientEvent]);

  const completeBalancePayment = useCallback(async () => {
    if (!clientEvent) return;
    const { paidAmount } = await settleClientBalance(clientEvent);
    setClientEvent((prev) =>
      prev
        ? {
            ...prev,
            paidAmount,
            paymentLocked: false,
            watermark: false,
          }
        : prev
    );
  }, [clientEvent]);

  const unlockRawFilesAddon = useCallback(async () => {
    if (!clientEvent) return;
    await unlockClientRawFiles(clientEvent);
    setClientEvent((prev) => (prev ? { ...prev, rawUnlocked: true } : prev));
  }, [clientEvent]);

  const signContractAndPayAdvance = useCallback(
    async (advanceAmount: number) => {
      if (!clientEvent) return;
      const { contractSignedAt, paidAmount } =
        await signClientContractAndAdvance(clientEvent, advanceAmount);
      setClientEvent((prev) =>
        prev
          ? {
              ...prev,
              contractSigned: true,
              contractSignedAt,
              paidAmount,
            }
          : prev
      );
    },
    [clientEvent]
  );

  const value = useMemo<ClientGalleryContextValue>(
    () => ({
      eventSlug,
      clientEvent,
      loading,
      error,
      photos,
      selections,
      selectedPhotoIds,
      albumCountPulseKey,
      reloadGallery,
      togglePhotoSelection,
      savePinnedComment,
      lockFinalSelection,
      completeBalancePayment,
      unlockRawFilesAddon,
      signContractAndPayAdvance,
    }),
    [
      eventSlug,
      clientEvent,
      loading,
      error,
      photos,
      selections,
      selectedPhotoIds,
      albumCountPulseKey,
      reloadGallery,
      togglePhotoSelection,
      savePinnedComment,
      lockFinalSelection,
      completeBalancePayment,
      unlockRawFilesAddon,
      signContractAndPayAdvance,
    ]
  );

  return (
    <ClientGalleryContext.Provider value={value}>
      {children}
    </ClientGalleryContext.Provider>
  );
};

export function useClientGallery(): ClientGalleryContextValue {
  const ctx = useContext(ClientGalleryContext);
  if (!ctx) {
    throw new Error(
      'useClientGallery must be used inside a ClientGalleryProvider'
    );
  }
  return ctx;
}

export function useOptionalClientGallery():
  | ClientGalleryContextValue
  | undefined {
  return useContext(ClientGalleryContext);
}

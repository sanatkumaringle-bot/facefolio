import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderSync,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  LockOpen,
  Pause,
  Play,
  RefreshCw,
  ScanFace,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { MOCK_EVENTS, MOCK_PHOTOS } from '../../data/mockData';
import {
  fetchEventById,
  fetchEventPhotos,
  fetchEventPublishStats,
  syncNewPhotosForEvent,
  updateEventPublishSettings,
  updateEventPublishStatus,
} from '../../services/eventsFirestore';
import {
  buildFaceClusters,
  detectFacesInPhoto,
  ensureFaceApiModelsLoaded,
  fetchClusterLabels,
  fetchEventFaces,
  mergeClusterOverrides,
  saveBatchDetectedFaces,
  upsertClusterLabel,
} from '../../services/faceScanning';
import { DriveApiError } from '../../services/googleDrive';
import {
  ClusterLabelRecord,
  FaceRecord,
  PhotoRecord,
  WeddingEvent,
} from '../../types';
import {
  AnimatedCounter,
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { FaceClustersTab } from '../../components/studio/FaceClustersTab';
import { EventPublishTab } from '../../components/studio/EventPublishTab';

type DetailTab = 'photos' | 'clusters' | 'publish';

const SCAN_BATCH_SIZE = 6;

export const EventDetailPage: React.FC = () => {
  const { id } = useParams();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const ownerId = profile?.id || user?.uid || '';

  const [event, setEvent] = useState<WeddingEvent | null>(null);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [faces, setFaces] = useState<FaceRecord[]>([]);
  const [clusterLabels, setClusterLabels] = useState<ClusterLabelRecord[]>([]);
  const [isMockEvent, setIsMockEvent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DetailTab>('photos');

  // Drive sync state
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Publish live stats
  const [publishStats, setPublishStats] = useState({
    guestsScanned: 0,
    photosMatched: 0,
    downloads: 0,
  });
  const [loadingPublishStats, setLoadingPublishStats] = useState(false);

  // Face scan state
  const [scanning, setScanning] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [scanPaused, setScanPaused] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [zeroFacePhotoIds, setZeroFacePhotoIds] = useState<Set<string>>(new Set());
  const pauseRequestedRef = useRef(false);

  const loadEventData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);

    try {
      const firestoreEvent = await fetchEventById(id);
      if (firestoreEvent) {
        setEvent(firestoreEvent);
        setIsMockEvent(false);
        if (ownerId) {
          setLoadingPublishStats(true);
          const [loadedPhotos, loadedFaces, loadedLabels, stats] =
            await Promise.all([
              fetchEventPhotos(ownerId, firestoreEvent.id, 10000),
              fetchEventFaces(ownerId, firestoreEvent.id),
              fetchClusterLabels(ownerId, firestoreEvent.id),
              fetchEventPublishStats(ownerId, firestoreEvent.id),
            ]);
          setPhotos(loadedPhotos);
          setFaces(loadedFaces);
          setClusterLabels(loadedLabels);
          setPublishStats(stats);
          setLoadingPublishStats(false);
        }
        return;
      }

      const fallbackMock = MOCK_EVENTS.find((e) => e.id === id);
      if (fallbackMock) {
        setEvent(fallbackMock);
        setIsMockEvent(true);
        setPhotos(MOCK_PHOTOS);
        setFaces([]);
        setClusterLabels([]);
        setPublishStats({
          guestsScanned: fallbackMock.guestsScanned,
          photosMatched: fallbackMock.guestsScanned * 7,
          downloads: fallbackMock.downloadsCount,
        });
        return;
      }

      setEvent(null);
      setLoadError('Event not found in your studio workspace.');
    } catch (error) {
      const mockMatch = MOCK_EVENTS.find((e) => e.id === id);
      if (mockMatch) {
        setEvent(mockMatch);
        setIsMockEvent(true);
        setPhotos(MOCK_PHOTOS);
        setPublishStats({
          guestsScanned: mockMatch.guestsScanned,
          photosMatched: mockMatch.guestsScanned * 7,
          downloads: mockMatch.downloadsCount,
        });
      } else {
        setLoadError(
          error instanceof Error ? error.message : 'Unable to load event details.'
        );
      }
    } finally {
      setLoadingPublishStats(false);
      setLoading(false);
    }
  }, [id, ownerId]);

  useEffect(() => {
    void loadEventData();
    return () => {
      pauseRequestedRef.current = true;
    };
  }, [loadEventData]);

  const photosById = useMemo(
    () => new Map(photos.map((p) => [p.id, p])),
    [photos]
  );

  // Skip photos that already have faces saved in Firestore (or were already scanned cleanly with 0 faces)
  const completedPhotoIds = useMemo(() => {
    const set = new Set<string>(zeroFacePhotoIds);
    for (const face of faces) {
      set.add(face.photoId);
    }
    return set;
  }, [faces, zeroFacePhotoIds]);

  const scannedPhotoCount = useMemo(() => {
    let count = 0;
    for (const p of photos) {
      if (completedPhotoIds.has(p.id)) count += 1;
    }
    return count;
  }, [photos, completedPhotoIds]);

  const totalPhotosCount = photos.length || event?.photoCount || 0;
  const scanPercent =
    totalPhotosCount > 0
      ? Math.min(100, Math.round((scannedPhotoCount / totalPhotosCount) * 100))
      : 0;

  const clusters = useMemo(
    () => buildFaceClusters(faces, photosById, clusterLabels, 0.5),
    [faces, photosById, clusterLabels]
  );

  const handleStartOrResumeScan = async () => {
    if (!event || !ownerId) return;
    if (isMockEvent) {
      showToast('Create a live Drive event to scan real Google Drive photos.', 'info');
      return;
    }

    const pendingPhotos = photos.filter((p) => !completedPhotoIds.has(p.id));
    if (pendingPhotos.length === 0) {
      showToast('All indexed photos in this event have already been scanned.', 'success');
      return;
    }

    pauseRequestedRef.current = false;
    setScanPaused(false);
    setScanError(null);
    setScanning(true);
    setLoadingModels(true);

    try {
      await ensureFaceApiModelsLoaded();
      setLoadingModels(false);

      for (let i = 0; i < pendingPhotos.length; i += SCAN_BATCH_SIZE) {
        if (pauseRequestedRef.current) {
          setScanPaused(true);
          showToast('Face scan paused. Progress is saved in Firestore.', 'info');
          break;
        }

        const batch = pendingPhotos.slice(i, i + SCAN_BATCH_SIZE);
        const batchResults = await Promise.all(
          batch.map(async (photo) => {
            try {
              const detections = await detectFacesInPhoto(photo);
              return { photo, detections, failed: false };
            } catch {
              return { photo, detections: [], failed: true };
            }
          })
        );

        const validResults = batchResults.filter((r) => !r.failed);
        if (validResults.length > 0) {
          const savedFaces = await saveBatchDetectedFaces(
            ownerId,
            event.id,
            validResults.map(({ photo, detections }) => ({ photo, detections }))
          );

          setFaces((prev) => {
            const existingIds = new Set(prev.map((f) => f.id));
            const uniqueNew = savedFaces.filter((f) => !existingIds.has(f.id));
            return [...prev, ...uniqueNew];
          });

          const countByPhotoId = new Map(
            validResults.map((r) => [r.photo.id, r.detections.length])
          );
          setPhotos((prev) =>
            prev.map((p) =>
              countByPhotoId.has(p.id)
                ? { ...p, faceCount: countByPhotoId.get(p.id) || 0 }
                : p
            )
          );

          const zeroIds = validResults
            .filter((r) => r.detections.length === 0)
            .map((r) => r.photo.id);
          if (zeroIds.length > 0) {
            setZeroFacePhotoIds((prev) => {
              const next = new Set(prev);
              zeroIds.forEach((zId) => next.add(zId));
              return next;
            });
          }
        }
      }

      if (!pauseRequestedRef.current) {
        showToast('Face scanning completed for all available photos', 'success');
      }
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Unable to complete face scanning.';
      setScanError(msg);
      showToast('Face scanning encountered an error', 'error');
    } finally {
      setLoadingModels(false);
      setScanning(false);
    }
  };

  const handlePauseScan = () => {
    pauseRequestedRef.current = true;
    setScanPaused(true);
  };

  const handleSyncNewPhotos = async () => {
    if (!event || !ownerId) return;
    if (isMockEvent) {
      showToast('Create a live Drive event to sync real Google Drive photos.', 'info');
      return;
    }
    if (!event.driveFolderId) {
      setSyncError('This event does not have a Google Drive folder ID attached.');
      return;
    }

    setSyncing(true);
    setSyncError(null);
    setSyncStatus('Checking Google Drive folder...');

    try {
      const result = await syncNewPhotosForEvent(event, ownerId, (msg) => {
        setSyncStatus(msg);
      });

      const refreshedPhotos = await fetchEventPhotos(ownerId, event.id, 10000);
      setPhotos(refreshedPhotos);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              photoCount: result.totalInDrive,
              lastSyncedAt: result.lastSyncedAt,
            }
          : prev
      );

      if (result.addedCount > 0) {
        showToast(
          `Synced ${result.addedCount.toLocaleString('en-IN')} new photos from Google Drive`,
          'success'
        );
      } else {
        showToast('Folder is up to date — no new photos found.', 'info');
      }
    } catch (error) {
      const friendly =
        error instanceof DriveApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Unable to sync Google Drive folder.';
      setSyncError(friendly);
      showToast('Drive sync encountered an issue', 'error');
    } finally {
      setSyncing(false);
      setSyncStatus(null);
    }
  };

  const handleRenameCluster = async (anchorFaceId: string, newLabel: string) => {
    if (!event || !ownerId) return;
    const saved = await upsertClusterLabel(ownerId, event.id, anchorFaceId, newLabel);
    setClusterLabels((prev) => {
      const filtered = prev.filter((item) => item.anchorFaceId !== anchorFaceId);
      return [...filtered, saved];
    });
    showToast(`Renamed person to "${newLabel || 'Default'}"`, 'success');
  };

  const handleMergeClusters = async (
    sourceAnchors: string[],
    targetAnchor: string
  ) => {
    if (!event || !ownerId) return;
    const updated = await mergeClusterOverrides(
      ownerId,
      event.id,
      sourceAnchors,
      targetAnchor,
      clusterLabels
    );
    setClusterLabels((prev) => {
      const updatedMap = new Map(updated.map((u) => [u.anchorFaceId, u]));
      const kept = prev.filter((item) => !updatedMap.has(item.anchorFaceId));
      return [...kept, ...updated];
    });
    showToast(`Merged ${sourceAnchors.length} clusters`, 'success');
  };

  const copyLink = async (path: string, label: string) => {
    const fullUrl = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      showToast(`${label} link copied`, 'success');
    } catch {
      showToast(fullUrl, 'info');
    }
  };

  const handleTogglePublishStatus = async (nextStatus: 'draft' | 'live') => {
    if (!event) return;
    const studioDisplay = profile?.studioName || 'FaceFolio Studio';
    if (!isMockEvent) {
      await updateEventPublishStatus(event, nextStatus, studioDisplay);
    }
    setEvent((prev) => (prev ? { ...prev, status: nextStatus } : prev));
    showToast(
      nextStatus === 'live'
        ? 'Event is now Live on the guest website'
        : 'Event switched to Draft (guest page hidden)',
      nextStatus === 'live' ? 'success' : 'info'
    );
  };

  const handleSavePublishSettings = async (settings: {
    watermark: boolean;
    paymentLocked: boolean;
    faceDeleteDate: string;
    guestConsentText: string;
  }) => {
    if (!event) return;
    const studioDisplay = profile?.studioName || 'FaceFolio Studio';
    if (!isMockEvent) {
      await updateEventPublishSettings(event, settings, studioDisplay);
    }
    setEvent((prev) =>
      prev
        ? {
            ...prev,
            watermark: settings.watermark,
            paymentLocked: settings.paymentLocked,
            faceDeleteDate: settings.faceDeleteDate,
            guestConsentText: settings.guestConsentText,
          }
        : prev
    );
    showToast('Publish & privacy settings saved', 'success');
  };

  if (loading) {
    return (
      <PageTransition className="space-y-6">
        <div className="bg-white rounded-[24px] border border-light-outline-variant p-6 space-y-4">
          <div className="h-5 w-32 rounded-lg skeleton-shimmer" />
          <div className="h-9 w-80 rounded-xl skeleton-shimmer" />
          <div className="h-4 w-64 rounded-lg skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </PageTransition>
    );
  }

  if (loadError || !event) {
    return (
      <PageTransition className="max-w-lg mx-auto py-12">
        <MotionCard className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blush-rose text-light-error flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6 stroke-[1.75]" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-light-on-surface">
            Event Unavailable
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            {loadError || 'We could not find that event.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/app/events"
              className="px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold"
            >
              Back to Events
            </Link>
          </div>
        </MotionCard>
      </PageTransition>
    );
  }

  const balanceDue = Math.max(0, event.totalAmount - event.paidAmount);
  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scanPercent / 100);
  const remainingToScan = Math.max(0, totalPhotosCount - scannedPhotoCount);

  return (
    <PageTransition className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/app/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
            All Events
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <StatusBadge status={event.status} />
            <span className="text-xs text-light-on-surface-variant">
              {event.date} • {event.city}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            {event.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={syncing || scanning}
            onClick={handleSyncNewPhotos}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-light-outline-variant bg-white text-light-on-surface text-xs sm:text-sm font-medium hover:bg-light-surface-container-low disabled:opacity-60 transition-colors cursor-pointer"
          >
            {syncing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin stroke-[2]" />
                Syncing Drive...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 stroke-[1.75]" />
                Sync new photos
              </>
            )}
          </button>

          <Link
            to={`/e/${event.slug}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-light-outline-variant bg-white text-xs sm:text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low"
          >
            Guest Page
            <ExternalLink className="w-3.5 h-3.5 stroke-[1.75]" />
          </Link>
          <Link
            to={`/g/${event.slug}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm"
          >
            Client Gallery
            <ExternalLink className="w-3.5 h-3.5 stroke-[1.75]" />
          </Link>
        </div>
      </div>

      {/* Sync Live Status / Error Banner */}
      {syncStatus && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-brand-indigo-tint border border-brand-indigo/25 text-sm text-brand-indigo font-medium">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 stroke-[2]" />
          <span>{syncStatus}</span>
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-2xl bg-blush-rose border border-light-error/30 text-sm text-light-on-error-container"
        >
          <AlertCircle className="w-4 h-4 text-light-error shrink-0 mt-0.5 stroke-[1.75]" />
          <span>{syncError}</span>
        </div>
      )}

      {/* Scan Faces Card */}
      <MotionCard className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {/* Soft Animated Progress Ring */}
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg className="w-20 h-20 -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
                <defs>
                  <linearGradient id="faceScanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#5B5BD6" />
                    <stop offset="100%" stopColor="#8B87F0" />
                  </linearGradient>
                </defs>
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke="#EEEDFC"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#faceScanGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 280ms ease-out' }}
                />
              </svg>
              <span className="absolute text-sm font-semibold text-light-on-surface tabular-nums">
                {scanPercent}%
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ScanFace className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                  Browser AI Face Indexing
                </p>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-light-on-surface tabular-nums">
                Scanning faces: {scannedPhotoCount.toLocaleString('en-IN')} of{' '}
                {totalPhotosCount.toLocaleString('en-IN')} photos
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                {loadingModels
                  ? 'Loading tinyFaceDetector, faceLandmark68Net & faceRecognitionNet from CDN...'
                  : 'You can pause anytime and resume later — photos with saved faces are skipped automatically.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {scanning ? (
              <button
                type="button"
                onClick={handlePauseScan}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blush-rose border border-light-error/30 text-light-on-error-container text-sm font-semibold cursor-pointer"
              >
                <Pause className="w-4 h-4 stroke-[2]" />
                Pause Scan
              </button>
            ) : (
              <button
                type="button"
                disabled={remainingToScan === 0 && !isMockEvent}
                onClick={handleStartOrResumeScan}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-55 transition-opacity cursor-pointer"
              >
                <Play className="w-4 h-4 stroke-[2]" />
                {scannedPhotoCount > 0 && remainingToScan > 0
                  ? 'Resume Scan'
                  : remainingToScan === 0 && totalPhotosCount > 0 && !isMockEvent
                    ? 'All Photos Scanned'
                    : 'Scan Faces'}
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Progress Bar */}
        <div className="space-y-3">
          <div className="h-2.5 w-full rounded-full bg-brand-indigo-tint overflow-hidden">
            <div
              className="h-full bg-indigo-gradient rounded-full transition-all duration-300"
              style={{ width: `${scanPercent}%` }}
            />
          </div>

          {/* Live Stat Chips */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs">
              <ScanFace className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
              <span className="text-light-on-surface-variant">Faces found:</span>
              <span className="font-semibold text-light-on-surface">
                <AnimatedCounter value={faces.length} />
              </span>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs">
              <Users className="w-4 h-4 text-brand-gold stroke-[1.75]" />
              <span className="text-light-on-surface-variant">People detected:</span>
              <span className="font-semibold text-light-on-surface">
                <AnimatedCounter value={clusters.length} />
              </span>
            </div>

            {scanPaused && !scanning && remainingToScan > 0 && (
              <span className="text-xs font-medium text-warning">
                Paused • {remainingToScan.toLocaleString('en-IN')} photos remaining
              </span>
            )}
          </div>
        </div>

        {scanError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-blush-rose border border-light-error/30 text-xs sm:text-sm text-light-on-error-container"
          >
            <AlertCircle className="w-4 h-4 text-light-error shrink-0 mt-0.5 stroke-[1.75]" />
            <span>{scanError}</span>
          </div>
        )}
      </MotionCard>

      {/* Event Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <MotionCard className="p-5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-light-on-surface-variant">
            Drive & Photo Vault
          </p>
          <p className="font-display text-2xl font-semibold text-light-on-surface tabular-nums">
            {event.photoCount.toLocaleString('en-IN')} photos
          </p>
          <p className="text-xs text-light-on-surface-variant truncate">
            Folder ID: <span className="font-mono">{event.driveFolderId || 'Sample'}</span>
          </p>
          {event.lastSyncedAt && (
            <p className="text-[11px] text-success inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2]" />
              Synced {new Date(event.lastSyncedAt).toLocaleString('en-IN')}
            </p>
          )}
        </MotionCard>

        <MotionCard className="p-5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-light-on-surface-variant">
            Client & Album Quota
          </p>
          <p className="text-sm font-semibold text-light-on-surface">
            {event.clientName || event.coupleNames}
          </p>
          <p className="text-xs text-light-on-surface-variant">
            {event.clientPhone || 'WhatsApp delivery enabled'}
          </p>
          <p className="text-xs text-brand-indigo font-medium tabular-nums">
            Album Limit: {event.albumLimit} • Extra: {formatInr(event.extraPhotoPrice || 0)}
          </p>
        </MotionCard>

        <MotionCard className="p-5 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-light-on-surface-variant">
            Package & UPI Lock
          </p>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-semibold text-light-on-surface tabular-nums">
              {formatInr(event.totalAmount)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-light-on-surface-variant">
              {event.paymentLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
                  4K Locked
                </>
              ) : (
                <>
                  <LockOpen className="w-3.5 h-3.5 text-success stroke-[1.75]" />
                  Unlocked
                </>
              )}
            </span>
          </div>
          <p className="text-xs text-light-on-surface-variant tabular-nums">
            Paid: {formatInr(event.paidAmount)} • Balance: {formatInr(balanceDue)}
          </p>
        </MotionCard>
      </div>

      {/* Shareable URL Bar */}
      <MotionCard className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <FolderSync className="w-5 h-5 text-brand-indigo shrink-0 stroke-[1.75]" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-light-on-surface">
              Unique Event Slug: <span className="font-mono text-brand-indigo">{event.slug}</span>
            </p>
            <p className="text-xs text-light-on-surface-variant truncate">
              Share guest selfie link or couple proofing vault directly on WhatsApp.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copyLink(`/e/${event.slug}`, 'Guest Finder')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface hover:bg-brand-indigo-tint cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
            Copy Guest Link
          </button>
          <button
            type="button"
            onClick={() => copyLink(`/g/${event.slug}`, 'Client Gallery')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface hover:bg-brand-indigo-tint cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
            Copy Client Link
          </button>
        </div>
      </MotionCard>

      {/* Tabs: Photos vs Face Clusters vs Publish */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-light-outline-variant pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('photos')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'photos'
              ? 'bg-indigo-gradient text-white shadow-editorial-sm'
              : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          <ImageIcon className="w-4 h-4 stroke-[1.75]" />
          Photos ({photos.length.toLocaleString('en-IN')})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('clusters')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'clusters'
              ? 'bg-indigo-gradient text-white shadow-editorial-sm'
              : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          <Users className="w-4 h-4 stroke-[1.75]" />
          Face Clusters ({clusters.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('publish')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'publish'
              ? 'bg-indigo-gradient text-white shadow-editorial-sm'
              : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
          }`}
        >
          <Globe className="w-4 h-4 stroke-[1.75]" />
          Publish
        </button>
      </div>

      {/* Tab Body */}
      {activeTab === 'publish' ? (
        <EventPublishTab
          event={event}
          studioName={profile?.studioName || 'Atelier Aarav Photography'}
          isMockEvent={isMockEvent}
          stats={publishStats}
          loadingStats={loadingPublishStats}
          onTogglePublishStatus={handleTogglePublishStatus}
          onSaveSettings={handleSavePublishSettings}
          onShowToast={showToast}
        />
      ) : activeTab === 'clusters' ? (
        <FaceClustersTab
          clusters={clusters}
          photosById={photosById}
          isScanning={scanning}
          onRenameCluster={handleRenameCluster}
          onMergeClusters={handleMergeClusters}
          onStartScan={() => void handleStartOrResumeScan()}
        />
      ) : (
        <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Indexed Gallery Photos
            </h2>
            <span className="text-xs text-light-on-surface-variant tabular-nums">
              Showing {Math.min(photos.length, 120).toLocaleString('en-IN')} of{' '}
              {photos.length.toLocaleString('en-IN')}
            </span>
          </div>

          {photos.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-medium text-light-on-surface">
                No photos indexed in this folder yet.
              </p>
              <button
                type="button"
                onClick={handleSyncNewPhotos}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 stroke-[1.75]" />
                Check Drive Folder Again
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.slice(0, 120).map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-[18px] overflow-hidden bg-light-surface-container-low border border-light-outline-variant group"
                >
                  <div className="aspect-[4/5] overflow-hidden">
                    <SafeImage
                      src={photo.thumbUrl}
                      alt={photo.alt || photo.filename}
                      fallbackLabel={photo.filename}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-light-on-surface truncate">
                      {photo.name || photo.filename}
                    </span>
                    <span className="text-brand-indigo font-medium shrink-0 tabular-nums">
                      {photo.faceCount} {photo.faceCount === 1 ? 'face' : 'faces'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </PageTransition>
  );
};

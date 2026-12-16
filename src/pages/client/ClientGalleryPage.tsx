import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileSignature,
  Heart,
  Image as ImageIcon,
  IndianRupee,
  Lock,
  LockOpen,
  MessageSquarePlus,
  MessageSquareText,
  Pin,
  Sparkles,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  MobileBottomSheet,
  PageTransition,
  SafeImage,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useClientGallery } from '../../contexts/ClientGalleryContext';
import { useToast } from '../../contexts/ToastContext';
import { ClientContractTab } from '../../components/client/ClientContractTab';
import { ClientPaymentsTab } from '../../components/client/ClientPaymentsTab';
import { formatDeadlineDisplay } from '../../services/clientGallery';
import { PhotoRecord } from '../../types';

type GalleryTab =
  | 'All Photos'
  | 'Favorites'
  | 'Album Selection'
  | 'Contract'
  | 'Payments';

const TABS: {
  id: GalleryTab;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'All Photos', icon: ImageIcon },
  { id: 'Favorites', icon: Heart },
  { id: 'Album Selection', icon: BookOpen },
  { id: 'Contract', icon: FileSignature },
  { id: 'Payments', icon: IndianRupee },
];

export const ClientGalleryPage: React.FC = () => {
  const {
    clientEvent,
    loading,
    error,
    photos,
    selections,
    selectedPhotoIds,
    albumCountPulseKey,
    togglePhotoSelection,
    savePinnedComment,
    lockFinalSelection,
  } = useClientGallery();
  const { showToast } = useToast();
  const prefersReduced = useReducedMotion();

  const [activeTab, setActiveTab] = useState<GalleryTab>('All Photos');
  const [albumFilter, setAlbumFilter] = useState<'all' | 'selected' | 'noted'>(
    'all'
  );
  const [ceremonyFilter, setCeremonyFilter] = useState<string>('All');
  const [previewPhoto, setPreviewPhoto] = useState<PhotoRecord | null>(null);
  const [commentingPhoto, setCommentingPhoto] = useState<PhotoRecord | null>(
    null
  );
  const [commentDraft, setCommentDraft] = useState('');
  const [savingComment, setSavingComment] = useState(false);
  const [showLockModal, setShowLockModal] = useState(false);
  const [lockingSelection, setLockingSelection] = useState(false);

  const ceremonies = useMemo(() => {
    const unique = Array.from(new Set(photos.map((p) => p.ceremony)));
    return ['All', ...unique];
  }, [photos]);

  const commentedCount = useMemo(
    () =>
      Object.values(selections).filter(
        (rec) => Boolean(rec.comment && rec.comment.trim().length > 0)
      ).length,
    [selections]
  );

  const visiblePhotos = useMemo(() => {
    let base = photos;

    if (activeTab === 'Favorites') {
      base = base.filter((p) => selectedPhotoIds.has(p.id));
    } else if (activeTab === 'Album Selection') {
      if (albumFilter === 'selected') {
        base = base.filter((p) => selectedPhotoIds.has(p.id));
      } else if (albumFilter === 'noted') {
        base = base.filter((p) =>
          Boolean(selections[p.id]?.comment?.trim())
        );
      }
    }

    if (ceremonyFilter !== 'All') {
      base = base.filter((p) => p.ceremony === ceremonyFilter);
    }

    return base;
  }, [activeTab, albumFilter, ceremonyFilter, photos, selectedPhotoIds, selections]);

  if (loading) {
    return (
      <PageTransition className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="h-36 rounded-[24px] bg-white border border-light-outline-variant skeleton-shimmer" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </PageTransition>
    );
  }

  if (error || !clientEvent) {
    return (
      <PageTransition className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-sm p-8 text-center space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-gold">
            Private Client Gallery
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Gallery Not Available
          </h1>
          <p className="text-sm text-light-on-surface-variant">
            {error || 'We could not find a published client gallery for this link.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/g/sharma-wedding"
              className="px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm"
            >
              Open Sharma Wedding Demo
            </Link>
            <Link
              to="/"
              className="px-5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm font-medium text-light-on-surface"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </PageTransition>
    );
  }

  const selectedCount = selectedPhotoIds.size;
  const albumLimit = Math.max(1, clientEvent.albumLimit);
  const progressPct = Math.min(100, Math.round((selectedCount / albumLimit) * 100));
  const balanceDue = Math.max(0, clientEvent.totalAmount - clientEvent.paidAmount);
  const showWatermarkOverlay = clientEvent.watermark || clientEvent.paymentLocked;
  const deadlineInfo = formatDeadlineDisplay(clientEvent.selectionDeadline);

  const handleHeartClick = async (photoId: string) => {
    try {
      const result = await togglePhotoSelection(photoId);
      if (!result.ok) {
        if (result.reason === 'locked') {
          showToast(
            'Final album selection is locked and sent to print production.',
            'info'
          );
        } else if (result.reason === 'limit') {
          showToast(
            `Album limit of ${albumLimit} photos reached. Deselect a photo to swap.`,
            'error'
          );
        }
        return;
      }

      if (result.selected) {
        showToast(
          `Added to album selection (${selectedCount + 1} of ${albumLimit})`,
          'success'
        );
      } else {
        showToast('Removed from album selection', 'info');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save selection.',
        'error'
      );
    }
  };

  const openCommentEditor = (photo: PhotoRecord) => {
    setCommentingPhoto(photo);
    setCommentDraft(selections[photo.id]?.comment || '');
  };

  const handleSaveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentingPhoto) return;
    setSavingComment(true);
    try {
      await savePinnedComment(commentingPhoto.id, commentDraft);
      showToast(
        commentDraft.trim()
          ? 'Pinned retouching note saved to photo.'
          : 'Cleared pinned note from photo.',
        'success'
      );
      setCommentingPhoto(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save comment.',
        'error'
      );
    } finally {
      setSavingComment(false);
    }
  };

  const handleConfirmLockSelection = async () => {
    setLockingSelection(true);
    try {
      await lockFinalSelection();
      setShowLockModal(false);
      showToast(
        `Locked ${selectedCount} album selections for ${clientEvent.studioName} print layout!`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to lock final selection.',
        'error'
      );
    } finally {
      setLockingSelection(false);
    }
  };

  const handleDownloadSinglePhoto = (photo: PhotoRecord) => {
    if (clientEvent.paymentLocked || balanceDue > 0) {
      showToast(
        'Balance payment required to unlock watermark-free 4K downloads.',
        'info'
      );
      setPreviewPhoto(null);
      setActiveTab('Payments');
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = photo.previewUrl || photo.thumbUrl;
    anchor.download = photo.filename || 'FaceFolio-4K.jpg';
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showToast(`Downloading ${photo.filename}...`, 'success');
  };

  const isGalleryTab =
    activeTab === 'All Photos' ||
    activeTab === 'Favorites' ||
    activeTab === 'Album Selection';

  return (
    <PageTransition className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
      {/* Editorial Cover Header */}
      <div className="bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-1.5">
            <StatusBadge status={clientEvent.status} />
            <span className="text-xs text-light-on-surface-variant">
              {clientEvent.date} • {clientEvent.city}
            </span>
            {clientEvent.selectionLocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-success/10 text-success text-xs font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2]" />
                Album Locked
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            {clientEvent.title}
          </h1>
          <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
            {clientEvent.photoCount.toLocaleString('en-IN')} curated photos •
            Album quota {selectedCount} of {albumLimit} spreads
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {clientEvent.paymentLocked || balanceDue > 0 ? (
            <button
              type="button"
              onClick={() => setActiveTab('Payments')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-brand-gold text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <Lock className="w-4 h-4 stroke-[1.75]" />
              Pay {formatInr(balanceDue)} to Unlock 4K
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('Payments')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              <LockOpen className="w-4 h-4 stroke-[1.75]" />
              4K Archive Unlocked
            </button>
          )}
        </div>
      </div>

      {/* 5-Tab Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const badge =
            tab.id === 'Favorites'
              ? String(selectedCount)
              : tab.id === 'Album Selection'
                ? `${selectedCount}/${albumLimit}`
                : tab.id === 'Payments' && balanceDue > 0
                  ? 'Due'
                  : null;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-gradient text-white shadow-editorial-sm'
                  : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              <Icon className="w-4 h-4 stroke-[1.75]" />
              <span>{tab.id}</span>
              {badge && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : tab.id === 'Payments' && balanceDue > 0
                        ? 'bg-brand-gold/15 text-brand-gold'
                        : 'bg-brand-indigo-tint text-brand-indigo'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selection Deadline Banner + Sticky Live Album Counter */}
      {isGalleryTab && (
        <>
          {/* Selection Deadline Banner */}
          <div
            className={`rounded-[20px] border px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              clientEvent.selectionLocked
                ? 'bg-success/8 border-success/25'
                : 'bg-gradient-to-r from-blush-rose/70 via-white to-brand-gold/10 border-brand-gold/30'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  clientEvent.selectionLocked
                    ? 'bg-success/15 text-success'
                    : 'bg-brand-gold/15 text-brand-gold'
                }`}
              >
                {clientEvent.selectionLocked ? (
                  <CheckCircle2 className="w-4 h-4 stroke-[2]" />
                ) : (
                  <Clock className="w-4 h-4 stroke-[1.75]" />
                )}
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-light-on-surface">
                  {clientEvent.selectionLocked
                    ? 'Final Album Selection Locked for Print Production'
                    : `Album Selection Deadline: ${deadlineInfo.label}${
                        deadlineInfo.daysLeft !== null
                          ? ` (${
                              deadlineInfo.daysLeft >= 0
                                ? `${deadlineInfo.daysLeft} days left`
                                : 'Closing soon'
                            })`
                          : ''
                      }`}
                </p>
                <p className="text-[11px] sm:text-xs text-light-on-surface-variant">
                  {clientEvent.selectionLocked
                    ? 'Your selected frames and pinned retouching notes are locked with the studio design team.'
                    : `Tap the heart on up to ${albumLimit} photos and pin retouching notes before locking your album.`}
                </p>
              </div>
            </div>

            {activeTab !== 'Album Selection' && (
              <button
                type="button"
                onClick={() => setActiveTab('Album Selection')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-light-outline-variant text-xs font-semibold text-brand-indigo hover:bg-brand-indigo-tint transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 stroke-[1.75]" />
                Open Album Selection
              </button>
            )}
          </div>

          {/* Sticky Live Counter Bar */}
          <div className="sticky top-[68px] z-30 rounded-[20px] bg-white/92 backdrop-blur-md border border-light-outline-variant shadow-editorial-md px-4 sm:px-5 py-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <motion.div
                  key={albumCountPulseKey}
                  initial={prefersReduced ? false : { scale: 1 }}
                  animate={
                    prefersReduced || albumCountPulseKey === 0
                      ? { scale: 1 }
                      : { scale: [1, 1.12, 1] }
                  }
                  transition={{ duration: 0.26, ease: 'easeOut' }}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs sm:text-sm font-semibold tabular-nums"
                >
                  <Heart className="w-4 h-4 fill-current stroke-[1.75]" />
                  <span>
                    {selectedCount} of {albumLimit} selected
                  </span>
                </motion.div>

                <span className="text-xs text-light-on-surface-variant tabular-nums hidden sm:inline">
                  {progressPct}% of album quota • {commentedCount} pinned{' '}
                  {commentedCount === 1 ? 'note' : 'notes'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {clientEvent.selectionLocked ? (
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-success/12 text-success text-xs font-semibold">
                    <Lock className="w-3.5 h-3.5 stroke-[2]" />
                    Final Selection Locked
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowLockModal(true)}
                    disabled={selectedCount === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 stroke-[1.75]" />
                    Lock Final Selection
                  </button>
                )}
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div className="w-full h-2 rounded-full bg-light-surface-container-high overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${
                  selectedCount >= albumLimit
                    ? 'bg-brand-gold'
                    : 'bg-indigo-gradient'
                }`}
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              />
            </div>
          </div>

          {/* Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {activeTab === 'Album Selection' && (
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {(
                  [
                    { id: 'all', label: `All Photos (${photos.length})` },
                    { id: 'selected', label: `Selected (${selectedCount})` },
                    { id: 'noted', label: `Pinned Notes (${commentedCount})` },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setAlbumFilter(chip.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      albumFilter === chip.id
                        ? 'bg-brand-indigo-tint text-brand-indigo border border-brand-indigo/30'
                        : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {ceremonies.map((ceremony) => (
                <button
                  key={ceremony}
                  type="button"
                  onClick={() => setCeremonyFilter(ceremony)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    ceremonyFilter === ceremony
                      ? 'bg-light-on-surface text-white'
                      : 'bg-white border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {ceremony}
                </button>
              ))}
            </div>
          </div>

          {/* Photo Grid */}
          {visiblePhotos.length === 0 ? (
            <div className="bg-white rounded-[24px] border border-light-outline-variant p-10 text-center space-y-3">
              <Heart className="w-8 h-8 text-brand-indigo mx-auto stroke-[1.5]" />
              <p className="font-display text-xl font-semibold text-light-on-surface">
                {activeTab === 'Favorites'
                  ? 'No photos hearted yet'
                  : 'No photos match this filter'}
              </p>
              <p className="text-sm text-light-on-surface-variant max-w-md mx-auto">
                Tap the heart icon on any photograph to add it to your album selection and favorites.
              </p>
              {activeTab === 'Favorites' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('Album Selection')}
                  className="px-4 py-2 rounded-xl bg-indigo-gradient text-white text-xs font-semibold cursor-pointer"
                >
                  Browse All Photos
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
              {visiblePhotos.map((photo) => {
                const isSelected = selectedPhotoIds.has(photo.id);
                const pinnedNote = selections[photo.id]?.comment?.trim() || '';

                return (
                  <div
                    key={photo.id}
                    className={`bg-white rounded-[20px] border overflow-hidden shadow-editorial-sm group transition-all ${
                      isSelected
                        ? 'border-brand-indigo ring-2 ring-brand-indigo/25'
                        : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-light-surface-container">
                      <button
                        type="button"
                        onClick={() => setPreviewPhoto(photo)}
                        className="w-full h-full block cursor-pointer"
                      >
                        <SafeImage
                          src={photo.thumbUrl}
                          alt={photo.alt}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </button>

                      {/* Watermark overlay while watermark or payment lock active */}
                      {showWatermarkOverlay && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        >
                          <span className="-rotate-24 text-[11px] sm:text-xs font-semibold tracking-[0.2em] uppercase text-white/70 bg-light-on-surface/20 backdrop-blur-[1px] px-3 py-1 rounded-full border border-white/25">
                            {clientEvent.studioName} • Proof
                          </span>
                        </div>
                      )}

                      {/* Top-left Gold Lock badge when payment-locked */}
                      {clientEvent.paymentLocked && (
                        <span className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-gold text-white text-[10px] font-semibold shadow-sm">
                          <Lock className="w-3 h-3 stroke-[2]" />
                          Locked
                        </span>
                      )}

                      {/* Top-right Heart Selection Badge */}
                      <button
                        type="button"
                        onClick={() => handleHeartClick(photo.id)}
                        aria-label={
                          isSelected
                            ? 'Remove from album selection'
                            : 'Select for album'
                        }
                        className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center shadow-sm border transition-transform active:scale-95 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-gradient border-transparent text-white'
                            : 'bg-white/90 backdrop-blur-sm border-light-outline-variant text-light-on-surface hover:text-brand-indigo'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 stroke-[1.75] ${
                            isSelected ? 'fill-current' : ''
                          }`}
                        />
                      </button>

                      {/* Pinned Comment Pill directly on photo */}
                      {pinnedNote && (
                        <button
                          type="button"
                          onClick={() => openCommentEditor(photo)}
                          className="absolute bottom-2.5 inset-x-2.5 px-2.5 py-1.5 rounded-xl bg-white/92 backdrop-blur-md border border-light-outline-variant shadow-sm flex items-center gap-1.5 text-left hover:bg-white cursor-pointer"
                        >
                          <Pin className="w-3 h-3 text-brand-gold shrink-0 stroke-[2]" />
                          <span className="text-[11px] font-medium text-light-on-surface truncate">
                            {pinnedNote}
                          </span>
                        </button>
                      )}
                    </div>

                    {/* Card Footer */}
                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-light-on-surface truncate">
                          {photo.ceremony}
                        </p>
                        <p className="text-[11px] text-light-on-surface-variant truncate">
                          {photo.filename}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openCommentEditor(photo)}
                          aria-label={
                            pinnedNote
                              ? 'Edit pinned comment'
                              : 'Pin retouching comment'
                          }
                          title={
                            pinnedNote
                              ? 'Edit pinned note'
                              : 'Pin comment on photo'
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-medium transition-colors cursor-pointer ${
                            pinnedNote
                              ? 'bg-brand-gold/12 border-brand-gold/30 text-brand-gold'
                              : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                          }`}
                        >
                          {pinnedNote ? (
                            <MessageSquareText className="w-3.5 h-3.5 stroke-[1.75]" />
                          ) : (
                            <MessageSquarePlus className="w-3.5 h-3.5 stroke-[1.75]" />
                          )}
                          <span className="hidden sm:inline">
                            {pinnedNote ? 'Note' : 'Pin'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'Contract' && <ClientContractTab />}

      {activeTab === 'Payments' && <ClientPaymentsTab />}

      {/* Photo Preview Lightbox Bottom Sheet */}
      <MobileBottomSheet
        open={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title={
          previewPhoto
            ? `${previewPhoto.ceremony} • ${previewPhoto.filename}`
            : 'Photo Preview'
        }
      >
        {previewPhoto && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden aspect-[4/5] bg-light-surface-container">
              <SafeImage
                src={previewPhoto.previewUrl}
                alt={previewPhoto.alt}
                className="w-full h-full object-cover"
              />
              {showWatermarkOverlay && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <span className="-rotate-24 text-xs font-semibold tracking-[0.22em] uppercase text-white/75 bg-light-on-surface/25 backdrop-blur-[1px] px-4 py-1.5 rounded-full border border-white/25">
                    {clientEvent.studioName} • Proof
                  </span>
                </div>
              )}
            </div>

            {selections[previewPhoto.id]?.comment?.trim() && (
              <div className="p-3 rounded-xl bg-brand-gold/10 border border-brand-gold/30 flex items-start gap-2">
                <Pin className="w-4 h-4 text-brand-gold shrink-0 mt-0.5 stroke-[2]" />
                <p className="text-xs text-light-on-surface">
                  {selections[previewPhoto.id].comment}
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => handleHeartClick(previewPhoto.id)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  selectedPhotoIds.has(previewPhoto.id)
                    ? 'bg-indigo-gradient border-transparent text-white'
                    : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface'
                }`}
              >
                <Heart
                  className={`w-4 h-4 stroke-[1.75] ${
                    selectedPhotoIds.has(previewPhoto.id) ? 'fill-current' : ''
                  }`}
                />
                {selectedPhotoIds.has(previewPhoto.id) ? 'Selected' : 'Select'}
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = previewPhoto;
                  setPreviewPhoto(null);
                  openCommentEditor(target);
                }}
                className="py-2.5 px-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pin className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
                Pin Note
              </button>

              <button
                type="button"
                onClick={() => handleDownloadSinglePhoto(previewPhoto)}
                className="py-2.5 px-3 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {clientEvent.paymentLocked || balanceDue > 0 ? (
                  <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                ) : (
                  <Download className="w-3.5 h-3.5 stroke-[1.75]" />
                )}
                {clientEvent.paymentLocked || balanceDue > 0
                  ? 'Unlock 4K'
                  : 'Download'}
              </button>
            </div>
          </div>
        )}
      </MobileBottomSheet>

      {/* Pinned Comment Editor Modal / Sheet */}
      <MobileBottomSheet
        open={Boolean(commentingPhoto)}
        onClose={() => setCommentingPhoto(null)}
        title="Pin Note on Photograph"
      >
        {commentingPhoto && (
          <form onSubmit={handleSaveComment} className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
              <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0">
                <SafeImage
                  src={commentingPhoto.thumbUrl}
                  alt={commentingPhoto.alt}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-light-on-surface truncate">
                  {commentingPhoto.ceremony} • {commentingPhoto.filename}
                </p>
                <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                  Leave spread placement, cropping, or skin retouching requests for the studio editor.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-light-on-surface-variant mb-1.5">
                Pinned Retouching / Album Note
              </label>
              <textarea
                rows={3}
                maxLength={500}
                disabled={clientEvent.selectionLocked}
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="e.g., Full-page spread on left side; slightly brighten warm marigold tones."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo disabled:opacity-65"
              />
            </div>

            {clientEvent.selectionLocked ? (
              <p className="text-xs text-brand-gold font-medium">
                Notes are read-only because Final Album Selection has been locked.
              </p>
            ) : (
              <div className="flex items-center justify-end gap-2.5">
                {selections[commentingPhoto.id]?.comment && (
                  <button
                    type="button"
                    disabled={savingComment}
                    onClick={async () => {
                      setSavingComment(true);
                      try {
                        await savePinnedComment(commentingPhoto.id, '');
                        showToast('Cleared pinned note.', 'info');
                        setCommentingPhoto(null);
                      } finally {
                        setSavingComment(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-light-surface-container-low text-xs font-medium text-light-on-surface-variant hover:text-light-error cursor-pointer"
                  >
                    Clear Note
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingComment}
                  className="px-5 py-2.5 rounded-xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingComment ? 'Saving...' : 'Save Pinned Note'}
                </button>
              </div>
            )}
          </form>
        )}
      </MobileBottomSheet>

      {/* Lock Final Selection Confirmation Modal */}
      {showLockModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Close confirmation modal"
            onClick={() => !lockingSelection && setShowLockModal(false)}
            className="fixed inset-0 bg-light-on-surface/30 backdrop-blur-[2px] cursor-pointer"
          />
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Confirm Lock Final Selection"
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-gold/15 text-brand-gold text-[11px] font-semibold">
                  <Calendar className="w-3 h-3 stroke-[2]" />
                  Final Album Submission
                </span>
                <h3 className="font-display text-xl font-semibold text-light-on-surface mt-2">
                  Lock Final Album Selection?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !lockingSelection && setShowLockModal(false)}
                aria-label="Close modal"
                className="p-2 rounded-xl bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-light-on-surface-variant">
                  Selected Photographs
                </span>
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {selectedCount} of {albumLimit} spreads
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-light-on-surface-variant">
                  Pinned Retouching Notes
                </span>
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {commentedCount}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-light-on-surface-variant leading-relaxed">
              Once locked, your chosen photographs and pinned notes are sent directly to{' '}
              <span className="font-medium text-light-on-surface">
                {clientEvent.studioName}
              </span>{' '}
              for album layout &amp; printing, and selections can no longer be edited.
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={lockingSelection}
                onClick={() => setShowLockModal(false)}
                className="px-4 py-2.5 rounded-xl bg-light-surface-container-low text-xs sm:text-sm font-medium text-light-on-surface cursor-pointer"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={lockingSelection}
                onClick={handleConfirmLockSelection}
                className="px-5 py-2.5 rounded-xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[2]" />
                {lockingSelection ? 'Locking Selection...' : 'Confirm & Lock Selection'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </PageTransition>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Heart,
  Lock,
  RotateCcw,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PhotoRecord } from '../../types';
import { SafeImage } from '../ui/DesignPrimitives';

interface GuestLightboxProps {
  photos: PhotoRecord[];
  activeIndex: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
  favoriteIds: Set<string>;
  onToggleFavorite: (photoId: string) => void;
  selectedIds: Set<string>;
  onToggleSelected: (photoId: string) => void;
  onReportWrongPhoto: (photoId: string) => void;
  onDownloadPhoto: (photo: PhotoRecord) => void;
  watermarkEnabled: boolean;
  paymentLocked: boolean;
  studioName: string;
}

function getTouchDistance(touches: React.TouchList): number {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export const GuestLightbox: React.FC<GuestLightboxProps> = ({
  photos,
  activeIndex,
  onClose,
  onChangeIndex,
  favoriteIds,
  onToggleFavorite,
  selectedIds,
  onToggleSelected,
  onReportWrongPhoto,
  onDownloadPhoto,
  watermarkEnabled,
  paymentLocked,
  studioName,
}) => {
  const prefersReduced = useReducedMotion();
  const [zoom, setZoom] = useState(1);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const currentPhoto = isOpen ? photos[activeIndex] : null;

  // Reset zoom when changing photo
  useEffect(() => {
    setZoom(1);
  }, [activeIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && activeIndex < photos.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, activeIndex, photos.length, onClose, onChangeIndex]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dist = getTouchDistance(e.touches);
      const ratio = dist / pinchStartDistRef.current;
      const nextZoom = Math.min(3, Math.max(1, pinchStartZoomRef.current * ratio));
      setZoom(Number(nextZoom.toFixed(2)));
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
  };

  const handleZoomIn = () =>
    setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(2))));
  const handleZoomOut = () =>
    setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))));
  const handleResetZoom = () => setZoom(1);

  return (
    <AnimatePresence>
      {isOpen && currentPhoto && activeIndex !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo ${activeIndex + 1} of ${photos.length}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-[#FBF9F6]/96 backdrop-blur-md text-light-on-surface"
        >
          {/* Top Frosted Header */}
          <div className="h-16 px-4 sm:px-6 border-b border-light-outline-variant bg-white/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-light-on-surface truncate">
                {activeIndex + 1} of {photos.length} • {currentPhoto.filename}
              </p>
              <p className="text-[11px] text-light-on-surface-variant truncate">
                Swipe or tap arrows to browse • Pinch or use +/- to zoom
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {paymentLocked && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-gold/15 border border-brand-gold/30 text-brand-gold text-xs font-medium">
                  <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                  Locked Preview
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close photo viewer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
                Close
              </button>
            </div>
          </div>

          {/* Center Canvas Area */}
          <div
            className="relative flex-1 overflow-hidden flex items-center justify-center p-3 sm:p-6 select-none touch-pan-y"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            {/* Visible Previous Button */}
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => onChangeIndex(activeIndex - 1)}
              aria-label="Previous photo"
              className="absolute left-3 sm:left-6 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/90 border border-light-outline-variant shadow-editorial-md flex items-center justify-center text-light-on-surface disabled:opacity-35 disabled:cursor-not-allowed hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5 stroke-[1.75]" />
            </button>

            {/* Swipeable + Zoomable Photo Card */}
            <motion.div
              key={currentPhoto.id}
              drag={prefersReduced || zoom > 1 ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.22}
              onDragEnd={(_, info) => {
                if (info.offset.x < -60 && activeIndex < photos.length - 1) {
                  onChangeIndex(activeIndex + 1);
                } else if (info.offset.x > 60 && activeIndex > 0) {
                  onChangeIndex(activeIndex - 1);
                }
              }}
              onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
              className="relative max-w-4xl max-h-full w-full h-full flex items-center justify-center overflow-auto"
            >
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: prefersReduced ? 'none' : 'transform 180ms ease-out',
                }}
                className="relative rounded-[20px] overflow-hidden bg-white border border-light-outline-variant shadow-editorial-lg max-h-[72vh] max-w-full"
              >
                <SafeImage
                  src={currentPhoto.previewUrl || currentPhoto.thumbUrl}
                  alt={currentPhoto.alt}
                  className="max-h-[72vh] w-auto object-contain"
                />

                {/* Watermark Overlay */}
                {(watermarkEnabled || paymentLocked) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                  >
                    <div className="-rotate-24 bg-white/30 backdrop-blur-[1px] border border-white/50 px-5 py-1.5 rounded-full text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-[#2A2733]/75 shadow-sm">
                      {studioName} • Preview
                    </div>
                  </div>
                )}

                {/* Gold Lock Corner Badge */}
                {paymentLocked && (
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/92 border border-brand-gold/40 text-brand-gold text-[11px] font-semibold shadow-sm">
                    <Lock className="w-3 h-3 stroke-[2]" />
                    4K Locked
                  </div>
                )}
              </div>
            </motion.div>

            {/* Visible Next Button */}
            <button
              type="button"
              disabled={activeIndex === photos.length - 1}
              onClick={() => onChangeIndex(activeIndex + 1)}
              aria-label="Next photo"
              className="absolute right-3 sm:right-6 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/90 border border-light-outline-variant shadow-editorial-md flex items-center justify-center text-light-on-surface disabled:opacity-35 disabled:cursor-not-allowed hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5 stroke-[1.75]" />
            </button>
          </div>

          {/* Bottom Frosted Action Toolbar */}
          <div className="px-4 sm:px-6 py-3.5 border-t border-light-outline-variant bg-white/95 backdrop-blur-md shrink-0">
            <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
              {/* Zoom Controls (Visible Button Alternative to Pinch) */}
              <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 1}
                  aria-label="Zoom out"
                  className="p-2 rounded-xl text-light-on-surface hover:bg-white disabled:opacity-35 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4 stroke-[1.75]" />
                </button>
                <span className="px-2 text-xs font-semibold tabular-nums text-light-on-surface">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 3}
                  aria-label="Zoom in"
                  className="p-2 rounded-xl text-light-on-surface hover:bg-white disabled:opacity-35 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4 stroke-[1.75]" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={handleResetZoom}
                    aria-label="Reset zoom"
                    className="p-2 rounded-xl text-brand-indigo hover:bg-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 stroke-[1.75]" />
                  </button>
                )}
              </div>

              {/* Photo Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(currentPhoto.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer ${
                    favoriteIds.has(currentPhoto.id)
                      ? 'bg-blush-rose border-light-error/30 text-light-error'
                      : 'bg-white border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 stroke-[1.75] ${
                      favoriteIds.has(currentPhoto.id) ? 'fill-current' : ''
                    }`}
                  />
                  {favoriteIds.has(currentPhoto.id) ? 'Favorited' : 'Favorite'}
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSelected(currentPhoto.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer ${
                    selectedIds.has(currentPhoto.id)
                      ? 'bg-brand-indigo-tint border-brand-indigo/30 text-brand-indigo'
                      : 'bg-white border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  {selectedIds.has(currentPhoto.id) ? (
                    <CheckSquare className="w-4 h-4 stroke-[1.75]" />
                  ) : (
                    <Square className="w-4 h-4 stroke-[1.75]" />
                  )}
                  Select
                </button>

                <button
                  type="button"
                  onClick={() => onDownloadPhoto(currentPhoto)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  {paymentLocked ? (
                    <Lock className="w-3.5 h-3.5 stroke-[1.75]" />
                  ) : (
                    <Download className="w-3.5 h-3.5 stroke-[1.75]" />
                  )}
                  Download
                </button>

                <button
                  type="button"
                  onClick={() => onReportWrongPhoto(currentPhoto.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface-variant hover:text-light-error hover:border-light-error/30 transition-colors cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5 stroke-[1.75]" />
                  Not me? Report wrong photo
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

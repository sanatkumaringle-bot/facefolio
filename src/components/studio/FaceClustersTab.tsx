import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  GitMerge,
  Images,
  Loader2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { FaceCluster, PhotoRecord } from '../../types';
import {
  MobileBottomSheet,
  MotionCard,
  SafeImage,
} from '../ui/DesignPrimitives';

const QUICK_ROLES = ['Bride', 'Groom', 'Mama', 'Mami', 'Papa', 'Dadi'];

const FaceAvatarThumb: React.FC<{
  src: string;
  box: { x: number; y: number; width: number; height: number };
  alt: string;
}> = ({ src, box, alt }) => {
  const [imgStyle, setImgStyle] = useState<React.CSSProperties | null>(null);
  const [failed, setFailed] = useState(false);

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const nw = img.naturalWidth || 800;
    const nh = img.naturalHeight || 800;
    const containerSize = 80; // 80x80px square thumbnail

    // Normalize box whether stored as 0..1 or pixels
    const bx = box.x <= 1 ? box.x * nw : box.x;
    const by = box.y <= 1 ? box.y * nh : box.y;
    const bw = box.width <= 1 ? box.width * nw : box.width;
    const bh = box.height <= 1 ? box.height * nh : box.height;

    const faceMax = Math.max(24, bw, bh);
    const cropSize = faceMax * 1.65;
    const scale = containerSize / cropSize;

    const scaledW = nw * scale;
    const scaledH = nh * scale;
    const centerX = (bx + bw / 2) * scale;
    const centerY = (by + bh / 2) * scale;

    const left = Math.min(
      0,
      Math.max(containerSize - scaledW, containerSize / 2 - centerX)
    );
    const top = Math.min(
      0,
      Math.max(containerSize - scaledH, containerSize / 2 - centerY)
    );

    setImgStyle({
      width: `${scaledW}px`,
      height: `${scaledH}px`,
      left: `${left}px`,
      top: `${top}px`,
      maxWidth: 'none',
      position: 'absolute',
    });
  };

  if (failed || !src) {
    return (
      <div className="w-20 h-20 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center shrink-0 border border-light-outline-variant">
        <UserCheck className="w-6 h-6 stroke-[1.75]" />
      </div>
    );
  }

  return (
    <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-light-surface-container border border-light-outline-variant shrink-0">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={handleLoad}
        onError={() => setFailed(true)}
        style={imgStyle || { width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </div>
  );
};

interface FaceClustersTabProps {
  clusters: FaceCluster[];
  photosById: Map<string, PhotoRecord>;
  isScanning: boolean;
  onRenameCluster: (anchorFaceId: string, newLabel: string) => Promise<void>;
  onMergeClusters: (sourceAnchors: string[], targetAnchor: string) => Promise<void>;
  onStartScan: () => void;
}

export const FaceClustersTab: React.FC<FaceClustersTabProps> = ({
  clusters,
  photosById,
  isScanning,
  onRenameCluster,
  onMergeClusters,
  onStartScan,
}) => {
  const [editingAnchor, setEditingAnchor] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [savingAnchor, setSavingAnchor] = useState<string | null>(null);

  const [selectedForMerge, setSelectedForMerge] = useState<string[]>([]);
  const [mergeTargetAnchor, setMergeTargetAnchor] = useState<string>('');
  const [merging, setMerging] = useState(false);

  const [activeClusterSheet, setActiveClusterSheet] = useState<FaceCluster | null>(
    null
  );

  const toggleMergeSelect = (anchorId: string) => {
    setSelectedForMerge((prev) => {
      const next = prev.includes(anchorId)
        ? prev.filter((id) => id !== anchorId)
        : [...prev, anchorId];
      if (!next.includes(mergeTargetAnchor)) {
        setMergeTargetAnchor(next[0] || '');
      }
      return next;
    });
  };

  const handleSaveRename = async (anchorFaceId: string) => {
    setSavingAnchor(anchorFaceId);
    try {
      await onRenameCluster(anchorFaceId, draftName);
      setEditingAnchor(null);
    } finally {
      setSavingAnchor(null);
    }
  };

  const handleConfirmMerge = async () => {
    if (selectedForMerge.length < 2) return;
    const target = mergeTargetAnchor || selectedForMerge[0];
    setMerging(true);
    try {
      await onMergeClusters(selectedForMerge, target);
      setSelectedForMerge([]);
      setMergeTargetAnchor('');
    } finally {
      setMerging(false);
    }
  };

  const sheetPhotos = useMemo(() => {
    if (!activeClusterSheet) return [];
    return activeClusterSheet.photoIds
      .map((id) => photosById.get(id))
      .filter((p): p is PhotoRecord => Boolean(p));
  }, [activeClusterSheet, photosById]);

  if (clusters.length === 0) {
    return (
      <MotionCard className="p-8 sm:p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center mx-auto">
          <Users className="w-6 h-6 stroke-[1.75]" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h2 className="font-display text-2xl font-semibold text-light-on-surface">
            No face clusters grouped yet
          </h2>
          <p className="text-sm text-light-on-surface-variant">
            {isScanning
              ? 'Faces will appear here automatically as batches finish scanning.'
              : 'Run "Scan Faces" above to group guests into named people clusters (threshold 0.50).'}
          </p>
        </div>
        {!isScanning && (
          <button
            type="button"
            onClick={onStartScan}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm cursor-pointer"
          >
            Start Face Scan
          </button>
        )}
      </MotionCard>
    );
  }

  return (
    <div className="space-y-5">
      {/* Merge Action Bar */}
      <div className="bg-white rounded-[20px] border border-light-outline-variant p-4 sm:p-5 shadow-editorial-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-light-on-surface">
            {clusters.length} {clusters.length === 1 ? 'Person' : 'People'} Detected
          </h2>
          <p className="text-xs text-light-on-surface-variant mt-0.5">
            Grouped with Euclidean distance ≤ 0.5. Rename key family members or select 2+ clusters to merge.
          </p>
        </div>

        {selectedForMerge.length >= 2 ? (
          <div className="flex flex-wrap items-center gap-2.5 bg-brand-indigo-tint/70 border border-brand-indigo/25 px-3.5 py-2.5 rounded-2xl">
            <span className="text-xs font-semibold text-brand-indigo">
              Merge {selectedForMerge.length} clusters into:
            </span>
            <select
              value={mergeTargetAnchor || selectedForMerge[0]}
              onChange={(e) => setMergeTargetAnchor(e.target.value)}
              aria-label="Target cluster for merge"
              className="text-xs bg-white border border-light-outline-variant rounded-xl px-2.5 py-1.5 text-light-on-surface"
            >
              {selectedForMerge.map((anchorId) => {
                const c = clusters.find((cl) => cl.anchorFaceId === anchorId);
                return (
                  <option key={anchorId} value={anchorId}>
                    {c?.displayName || 'Cluster'} ({c?.photoCount || 0} photos)
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              disabled={merging}
              onClick={handleConfirmMerge}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-gradient text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {merging ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <GitMerge className="w-3.5 h-3.5 stroke-[1.75]" />
              )}
              Merge Now
            </button>
            <button
              type="button"
              onClick={() => setSelectedForMerge([])}
              className="text-xs text-light-on-surface-variant hover:text-light-on-surface px-2 py-1 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <span className="text-xs text-light-on-surface-variant">
            {selectedForMerge.length === 1
              ? 'Select 1 more cluster to merge'
              : 'Tip: Check boxes on two cards to merge duplicate clusters'}
          </span>
        )}
      </div>

      {/* Cluster Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {clusters.map((cluster) => {
          const isEditing = editingAnchor === cluster.anchorFaceId;
          const isSelected = selectedForMerge.includes(cluster.anchorFaceId);
          const isSaving = savingAnchor === cluster.anchorFaceId;
          const summaryText = cluster.customLabel
            ? `${cluster.defaultName} • appears in ${cluster.photoCount} ${
                cluster.photoCount === 1 ? 'photo' : 'photos'
              }`
            : `${cluster.defaultName} appears in ${cluster.photoCount} ${
                cluster.photoCount === 1 ? 'photo' : 'photos'
              }`;

          return (
            <MotionCard
              key={cluster.anchorFaceId}
              className={`p-4 space-y-3.5 transition-colors ${
                isSelected ? 'ring-2 ring-brand-indigo/30 border-brand-indigo' : ''
              }`}
            >
              <div className="flex items-start gap-3.5">
                <FaceAvatarThumb
                  src={cluster.representativeThumbUrl}
                  box={cluster.representativeFace.box}
                  alt={cluster.displayName}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-semibold text-light-on-surface truncate">
                        {cluster.displayName}
                      </h3>
                      <p className="text-xs text-light-on-surface-variant mt-0.5 tabular-nums">
                        {summaryText}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-light-on-surface-variant cursor-pointer shrink-0 pt-0.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMergeSelect(cluster.anchorFaceId)}
                        aria-label={`Select ${cluster.displayName} to merge`}
                        className="accent-[#5B5BD6] w-4 h-4 rounded"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAnchor(cluster.anchorFaceId);
                        setDraftName(cluster.customLabel || cluster.displayName);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface hover:bg-brand-indigo-tint hover:text-brand-indigo transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3 stroke-[1.75]" />
                      Rename
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveClusterSheet(cluster)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface hover:bg-brand-indigo-tint hover:text-brand-indigo transition-colors cursor-pointer"
                    >
                      <Images className="w-3 h-3 stroke-[1.75]" />
                      Photos
                    </button>
                  </div>
                </div>
              </div>

              {isEditing && (
                <div className="pt-3 border-t border-light-outline-variant space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="e.g. Bride, Groom, Mama"
                      maxLength={80}
                      className="flex-1 px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs focus:outline-none focus:border-brand-indigo"
                    />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveRename(cluster.anchorFaceId)}
                      aria-label="Save person name"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-indigo-gradient text-white cursor-pointer disabled:opacity-60"
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[2]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingAnchor(null)}
                      aria-label="Cancel rename"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-light-surface-container-low text-light-on-surface-variant cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5 stroke-[1.75]" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_ROLES.map((role) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => setDraftName(role)}
                        className="px-2.5 py-1 rounded-lg bg-brand-indigo-tint/70 text-brand-indigo text-[11px] font-medium hover:bg-brand-indigo-tint cursor-pointer"
                      >
                        {role}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </MotionCard>
          );
        })}
      </div>

      {/* Photos Modal Sheet for Cluster */}
      <MobileBottomSheet
        open={Boolean(activeClusterSheet)}
        onClose={() => setActiveClusterSheet(null)}
        title={
          activeClusterSheet
            ? `${activeClusterSheet.displayName} (${activeClusterSheet.photoCount} photos)`
            : 'Cluster Photos'
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {sheetPhotos.map((photo) => (
            <div
              key={photo.id}
              className="rounded-2xl overflow-hidden bg-light-surface-container-low border border-light-outline-variant"
            >
              <div className="aspect-[4/5]">
                <SafeImage
                  src={photo.thumbUrl}
                  alt={photo.alt || photo.filename}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="px-2.5 py-1.5 text-[11px] text-light-on-surface truncate">
                {photo.name || photo.filename}
              </p>
            </div>
          ))}
        </div>
      </MobileBottomSheet>
    </div>
  );
};

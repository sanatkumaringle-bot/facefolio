import * as faceapi from 'face-api.js';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  ClusterLabelRecord,
  FaceCluster,
  FaceRecord,
  PhotoRecord,
} from '../types';

const PRIMARY_MODEL_URL =
  'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
const FALLBACK_MODEL_URL =
  'https://justadudewhohacks.github.io/face-api.js/models';

let modelsLoaded = false;
let modelsLoadingPromise: Promise<void> | null = null;

export async function ensureFaceApiModelsLoaded(): Promise<void> {
  if (modelsLoaded) return;
  if (modelsLoadingPromise) return modelsLoadingPromise;

  modelsLoadingPromise = (async () => {
    const loadFrom = async (baseUrl: string) => {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(baseUrl),
        faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl),
        faceapi.nets.faceRecognitionNet.loadFromUri(baseUrl),
      ]);
    };

    try {
      await loadFrom(PRIMARY_MODEL_URL);
      modelsLoaded = true;
    } catch {
      try {
        await loadFrom(FALLBACK_MODEL_URL);
        modelsLoaded = true;
      } catch (fallbackErr) {
        modelsLoadingPromise = null;
        throw new Error(
          fallbackErr instanceof Error
            ? `Could not load face recognition models from CDN: ${fallbackErr.message}`
            : 'Could not load face recognition models from CDN.'
        );
      }
    }
  })();

  return modelsLoadingPromise;
}

function loadImageElement(src: string, withCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (withCors) {
      img.crossOrigin = 'anonymous';
    }
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawResizedToCanvas(
  source: HTMLImageElement | ImageBitmap,
  maxDim = 800
): HTMLCanvasElement {
  const w = 'naturalWidth' in source ? source.naturalWidth : source.width;
  const h = 'naturalHeight' in source ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxDim / Math.max(1, w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas 2D context unavailable.');
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  // Test pixel read to ensure canvas is not CORS-tainted
  ctx.getImageData(0, 0, 1, 1);
  return canvas;
}

async function getReadableInputForPhoto(
  photo: PhotoRecord
): Promise<HTMLCanvasElement> {
  // 1. Try 800px Drive thumbnail directly with CORS
  try {
    const img = await loadImageElement(photo.thumbUrl, true);
    return drawResizedToCanvas(img, 800);
  } catch {
    // Fallback to Google Drive API media download if thumbnail redirect lacks CORS headers
  }

  const apiKey = (import.meta.env.VITE_GOOGLE_API_KEY || '').trim();
  if (apiKey && apiKey !== 'MY_GOOGLE_API_KEY' && photo.driveFileId) {
    const mediaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      photo.driveFileId
    )}?alt=media&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(mediaUrl);
    if (!res.ok) {
      throw new Error(`Unable to read image pixels for ${photo.filename}`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImageElement(objUrl, false);
      return drawResizedToCanvas(img, 800);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  throw new Error(`Image pixels blocked by CORS for ${photo.filename}`);
}

export interface DetectedFacePayload {
  descriptor: number[];
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export async function detectFacesInPhoto(
  photo: PhotoRecord
): Promise<DetectedFacePayload[]> {
  await ensureFaceApiModelsLoaded();
  const canvas = await getReadableInputForPhoto(photo);
  const width = Math.max(1, canvas.width);
  const height = Math.max(1, canvas.height);

  const detections = await faceapi
    .detectAllFaces(
      canvas,
      new faceapi.TinyFaceDetectorOptions({
        inputSize: 416,
        scoreThreshold: 0.45,
      })
    )
    .withFaceLandmarks()
    .withFaceDescriptors();

  return detections.map((det) => {
    const rawBox = det.detection.box;
    const normX = Math.max(0, Math.min(1, rawBox.x / width));
    const normY = Math.max(0, Math.min(1, rawBox.y / height));
    const normW = Math.max(0.01, Math.min(1 - normX, rawBox.width / width));
    const normH = Math.max(0.01, Math.min(1 - normY, rawBox.height / height));

    return {
      descriptor: Array.from(det.descriptor).map((n) => Number(n.toFixed(6))),
      box: {
        x: Number(normX.toFixed(5)),
        y: Number(normY.toFixed(5)),
        width: Number(normW.toFixed(5)),
        height: Number(normH.toFixed(5)),
      },
    };
  });
}

function sanitizeIdPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function saveBatchDetectedFaces(
  ownerId: string,
  eventId: string,
  batchResults: Array<{ photo: PhotoRecord; detections: DetectedFacePayload[] }>
): Promise<FaceRecord[]> {
  const createdFaces: FaceRecord[] = [];
  type WriteOp =
    | { type: 'face'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { type: 'photo'; ref: ReturnType<typeof doc>; faceCount: number };

  const ops: WriteOp[] = [];

  for (const item of batchResults) {
    ops.push({
      type: 'photo',
      ref: doc(db, 'photos', item.photo.id),
      faceCount: item.detections.length,
    });

    item.detections.forEach((det, idx) => {
      if (det.descriptor.length !== 128) return;
      const faceId = sanitizeIdPart(`${item.photo.id}_f${idx}`).slice(0, 128);
      const faceRecord: FaceRecord = {
        id: faceId,
        photoId: item.photo.id,
        eventId,
        ownerId,
        descriptor: det.descriptor,
        box: det.box,
      };
      createdFaces.push(faceRecord);
      ops.push({
        type: 'face',
        ref: doc(db, 'faces', faceId),
        data: {
          id: faceId,
          photoId: item.photo.id,
          eventId,
          ownerId,
          descriptor: det.descriptor,
          box: det.box,
        },
      });
    });
  }

  const CHUNK_SIZE = 380;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === 'face') {
        batch.set(op.ref, op.data);
      } else {
        batch.update(op.ref, { faceCount: op.faceCount });
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'faces');
    }
  }

  return createdFaces;
}

export async function fetchEventFaces(
  ownerId: string,
  eventId: string
): Promise<FaceRecord[]> {
  try {
    const q = query(
      collection(db, 'faces'),
      where('ownerId', '==', ownerId),
      where('eventId', '==', eventId),
      limit(10000)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        photoId: String(data.photoId || ''),
        eventId: String(data.eventId || eventId),
        ownerId: data.ownerId ? String(data.ownerId) : ownerId,
        descriptor: Array.isArray(data.descriptor)
          ? data.descriptor.map((n: unknown) => Number(n))
          : [],
        box: {
          x: Number(data.box?.x || 0),
          y: Number(data.box?.y || 0),
          width: Number(data.box?.width || 0.2),
          height: Number(data.box?.height || 0.2),
        },
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'faces');
  }
}

export async function fetchClusterLabels(
  ownerId: string,
  eventId: string
): Promise<ClusterLabelRecord[]> {
  try {
    const q = query(
      collection(db, 'clusterLabels'),
      where('ownerId', '==', ownerId),
      where('eventId', '==', eventId),
      limit(1000)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        eventId: String(data.eventId || eventId),
        ownerId: String(data.ownerId || ownerId),
        anchorFaceId: String(data.anchorFaceId || ''),
        label: String(data.label || ''),
        mergedIntoAnchorId: String(data.mergedIntoAnchorId || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'clusterLabels');
  }
}

export async function upsertClusterLabel(
  ownerId: string,
  eventId: string,
  anchorFaceId: string,
  label: string,
  mergedIntoAnchorId = ''
): Promise<ClusterLabelRecord> {
  const id = sanitizeIdPart(`${eventId}_${anchorFaceId}`).slice(0, 128);
  const record: ClusterLabelRecord = {
    id,
    eventId,
    ownerId,
    anchorFaceId: anchorFaceId.slice(0, 128),
    label: label.trim().slice(0, 80),
    mergedIntoAnchorId: mergedIntoAnchorId.slice(0, 128),
  };

  try {
    await setDoc(doc(db, 'clusterLabels', id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `clusterLabels/${id}`);
  }
  return record;
}

export async function mergeClusterOverrides(
  ownerId: string,
  eventId: string,
  sourceAnchorIds: string[],
  targetAnchorId: string,
  existingLabels: ClusterLabelRecord[]
): Promise<ClusterLabelRecord[]> {
  const existingMap = new Map(existingLabels.map((l) => [l.anchorFaceId, l]));
  const updated: ClusterLabelRecord[] = [];
  const batch = writeBatch(db);

  for (const srcId of sourceAnchorIds) {
    if (srcId === targetAnchorId) continue;
    const id = sanitizeIdPart(`${eventId}_${srcId}`).slice(0, 128);
    const prev = existingMap.get(srcId);
    const rec: ClusterLabelRecord = {
      id,
      eventId,
      ownerId,
      anchorFaceId: srcId.slice(0, 128),
      label: prev?.label || '',
      mergedIntoAnchorId: targetAnchorId.slice(0, 128),
    };
    batch.set(doc(db, 'clusterLabels', id), rec);
    updated.push(rec);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'clusterLabels');
  }

  return updated;
}

export function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function buildFaceClusters(
  faces: FaceRecord[],
  photosById: Map<string, PhotoRecord>,
  labelRecords: ClusterLabelRecord[],
  threshold = 0.5
): FaceCluster[] {
  if (faces.length === 0) return [];

  const sortedFaces = [...faces]
    .filter((f) => f.descriptor.length === 128)
    .sort((a, b) => a.id.localeCompare(b.id));

  interface RawCluster {
    anchorFaceId: string;
    centroid: number[];
    faces: FaceRecord[];
  }

  const rawClusters: RawCluster[] = [];

  for (const face of sortedFaces) {
    let bestCluster: RawCluster | null = null;
    let bestDist = threshold;

    for (const cluster of rawClusters) {
      const dist = euclideanDistance(face.descriptor, cluster.centroid);
      if (dist < bestDist) {
        bestDist = dist;
        bestCluster = cluster;
      }
    }

    if (bestCluster) {
      const prevLen = bestCluster.faces.length;
      bestCluster.faces.push(face);
      for (let i = 0; i < 128; i += 1) {
        bestCluster.centroid[i] =
          (bestCluster.centroid[i] * prevLen + face.descriptor[i]) / (prevLen + 1);
      }
    } else {
      rawClusters.push({
        anchorFaceId: face.id,
        centroid: [...face.descriptor],
        faces: [face],
      });
    }
  }

  const labelMap = new Map(labelRecords.map((r) => [r.anchorFaceId, r]));

  const resolveRootAnchor = (anchorId: string): string => {
    let curr = anchorId;
    const visited = new Set<string>();
    while (labelMap.get(curr)?.mergedIntoAnchorId) {
      if (visited.has(curr)) break;
      visited.add(curr);
      const next = labelMap.get(curr)?.mergedIntoAnchorId;
      if (!next) break;
      curr = next;
    }
    return curr;
  };

  const mergedMap = new Map<string, FaceRecord[]>();
  for (const cluster of rawClusters) {
    const rootId = resolveRootAnchor(cluster.anchorFaceId);
    const existing = mergedMap.get(rootId) || [];
    existing.push(...cluster.faces);
    mergedMap.set(rootId, existing);
  }

  const interim = Array.from(mergedMap.entries()).map(([anchorFaceId, clusterFaces]) => {
    const photoIds = Array.from(new Set(clusterFaces.map((f) => f.photoId)));
    // Choose face with largest area for clearest thumbnail crop
    const repFace = [...clusterFaces].sort(
      (a, b) =>
        b.box.width * b.box.height - a.box.width * a.box.height
    )[0];
    const repPhoto = photosById.get(repFace.photoId);
    const customLabel = labelMap.get(anchorFaceId)?.label || '';

    return {
      anchorFaceId,
      customLabel,
      faces: clusterFaces,
      photoIds,
      photoCount: photoIds.length,
      representativeFace: repFace,
      representativeThumbUrl: repPhoto?.thumbUrl || '',
    };
  });

  interim.sort((a, b) => b.photoCount - a.photoCount);

  return interim.map((item, idx) => {
    const defaultName = `Person ${idx + 1}`;
    const displayName = item.customLabel || defaultName;
    return {
      ...item,
      defaultName,
      displayName,
    };
  });
}

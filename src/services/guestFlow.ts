import * as faceapi from 'face-api.js';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { MOCK_EVENTS, MOCK_PHOTOS } from '../data/mockData';
import { FaceRecord, PhotoRecord } from '../types';
import { ensureFaceApiModelsLoaded, euclideanDistance } from './faceScanning';

export interface PublicEventInfo {
  id: string;
  eventId: string;
  ownerId: string;
  slug: string;
  title: string;
  coupleNames: string;
  studioName: string;
  photographerWhatsapp: string;
  city: string;
  date: string;
  coverUrl: string;
  status: 'draft' | 'scanning' | 'live' | 'delivered';
  paymentLocked: boolean;
  watermark: boolean;
  faceDeleteDate: string;
  guestConsentText: string;
  photoCount: number;
  isDemo: boolean;
}

export async function fetchPublicEventBySlug(
  slug: string
): Promise<PublicEventInfo | null> {
  try {
    const snap = await getDoc(doc(db, 'publicEvents', slug));
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: String(data.id || slug),
        eventId: String(data.eventId || ''),
        ownerId: String(data.ownerId || ''),
        slug: String(data.slug || slug),
        title: String(data.title || 'Wedding Gallery'),
        coupleNames: String(data.coupleNames || data.title || ''),
        studioName: String(data.studioName || 'Atelier Aarav Photography'),
        photographerWhatsapp: String(data.photographerWhatsapp || '+919820411408'),
        city: String(data.city || 'India'),
        date: String(data.date || ''),
        coverUrl: String(data.coverUrl || ''),
        status:
          data.status === 'delivered' || data.status === 'scanning' || data.status === 'draft'
            ? data.status
            : 'live',
        paymentLocked: Boolean(data.paymentLocked),
        watermark: Boolean(data.watermark),
        faceDeleteDate: String(data.faceDeleteDate || '90 days post-event'),
        guestConsentText: data.guestConsentText
          ? String(data.guestConsentText)
          : `Your selfie is matched solely against ${String(
              data.coupleNames || data.title || 'this gallery'
            )} and discarded immediately after matching.`,
        photoCount: typeof data.photoCount === 'number' ? data.photoCount : 0,
        isDemo: false,
      };
    }
  } catch {
    // Fall back to sample event if slug matches sample dataset
  }

  const mock = MOCK_EVENTS.find((e) => e.slug === slug);
  if (mock) {
    return {
      id: mock.slug,
      eventId: mock.id,
      ownerId: mock.ownerId,
      slug: mock.slug,
      title: mock.title,
      coupleNames: mock.coupleNames,
      studioName: 'Atelier Aarav Photography',
      photographerWhatsapp: '+919820411408',
      city: mock.city,
      date: mock.date,
      coverUrl: mock.coverUrl,
      status: mock.status,
      paymentLocked: mock.paymentLocked,
      watermark: mock.watermark,
      faceDeleteDate: mock.faceDeleteDate,
      guestConsentText:
        mock.guestConsentText ||
        `Your selfie is processed ephemerally to match your photos from ${mock.coupleNames} and is never stored or shared.`,
      photoCount: mock.photoCount,
      isDemo: true,
    };
  }

  return null;
}

export async function fetchPublicEventPhotosAndFaces(
  event: PublicEventInfo
): Promise<{ photos: PhotoRecord[]; faces: FaceRecord[] }> {
  if (event.isDemo) {
    return { photos: MOCK_PHOTOS, faces: [] };
  }

  try {
    const photosQ = query(
      collection(db, 'photos'),
      where('eventId', '==', event.eventId),
      limit(10000)
    );
    const facesQ = query(
      collection(db, 'faces'),
      where('eventId', '==', event.eventId),
      limit(10000)
    );

    const [photosSnap, facesSnap] = await Promise.all([
      getDocs(photosQ),
      getDocs(facesQ),
    ]);

    const photos: PhotoRecord[] = photosSnap.docs.map((d) => {
      const data = d.data();
      const filename = String(data.name || `${data.driveFileId || d.id}.jpg`);
      return {
        id: String(data.id || d.id),
        eventId: String(data.eventId || event.eventId),
        ownerId: data.ownerId ? String(data.ownerId) : undefined,
        driveFileId: String(data.driveFileId || ''),
        name: filename,
        mimeType: data.mimeType ? String(data.mimeType) : 'image/jpeg',
        thumbUrl: String(data.thumbUrl || ''),
        previewUrl: String(data.previewUrl || data.thumbUrl || ''),
        faceCount: typeof data.faceCount === 'number' ? data.faceCount : 0,
        blurFlag: Boolean(data.blurFlag),
        ceremony: 'Wedding',
        aspectClass: 'aspect-[4/5]',
        alt: filename,
        filename,
      };
    });

    const faces: FaceRecord[] = facesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        photoId: String(data.photoId || ''),
        eventId: String(data.eventId || event.eventId),
        ownerId: data.ownerId ? String(data.ownerId) : undefined,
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

    return { photos, faces };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'photos');
  }
}

export async function computeSelfieDescriptor(
  canvas: HTMLCanvasElement
): Promise<number[] | null> {
  await ensureFaceApiModelsLoaded();
  const detection = await faceapi
    .detectSingleFace(
      canvas,
      new faceapi.TinyFaceDetectorOptions({
        inputSize: 416,
        scoreThreshold: 0.4,
      })
    )
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!detection) {
    return null;
  }

  return Array.from(detection.descriptor);
}

export function matchSelfieAgainstEventFaces(
  selfieDescriptor: number[],
  faces: FaceRecord[],
  photos: PhotoRecord[],
  threshold = 0.5
): PhotoRecord[] {
  const bestDistanceByPhotoId = new Map<string, number>();

  for (const face of faces) {
    if (face.descriptor.length !== 128) continue;
    const dist = euclideanDistance(selfieDescriptor, face.descriptor);
    if (dist <= threshold) {
      const prev = bestDistanceByPhotoId.get(face.photoId);
      if (prev === undefined || dist < prev) {
        bestDistanceByPhotoId.set(face.photoId, dist);
      }
    }
  }

  const photosById = new Map(photos.map((p) => [p.id, p]));
  const matchedEntries = Array.from(bestDistanceByPhotoId.entries())
    .sort((a, b) => a[1] - b[1])
    .map(([photoId]) => photosById.get(photoId))
    .filter((p): p is PhotoRecord => Boolean(p));

  return matchedEntries;
}

export async function saveGuestSearchRecord(params: {
  eventId: string;
  ownerId: string;
  whatsapp: string;
  consent: boolean;
  matchedCount: number;
}): Promise<void> {
  const rawId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const searchId = `gs_${rawId}`.slice(0, 128);

  try {
    await setDoc(doc(db, 'guestSearches', searchId), {
      id: searchId,
      eventId: params.eventId,
      ownerId: params.ownerId,
      whatsapp: params.whatsapp.trim().slice(0, 24),
      consent: Boolean(params.consent),
      matchedCount: Math.max(0, Math.round(params.matchedCount)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `guestSearches/${searchId}`);
  }
}

export async function saveGuestDownloadRecord(params: {
  eventId: string;
  ownerId: string;
  count: number;
}): Promise<void> {
  const rawId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const downloadId = `gd_${rawId}`.slice(0, 128);

  try {
    await setDoc(doc(db, 'guestDownloads', downloadId), {
      id: downloadId,
      eventId: params.eventId,
      ownerId: params.ownerId,
      count: Math.min(5000, Math.max(1, Math.round(params.count))),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal analytics write
  }
}

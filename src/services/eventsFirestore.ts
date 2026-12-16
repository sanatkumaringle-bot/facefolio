import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { DriveFileItem, PhotoRecord, WeddingEvent } from '../types';
import { fetchDriveFolderImages, getDriveThumbnailUrl } from './googleDrive';

function sanitizeIdPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function slugifyTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return cleaned || 'wedding-gallery';
}

function parseTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  return new Date().toISOString();
}

function mapDocToEvent(data: Record<string, unknown>, docId: string): WeddingEvent {
  return {
    id: String(data.id || docId),
    ownerId: String(data.ownerId || ''),
    title: String(data.title || 'Untitled Event'),
    slug: String(data.slug || docId),
    coupleNames: String(data.coupleNames || data.title || ''),
    city: String(data.city || 'India'),
    date: String(data.date || ''),
    clientName: data.clientName ? String(data.clientName) : undefined,
    clientPhone: data.clientPhone ? String(data.clientPhone) : undefined,
    clientEmail: data.clientEmail ? String(data.clientEmail) : undefined,
    driveFolderId: String(data.driveFolderId || ''),
    driveLink: String(data.driveLink || ''),
    status:
      data.status === 'draft' ||
      data.status === 'scanning' ||
      data.status === 'live' ||
      data.status === 'delivered'
        ? data.status
        : 'live',
    coverUrl: String(data.coverUrl || ''),
    totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
    paidAmount: typeof data.paidAmount === 'number' ? data.paidAmount : 0,
    paymentLocked: Boolean(data.paymentLocked),
    albumLimit: typeof data.albumLimit === 'number' ? data.albumLimit : 80,
    extraPhotoPrice:
      typeof data.extraPhotoPrice === 'number' ? data.extraPhotoPrice : 0,
    paymentSchedule: data.paymentSchedule ? String(data.paymentSchedule) : undefined,
    watermark: Boolean(data.watermark),
    faceDeleteDate: String(data.faceDeleteDate || ''),
    guestConsentText: data.guestConsentText ? String(data.guestConsentText) : undefined,
    selectionLocked: Boolean(data.selectionLocked),
    selectionDeadline: data.selectionDeadline ? String(data.selectionDeadline) : undefined,
    rawUnlocked: Boolean(data.rawUnlocked),
    contractSigned: Boolean(data.contractSigned),
    contractSignedAt: data.contractSignedAt ? String(data.contractSignedAt) : undefined,
    lastSyncedAt: data.lastSyncedAt ? String(data.lastSyncedAt) : undefined,
    createdAt: parseTimestamp(data.createdAt),
    photoCount: typeof data.photoCount === 'number' ? data.photoCount : 0,
    guestsScanned: 0,
    downloadsCount: 0,
    scanProgressPercent: 100,
  };
}

function mapDocToPhoto(data: Record<string, unknown>, docId: string): PhotoRecord {
  const filename = String(data.name || `${data.driveFileId || docId}.jpg`);
  return {
    id: String(data.id || docId),
    eventId: String(data.eventId || ''),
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
}

export async function generateUniqueEventSlug(
  ownerId: string,
  title: string
): Promise<string> {
  const base = slugifyTitle(title);
  const eventsRef = collection(db, 'events');

  try {
    const q = query(
      eventsRef,
      where('ownerId', '==', ownerId),
      where('slug', '==', base),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return base;
    }
    const suffix = Math.random().toString(36).slice(2, 6);
    return `${base.slice(0, 110)}-${suffix}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'events');
  }
}

export interface CreateEventPayload {
  ownerId: string;
  studioName?: string;
  title: string;
  coupleNames: string;
  city: string;
  date: string;
  watermark: boolean;
  faceDeleteDate: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  albumLimit: number;
  extraPhotoPrice: number;
  totalAmount: number;
  paidAmount: number;
  paymentLocked: boolean;
  paymentSchedule: string;
  driveFolderId: string;
  driveLink: string;
  files: DriveFileItem[];
}

async function savePhotosInBatches(
  eventId: string,
  ownerId: string,
  files: DriveFileItem[],
  onBatchProgress?: (saved: number, total: number) => void
): Promise<void> {
  const CHUNK_SIZE = 400;
  let saved = 0;

  for (let i = 0; i < files.length; i += CHUNK_SIZE) {
    const chunk = files.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const file of chunk) {
      const safeDriveId = sanitizeIdPart(file.id);
      const photoId = `${eventId}_${safeDriveId}`.slice(0, 128);
      const thumbUrl = getDriveThumbnailUrl(file.id, 800);

      const photoRef = doc(db, 'photos', photoId);
      batch.set(photoRef, {
        id: photoId,
        eventId,
        ownerId,
        driveFileId: file.id.slice(0, 128),
        name: file.name.slice(0, 260),
        mimeType: (file.mimeType || 'image/jpeg').slice(0, 120),
        thumbUrl: thumbUrl.slice(0, 500),
        previewUrl: thumbUrl.slice(0, 500),
        faceCount: 0,
        blurFlag: false,
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'photos');
    }

    saved += chunk.length;
    onBatchProgress?.(saved, files.length);
  }
}

export async function createEventWithDrivePhotos(
  payload: CreateEventPayload,
  onBatchProgress?: (saved: number, total: number) => void
): Promise<WeddingEvent> {
  const rawId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const eventId = `evt_${sanitizeIdPart(rawId)}`.slice(0, 128);

  const slug = await generateUniqueEventSlug(payload.ownerId, payload.title);
  const firstFile = payload.files[0];
  const coverUrl = firstFile ? getDriveThumbnailUrl(firstFile.id, 800) : '';
  const nowIso = new Date().toISOString();

  const eventDoc: Record<string, unknown> = {
    id: eventId,
    ownerId: payload.ownerId,
    title: payload.title.trim().slice(0, 160),
    slug: slug.slice(0, 120),
    coupleNames: (payload.coupleNames.trim() || payload.title.trim()).slice(0, 160),
    city: (payload.city.trim() || 'India').slice(0, 80),
    date: payload.date.trim().slice(0, 40),
    driveFolderId: payload.driveFolderId.trim().slice(0, 128),
    driveLink: payload.driveLink.trim().slice(0, 500),
    status: 'live',
    totalAmount: Math.max(0, Number(payload.totalAmount) || 0),
    paidAmount: Math.max(0, Number(payload.paidAmount) || 0),
    paymentLocked: Boolean(payload.paymentLocked),
    albumLimit: Math.min(5000, Math.max(0, Math.round(Number(payload.albumLimit) || 80))),
    extraPhotoPrice: Math.max(0, Number(payload.extraPhotoPrice) || 0),
    photoCount: payload.files.length,
    watermark: Boolean(payload.watermark),
    lastSyncedAt: nowIso.slice(0, 40),
    createdAt: serverTimestamp(),
  };

  if (payload.clientName.trim()) {
    eventDoc.clientName = payload.clientName.trim().slice(0, 120);
  }
  if (payload.clientPhone.trim()) {
    eventDoc.clientPhone = payload.clientPhone.trim().slice(0, 24);
  }
  if (payload.clientEmail.trim()) {
    eventDoc.clientEmail = payload.clientEmail.trim().slice(0, 200);
  }
  if (payload.paymentSchedule.trim()) {
    eventDoc.paymentSchedule = payload.paymentSchedule.trim().slice(0, 300);
  }
  if (payload.faceDeleteDate.trim()) {
    eventDoc.faceDeleteDate = payload.faceDeleteDate.trim().slice(0, 40);
  }
  if (coverUrl) {
    eventDoc.coverUrl = coverUrl.slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'events', eventId), eventDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `events/${eventId}`);
  }

  const publicEventDoc: Record<string, unknown> = {
    id: slug.slice(0, 120),
    eventId,
    ownerId: payload.ownerId,
    slug: slug.slice(0, 120),
    title: eventDoc.title,
    coupleNames: eventDoc.coupleNames,
    studioName: (payload.studioName || 'FaceFolio Studio').trim().slice(0, 160),
    city: eventDoc.city,
    date: eventDoc.date,
    status: 'live',
    paymentLocked: Boolean(payload.paymentLocked),
    watermark: Boolean(payload.watermark),
    albumLimit: eventDoc.albumLimit,
    extraPhotoPrice: eventDoc.extraPhotoPrice,
    totalAmount: eventDoc.totalAmount,
    paidAmount: eventDoc.paidAmount,
    selectionLocked: false,
    rawUnlocked: false,
    contractSigned: false,
    photoCount: payload.files.length,
  };
  if (coverUrl) publicEventDoc.coverUrl = coverUrl.slice(0, 500);
  if (payload.faceDeleteDate.trim()) {
    publicEventDoc.faceDeleteDate = payload.faceDeleteDate.trim().slice(0, 40);
  }

  try {
    await setDoc(doc(db, 'publicEvents', slug.slice(0, 120)), publicEventDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `publicEvents/${slug}`);
  }

  if (payload.files.length > 0) {
    await savePhotosInBatches(eventId, payload.ownerId, payload.files, onBatchProgress);
  }

  return mapDocToEvent({ ...eventDoc, createdAt: nowIso }, eventId);
}

export async function fetchStudioEvents(ownerId: string): Promise<WeddingEvent[]> {
  try {
    const q = query(
      collection(db, 'events'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => mapDocToEvent(d.data(), d.id));
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'events');
  }
}

export async function fetchEventById(eventId: string): Promise<WeddingEvent | null> {
  const path = `events/${eventId}`;
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (!snap.exists()) return null;
    return mapDocToEvent(snap.data(), snap.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchEventPhotos(
  ownerId: string,
  eventId: string,
  maxDocs = 200
): Promise<PhotoRecord[]> {
  try {
    const q = query(
      collection(db, 'photos'),
      where('ownerId', '==', ownerId),
      where('eventId', '==', eventId),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToPhoto(d.data(), d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'photos');
  }
}

export async function syncNewPhotosForEvent(
  event: WeddingEvent,
  ownerId: string,
  onProgress?: (statusText: string) => void
): Promise<{ totalInDrive: number; addedCount: number; lastSyncedAt: string }> {
  onProgress?.('Checking Google Drive folder for new files...');
  const driveResult = await fetchDriveFolderImages(event.driveFolderId, (loaded) => {
    onProgress?.(`Scanned ${loaded.toLocaleString('en-IN')} photos in Google Drive...`);
  });

  onProgress?.('Comparing against existing gallery photos...');
  const existingPhotos = await fetchEventPhotos(ownerId, event.id, 10000);
  const existingFileIds = new Set(existingPhotos.map((p) => p.driveFileId));

  const newFiles = driveResult.files.filter((file) => !existingFileIds.has(file.id));

  if (newFiles.length > 0) {
    onProgress?.(`Adding ${newFiles.length.toLocaleString('en-IN')} new photos to Firestore...`);
    await savePhotosInBatches(event.id, ownerId, newFiles, (saved, total) => {
      onProgress?.(
        `Saved ${saved.toLocaleString('en-IN')} of ${total.toLocaleString('en-IN')} new photos...`
      );
    });
  }

  const lastSyncedAt = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    photoCount: driveResult.files.length,
    lastSyncedAt: lastSyncedAt.slice(0, 40),
  };
  if (!event.coverUrl && driveResult.files[0]) {
    updatePayload.coverUrl = getDriveThumbnailUrl(driveResult.files[0].id, 800);
  }

  try {
    await updateDoc(doc(db, 'events', event.id), updatePayload);
    await setDoc(
      doc(db, 'publicEvents', event.slug.slice(0, 120)),
      {
        id: event.slug.slice(0, 120),
        eventId: event.id,
        ownerId: event.ownerId,
        slug: event.slug.slice(0, 120),
        title: event.title.slice(0, 160),
        coupleNames: (event.coupleNames || event.title).slice(0, 160),
        studioName: 'FaceFolio Studio',
        city: (event.city || 'India').slice(0, 80),
        date: event.date.slice(0, 40),
        ...(updatePayload.coverUrl || event.coverUrl
          ? { coverUrl: String(updatePayload.coverUrl || event.coverUrl).slice(0, 500) }
          : {}),
        status: event.status,
        paymentLocked: event.paymentLocked,
        watermark: event.watermark,
        ...(event.faceDeleteDate ? { faceDeleteDate: event.faceDeleteDate.slice(0, 40) } : {}),
        photoCount: driveResult.files.length,
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${event.id}`);
  }

  return {
    totalInDrive: driveResult.files.length,
    addedCount: newFiles.length,
    lastSyncedAt,
  };
}

function buildPublicEventProjection(
  event: WeddingEvent,
  overrides: Partial<{
    status: 'draft' | 'live';
    watermark: boolean;
    paymentLocked: boolean;
    faceDeleteDate: string;
    guestConsentText: string;
  }>,
  studioName?: string
): Record<string, unknown> {
  const slugKey = event.slug.slice(0, 120);
  const nextStatus = overrides.status ?? event.status;
  const nextWatermark = overrides.watermark ?? event.watermark;
  const nextPaymentLocked = overrides.paymentLocked ?? event.paymentLocked;
  const nextDeleteDate = (overrides.faceDeleteDate ?? event.faceDeleteDate ?? '').trim();
  const nextConsentText = (overrides.guestConsentText ?? event.guestConsentText ?? '').trim();

  const docData: Record<string, unknown> = {
    id: slugKey,
    eventId: event.id,
    ownerId: event.ownerId,
    slug: slugKey,
    title: event.title.slice(0, 160),
    coupleNames: (event.coupleNames || event.title).slice(0, 160),
    studioName: (studioName || 'FaceFolio Studio').trim().slice(0, 160),
    city: (event.city || 'India').slice(0, 80),
    date: (event.date || new Date().toISOString().slice(0, 10)).slice(0, 40),
    status: nextStatus,
    paymentLocked: Boolean(nextPaymentLocked),
    watermark: Boolean(nextWatermark),
    albumLimit: Math.min(5000, Math.max(0, Math.round(Number(event.albumLimit) || 80))),
    extraPhotoPrice: Math.max(0, Number(event.extraPhotoPrice) || 0),
    totalAmount: Math.max(0, Number(event.totalAmount) || 0),
    paidAmount: Math.max(0, Number(event.paidAmount) || 0),
    selectionLocked: Boolean(event.selectionLocked),
    rawUnlocked: Boolean(event.rawUnlocked),
    contractSigned: Boolean(event.contractSigned),
    photoCount: Math.max(0, Math.round(event.photoCount || 0)),
  };

  if (event.coverUrl) {
    docData.coverUrl = event.coverUrl.slice(0, 500);
  }
  if (nextDeleteDate) {
    docData.faceDeleteDate = nextDeleteDate.slice(0, 40);
  }
  if (nextConsentText) {
    docData.guestConsentText = nextConsentText.slice(0, 500);
  }
  if (event.selectionDeadline) {
    docData.selectionDeadline = event.selectionDeadline.slice(0, 40);
  }
  if (event.contractSignedAt) {
    docData.contractSignedAt = event.contractSignedAt.slice(0, 40);
  }

  return docData;
}

export async function updateEventPublishStatus(
  event: WeddingEvent,
  nextStatus: 'draft' | 'live',
  studioName?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'events', event.id), { status: nextStatus });
    await setDoc(
      doc(db, 'publicEvents', event.slug.slice(0, 120)),
      buildPublicEventProjection(event, { status: nextStatus }, studioName),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${event.id}`);
  }
}

export async function updateEventPublishSettings(
  event: WeddingEvent,
  settings: {
    watermark: boolean;
    paymentLocked: boolean;
    faceDeleteDate: string;
    guestConsentText: string;
  },
  studioName?: string
): Promise<void> {
  const cleanDeleteDate = settings.faceDeleteDate.trim().slice(0, 40);
  const cleanConsentText = settings.guestConsentText.trim().slice(0, 500);

  try {
    await updateDoc(doc(db, 'events', event.id), {
      watermark: Boolean(settings.watermark),
      paymentLocked: Boolean(settings.paymentLocked),
      faceDeleteDate: cleanDeleteDate,
      guestConsentText: cleanConsentText,
    });
    await setDoc(
      doc(db, 'publicEvents', event.slug.slice(0, 120)),
      buildPublicEventProjection(
        event,
        {
          watermark: settings.watermark,
          paymentLocked: settings.paymentLocked,
          faceDeleteDate: cleanDeleteDate,
          guestConsentText: cleanConsentText,
        },
        studioName
      ),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${event.id}`);
  }
}

export async function fetchEventPublishStats(
  ownerId: string,
  eventId: string
): Promise<{ guestsScanned: number; photosMatched: number; downloads: number }> {
  try {
    const searchesQ = query(
      collection(db, 'guestSearches'),
      where('ownerId', '==', ownerId),
      where('eventId', '==', eventId),
      limit(500)
    );
    const downloadsQ = query(
      collection(db, 'guestDownloads'),
      where('ownerId', '==', ownerId),
      where('eventId', '==', eventId),
      limit(500)
    );

    const [searchesSnap, downloadsSnap] = await Promise.all([
      getDocs(searchesQ),
      getDocs(downloadsQ),
    ]);

    let photosMatched = 0;
    searchesSnap.forEach((d) => {
      const count = d.data().matchedCount;
      if (typeof count === 'number') photosMatched += count;
    });

    let downloads = 0;
    downloadsSnap.forEach((d) => {
      const count = d.data().count;
      if (typeof count === 'number') downloads += count;
    });

    return {
      guestsScanned: searchesSnap.size,
      photosMatched,
      downloads,
    };
  } catch {
    return { guestsScanned: 0, photosMatched: 0, downloads: 0 };
  }
}

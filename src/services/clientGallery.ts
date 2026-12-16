import confetti from 'canvas-confetti';
import { jsPDF } from 'jspdf';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MOCK_EVENTS, MOCK_PHOTOS } from '../data/mockData';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import { PhotoRecord, SelectionRecord } from '../types';

export interface ClientEventData {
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
  albumLimit: number;
  extraPhotoPrice: number;
  totalAmount: number;
  paidAmount: number;
  selectionLocked: boolean;
  selectionDeadline: string;
  rawUnlocked: boolean;
  contractSigned: boolean;
  contractSignedAt: string;
  photoCount: number;
  isDemo: boolean;
}

export const RAW_FILES_ADDON_PRICE_INR = 4999;

function sanitizeIdPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function defaultSelectionDeadline(): string {
  const target = new Date();
  target.setDate(target.getDate() + 14);
  return target.toISOString().slice(0, 10);
}

export function formatDeadlineDisplay(isoOrText: string): {
  label: string;
  daysLeft: number | null;
} {
  if (!isoOrText) {
    const fallback = defaultSelectionDeadline();
    return { label: fallback, daysLeft: 14 };
  }
  const parsed = Date.parse(isoOrText);
  if (Number.isNaN(parsed)) {
    return { label: isoOrText, daysLeft: null };
  }
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((parsed - now.getTime()) / (1000 * 60 * 60 * 24));
  const formatted = new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return { label: formatted, daysLeft: diffDays };
}

export function triggerCelebrationConfetti(): void {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  const colors = ['#5B5BD6', '#8B87F0', '#C9A66B', '#F6E3E0', '#4CAF7D'];
  confetti({
    particleCount: 70,
    spread: 68,
    origin: { y: 0.62 },
    colors,
  });
  setTimeout(() => {
    confetti({
      particleCount: 45,
      angle: 60,
      spread: 55,
      origin: { x: 0.12, y: 0.65 },
      colors,
    });
    confetti({
      particleCount: 45,
      angle: 120,
      spread: 55,
      origin: { x: 0.88, y: 0.65 },
      colors,
    });
  }, 180);
}

export async function fetchClientEventBySlug(
  slug: string
): Promise<ClientEventData | null> {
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
          data.status === 'delivered' ||
          data.status === 'scanning' ||
          data.status === 'draft'
            ? data.status
            : 'live',
        paymentLocked: Boolean(data.paymentLocked),
        watermark: Boolean(data.watermark),
        albumLimit:
          typeof data.albumLimit === 'number' && data.albumLimit > 0
            ? data.albumLimit
            : 250,
        extraPhotoPrice:
          typeof data.extraPhotoPrice === 'number' ? data.extraPhotoPrice : 150,
        totalAmount:
          typeof data.totalAmount === 'number' ? data.totalAmount : 0,
        paidAmount: typeof data.paidAmount === 'number' ? data.paidAmount : 0,
        selectionLocked: Boolean(data.selectionLocked),
        selectionDeadline: data.selectionDeadline
          ? String(data.selectionDeadline)
          : defaultSelectionDeadline(),
        rawUnlocked: Boolean(data.rawUnlocked),
        contractSigned: Boolean(data.contractSigned),
        contractSignedAt: data.contractSignedAt
          ? String(data.contractSignedAt)
          : '',
        photoCount: typeof data.photoCount === 'number' ? data.photoCount : 0,
        isDemo: false,
      };
    }
  } catch {
    // Fall back to sample dataset if slug matches a demo wedding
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
      albumLimit: mock.albumLimit,
      extraPhotoPrice: mock.extraPhotoPrice ?? 150,
      totalAmount: mock.totalAmount,
      paidAmount: mock.paidAmount,
      selectionLocked: Boolean(mock.selectionLocked),
      selectionDeadline: mock.selectionDeadline || defaultSelectionDeadline(),
      rawUnlocked: Boolean(mock.rawUnlocked),
      contractSigned: mock.slug === 'neha-vikram-haldi' || Boolean(mock.contractSigned),
      contractSignedAt:
        mock.slug === 'neha-vikram-haldi'
          ? '2026-10-12T11:20:00.000Z'
          : mock.contractSignedAt || '',
      photoCount: mock.photoCount,
      isDemo: true,
    };
  }

  return null;
}

export async function fetchClientPhotosAndSelections(
  event: ClientEventData
): Promise<{
  photos: PhotoRecord[];
  selections: Record<string, SelectionRecord>;
}> {
  if (event.isDemo) {
    const seeded: Record<string, SelectionRecord> = {
      'photo-1': {
        id: `${event.eventId}_photo-1`,
        eventId: event.eventId,
        photoId: 'photo-1',
        favorite: true,
        comment: 'Full-bleed opening spread — keep warm sunset tone.',
      },
      'photo-2': {
        id: `${event.eventId}_photo-2`,
        eventId: event.eventId,
        photoId: 'photo-2',
        favorite: true,
        comment: 'Print on textured linen page for parents copy too.',
      },
      'photo-4': {
        id: `${event.eventId}_photo-4`,
        eventId: event.eventId,
        photoId: 'photo-4',
        favorite: true,
        comment: '',
      },
    };
    return { photos: MOCK_PHOTOS, selections: seeded };
  }

  try {
    const photosQ = query(
      collection(db, 'photos'),
      where('eventId', '==', event.eventId),
      limit(10000)
    );
    const selectionsQ = query(
      collection(db, 'selections'),
      where('eventId', '==', event.eventId),
      limit(5000)
    );

    const [photosSnap, selectionsSnap] = await Promise.all([
      getDocs(photosQ),
      getDocs(selectionsQ),
    ]);

    const ceremonies: PhotoRecord['ceremony'][] = [
      'Wedding',
      'Haldi',
      'Sangeet',
      'Baraat',
      'Reception',
    ];

    const photos: PhotoRecord[] = photosSnap.docs.map((d, idx) => {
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
        ceremony: ceremonies[idx % ceremonies.length],
        aspectClass: idx % 3 === 1 ? 'aspect-[2/3]' : 'aspect-[4/5]',
        alt: filename,
        filename,
      };
    });

    const selections: Record<string, SelectionRecord> = {};
    selectionsSnap.docs.forEach((d) => {
      const data = d.data();
      const photoId = String(data.photoId || '');
      if (!photoId) return;
      selections[photoId] = {
        id: String(data.id || d.id),
        eventId: String(data.eventId || event.eventId),
        photoId,
        favorite: Boolean(data.favorite),
        comment: data.comment ? String(data.comment) : '',
      };
    });

    return { photos, selections };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'photos');
  }
}

export async function upsertClientSelection(params: {
  event: ClientEventData;
  photoId: string;
  favorite: boolean;
  comment: string;
}): Promise<SelectionRecord> {
  const { event, photoId, favorite, comment } = params;
  const selectionId = `${sanitizeIdPart(event.eventId)}_${sanitizeIdPart(
    photoId
  )}`.slice(0, 128);
  const cleanComment = comment.trim().slice(0, 500);

  if (!event.isDemo) {
    try {
      await setDoc(doc(db, 'selections', selectionId), {
        id: selectionId,
        eventId: event.eventId,
        ownerId: event.ownerId,
        photoId,
        favorite: Boolean(favorite),
        comment: cleanComment,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `selections/${selectionId}`
      );
    }
  }

  return {
    id: selectionId,
    eventId: event.eventId,
    photoId,
    favorite: Boolean(favorite),
    comment: cleanComment,
  };
}

export async function lockClientFinalSelection(
  event: ClientEventData
): Promise<void> {
  if (event.isDemo) return;
  try {
    await updateDoc(doc(db, 'events', event.eventId), {
      selectionLocked: true,
    });
    await updateDoc(doc(db, 'publicEvents', event.slug.slice(0, 120)), {
      selectionLocked: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${event.eventId}`);
  }
}

export async function settleClientBalance(
  event: ClientEventData
): Promise<{ paidAmount: number }> {
  const nextPaidAmount = Math.max(event.totalAmount, event.paidAmount);
  if (!event.isDemo) {
    try {
      await updateDoc(doc(db, 'events', event.eventId), {
        paidAmount: nextPaidAmount,
        paymentLocked: false,
        watermark: false,
      });
      await updateDoc(doc(db, 'publicEvents', event.slug.slice(0, 120)), {
        paidAmount: nextPaidAmount,
        paymentLocked: false,
        watermark: false,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `events/${event.eventId}`
      );
    }
  }
  return { paidAmount: nextPaidAmount };
}

export async function unlockClientRawFiles(
  event: ClientEventData
): Promise<void> {
  if (event.isDemo) return;
  try {
    await updateDoc(doc(db, 'events', event.eventId), {
      rawUnlocked: true,
    });
    await updateDoc(doc(db, 'publicEvents', event.slug.slice(0, 120)), {
      rawUnlocked: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${event.eventId}`);
  }
}

export async function signClientContractAndAdvance(
  event: ClientEventData,
  advanceAmount: number
): Promise<{ contractSignedAt: string; paidAmount: number }> {
  const contractSignedAt = new Date().toISOString().slice(0, 40);
  const nextPaidAmount = Math.max(
    event.paidAmount,
    event.paidAmount + Math.max(0, Math.round(advanceAmount))
  );

  if (!event.isDemo) {
    try {
      await updateDoc(doc(db, 'events', event.eventId), {
        contractSigned: true,
        contractSignedAt,
        paidAmount: nextPaidAmount,
      });
      await updateDoc(doc(db, 'publicEvents', event.slug.slice(0, 120)), {
        contractSigned: true,
        contractSignedAt,
        paidAmount: nextPaidAmount,
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `events/${event.eventId}`
      );
    }
  }

  return { contractSignedAt, paidAmount: nextPaidAmount };
}

function formatInrPlain(amount: number): string {
  return `INR ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount))}`;
}

export function downloadGstInvoicePdf(event: ClientEventData): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const total = Math.max(0, event.totalAmount);
  const taxableValue = Math.round(total / 1.18);
  const gstTotal = total - taxableValue;
  const cgst = Math.round(gstTotal / 2);
  const sgst = gstTotal - cgst;
  const due = Math.max(0, total - event.paidAmount);
  const invoiceNo = `FF-${event.slug.slice(0, 6).toUpperCase()}-2026`;

  // Ivory header band
  pdf.setFillColor(251, 249, 246);
  pdf.rect(0, 0, 210, 48, 'F');

  pdf.setTextColor(91, 91, 214);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text('TAX INVOICE (SAC 998386)', 18, 18);

  pdf.setTextColor(42, 39, 51);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.text(event.studioName, 18, 28);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(107, 102, 114);
  pdf.text(`Curated Photography & Album Studio • ${event.city}`, 18, 35);
  pdf.text(`Invoice No: ${invoiceNo}`, 192, 22, { align: 'right' });
  pdf.text(
    `Issued: ${new Date().toLocaleDateString('en-IN')}`,
    192,
    29,
    { align: 'right' }
  );
  pdf.text(
    due === 0 ? 'Status: PAID IN FULL' : 'Status: BALANCE DUE',
    192,
    36,
    { align: 'right' }
  );

  // Divider
  pdf.setDrawColor(234, 229, 223);
  pdf.line(18, 52, 192, 52);

  // Bill To
  pdf.setTextColor(107, 102, 114);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('BILLED TO', 18, 63);

  pdf.setTextColor(42, 39, 51);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text(event.coupleNames || event.title, 18, 70);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(107, 102, 114);
  pdf.text(`Event: ${event.title}`, 18, 77);
  pdf.text(`Event Date & City: ${event.date} • ${event.city}`, 18, 83);

  // Line Items Table Header
  pdf.setFillColor(243, 239, 234);
  pdf.rect(18, 96, 174, 10, 'F');
  pdf.setTextColor(42, 39, 51);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('DESCRIPTION', 22, 102.5);
  pdf.text('AMOUNT', 188, 102.5, { align: 'right' });

  // Line items
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.text(
    `Wedding Coverage, 4K Cloud Gallery & ${event.albumLimit}-Photo Album Package`,
    22,
    116
  );
  pdf.text(formatInrPlain(taxableValue), 188, 116, { align: 'right' });

  pdf.setTextColor(107, 102, 114);
  pdf.text('CGST @ 9%', 22, 126);
  pdf.text(formatInrPlain(cgst), 188, 126, { align: 'right' });
  pdf.text('SGST @ 9%', 22, 134);
  pdf.text(formatInrPlain(sgst), 188, 134, { align: 'right' });

  if (event.rawUnlocked) {
    pdf.text('14-bit RAW Uncompressed Archive Add-on (Unlocked)', 22, 142);
    pdf.text(formatInrPlain(RAW_FILES_ADDON_PRICE_INR), 188, 142, {
      align: 'right',
    });
  }

  pdf.line(18, 152, 192, 152);

  // Totals
  pdf.setTextColor(42, 39, 51);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('Package Total (incl. 18% GST)', 22, 162);
  pdf.text(formatInrPlain(total), 188, 162, { align: 'right' });

  pdf.setTextColor(76, 175, 125);
  pdf.text('Amount Paid', 22, 171);
  pdf.text(formatInrPlain(event.paidAmount), 188, 171, { align: 'right' });

  pdf.setTextColor(due === 0 ? 76 : 91, due === 0 ? 175 : 91, due === 0 ? 125 : 214);
  pdf.setFontSize(13);
  pdf.text('Balance Due', 22, 182);
  pdf.text(formatInrPlain(due), 188, 182, { align: 'right' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(107, 102, 114);
  pdf.text(
    'UPI / Razorpay Settlements • Generated by FaceFolio Client Portal',
    105,
    275,
    { align: 'center' }
  );

  pdf.save(`${event.slug}-gst-invoice.pdf`);
}

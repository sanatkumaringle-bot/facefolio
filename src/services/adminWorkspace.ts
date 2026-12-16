import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  MOCK_ADMIN_STUDIOS,
  MOCK_COMPLIANCE_LOGS,
  MOCK_EVENTS,
  MOCK_SUPPORT_TICKETS,
} from '../data/mockData';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  AdminCouponRecord,
  AdminGrantRecord,
  AdminPaymentRecord,
  AdminPlanConfig,
  AdminStudioRecord,
  ComplianceNotice,
  GuestSearch,
  PlatformConfigRecord,
  SupportTicket,
  UserPlan,
  WeddingEvent,
} from '../types';

function makeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}_${raw}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

// ---------- SEEDED FALLBACK DATA (merged with live Firestore records) ----------

export const DEFAULT_ADMIN_PAYMENTS: AdminPaymentRecord[] = [
  {
    id: 'TXN_RZP_90412',
    studioName: 'Atelier Aarav Photography',
    email: 'aarav@atelieraarav.in',
    plan: 'studio',
    amountInr: 1999,
    method: 'HDFC UPI AutoPay',
    status: 'captured',
    createdAt: '2026-12-15',
  },
  {
    id: 'TXN_RZP_90408',
    studioName: 'Rao Heritage Frames',
    email: 'vikram@raoframes.in',
    plan: 'studio',
    amountInr: 1999,
    method: 'ICICI Corporate Card',
    status: 'captured',
    createdAt: '2026-12-14',
  },
  {
    id: 'TXN_RZP_90399',
    studioName: 'Deccan Candid Co.',
    email: 'hello@deccancandid.in',
    plan: 'pro',
    amountInr: 799,
    method: 'GPay UPI Mandate',
    status: 'failed',
    failureReason: 'UPI mandate daily bank cap exceeded (NPCI U30)',
    createdAt: '2026-12-13',
  },
  {
    id: 'TXN_RZP_90392',
    studioName: 'Kochi Light Collective',
    email: 'meera@kochilight.in',
    plan: 'pro',
    amountInr: 799,
    method: 'PhonePe UPI',
    status: 'captured',
    createdAt: '2026-12-12',
  },
  {
    id: 'TXN_RZP_90381',
    studioName: 'Royal Udaipur Lens',
    email: 'kiran@udaipurlens.in',
    plan: 'per_event',
    amountInr: 299,
    method: 'Paytm UPI',
    status: 'refunded',
    failureReason: 'Duplicate event pass purchase — refunded to source UPI',
    createdAt: '2026-12-10',
  },
  {
    id: 'TXN_RZP_90377',
    studioName: 'Sahyadri Wedding Films',
    email: 'rohit@sahyadrifilms.in',
    plan: 'pro',
    amountInr: 799,
    method: 'NetBanking SBI',
    status: 'failed',
    failureReason: '3DS OTP timeout during bank redirect',
    createdAt: '2026-12-09',
  },
];

export const DEFAULT_ADMIN_COUPONS: AdminCouponRecord[] = [
  {
    id: 'CPN_SHAADI20',
    code: 'SHAADI20',
    discountPercent: 20,
    maxUses: 250,
    usedCount: 94,
    validUntil: '2027-02-28',
    active: true,
  },
  {
    id: 'CPN_MUHURAT299',
    code: 'MUHURAT50',
    discountPercent: 50,
    maxUses: 100,
    usedCount: 62,
    validUntil: '2026-12-31',
    active: true,
  },
  {
    id: 'CPN_JAIPUR15',
    code: 'JAIPUR15',
    discountPercent: 15,
    maxUses: 150,
    usedCount: 150,
    validUntil: '2026-11-30',
    active: false,
  },
];

export const DEFAULT_ADMIN_SUPPORT: SupportTicket[] = [
  ...MOCK_SUPPORT_TICKETS.map((t) => ({
    ...t,
    category: 'support' as const,
    eventSlug: '',
    reporterContact: '',
    photoRef: '',
  })),
  {
    id: 'RPT-712',
    category: 'wrong_photo',
    studioName: 'Atelier Aarav Photography',
    eventSlug: 'sharma-wedding',
    reporterContact: '+91 98221 44109',
    photoRef: 'IMG_4025.jpg',
    subject: 'Guest reported wrong person matched in Haldi candid cluster',
    priority: 'high',
    status: 'open',
    updatedAt: '12 mins ago',
  },
  {
    id: 'RPT-709',
    category: 'takedown',
    studioName: 'Deccan Candid Co.',
    eventSlug: 'meera-kabir-sangeet',
    reporterContact: 'anita.desai@gmail.com',
    photoRef: 'IMG_4031.jpg',
    subject: 'DPDP privacy takedown request for minor guest photo in Sangeet gallery',
    priority: 'high',
    status: 'investigating',
    updatedAt: '44 mins ago',
  },
];

export const DEFAULT_ADMIN_COMPLIANCE: ComplianceNotice[] = [
  ...MOCK_COMPLIANCE_LOGS.map((l) => ({
    ...l,
    kind: 'purge_schedule' as const,
    subjectContact: 'Auto-Purge Daemon',
    actorEmail: 'dpdp-scheduler@facefolio.in',
  })),
  {
    id: 'DEL-304',
    kind: 'deletion_request',
    eventTitle: 'Priya & Rohan — Sharma Wedding',
    subjectContact: '+91 98221 44109',
    actorEmail: 'guest-portal@facefolio.in',
    action: 'Guest requested immediate erasure of WhatsApp OTP & match log under DPDP Sec. 12',
    scheduledDate: '2026-12-17',
    status: 'pending',
  },
  {
    id: 'AUD-518',
    kind: 'audit',
    eventTitle: 'Meera & Kabir — Sangeet Night',
    subjectContact: 'meera.host@mumbai.in',
    actorEmail: 'sanatkumaringle@gmail.com',
    action: 'Verified 90-day biometric retention policy & guest consent banner checksum',
    scheduledDate: '2026-12-15',
    status: 'completed',
  },
];

export const DEFAULT_PLAN_CATALOG: AdminPlanConfig[] = [
  {
    id: 'free',
    name: 'Free',
    priceInr: 0,
    cycle: 'month',
    eventsLimitLabel: '2 active events',
    photosLimitLabel: '500 photos',
    active: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    priceInr: 799,
    cycle: 'month',
    eventsLimitLabel: '15 active events',
    photosLimitLabel: '25,000 photos',
    active: true,
  },
  {
    id: 'studio',
    name: 'Studio',
    priceInr: 1999,
    cycle: 'month',
    eventsLimitLabel: 'Unlimited events',
    photosLimitLabel: '1,50,000 photos',
    active: true,
  },
  {
    id: 'per_event',
    name: 'Per-event',
    priceInr: 299,
    cycle: 'event',
    eventsLimitLabel: '1 wedding pass',
    photosLimitLabel: '10,000 photos',
    active: true,
  },
];

export const DEFAULT_PLATFORM_CONFIG: PlatformConfigRecord = {
  id: 'global',
  gstRate: 18,
  defaultRetentionDays: 90,
  featureFlags: {
    aiSelfieSearch: true,
    whatsappOtpLive: false,
    rawUpsellCheckout: true,
    publicPortfolios: true,
    autoDpdpPurge: true,
  },
  planCatalog: DEFAULT_PLAN_CATALOG,
  templates: {
    guestConsentText:
      'Your selfie is processed locally to match your wedding photos and is discarded immediately after matching under India DPDP Act guidelines.',
    whatsappOtpTemplate:
      'Namaste! Your FaceFolio OTP is {{OTP}} to view photos from {{EVENT_TITLE}}. Valid for 10 minutes.',
    takedownConfirmationText:
      'Your photo removal / biometric erasure request ({{TICKET_ID}}) has been verified and completed under DPDP Act compliance.',
  },
  updatedAt: '2026-12-16',
};

// ---------- OVERVIEW & DIRECTORY FETCHERS ----------

export async function fetchAllAdminStudios(): Promise<AdminStudioRecord[]> {
  const sampleStudios: AdminStudioRecord[] = MOCK_ADMIN_STUDIOS.map((s) => ({
    ...s,
    source: 'sample',
  }));

  try {
    const [usersSnap, eventsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'events'), limit(200))),
    ]);

    const eventsByOwner = new Map<string, { count: number; gmv: number }>();
    eventsSnap.docs.forEach((d) => {
      const data = d.data();
      const oid = String(data.ownerId || '');
      if (!oid) return;
      const cur = eventsByOwner.get(oid) || { count: 0, gmv: 0 };
      eventsByOwner.set(oid, {
        count: cur.count + 1,
        gmv: cur.gmv + (typeof data.paidAmount === 'number' ? data.paidAmount : 0),
      });
    });

    const liveStudios: AdminStudioRecord[] = usersSnap.docs.map((d) => {
      const data = d.data();
      const uid = String(data.id || d.id);
      const stats = eventsByOwner.get(uid) || { count: 0, gmv: 0 };
      const status =
        data.status === 'suspended' || data.status === 'pending_kyc'
          ? data.status
          : 'active';
      const plan = (data.plan || 'free') as UserPlan;
      return {
        id: uid,
        studioName: String(data.studioName || 'FaceFolio Studio'),
        ownerName: String(data.name || 'Photographer'),
        city: data.city ? String(data.city) : 'India',
        email: String(data.email || ''),
        plan,
        eventsCount: stats.count,
        gmvInr: stats.gmv,
        status,
        source: 'firestore',
      };
    });

    // Combine live Firestore users with curated sample studios (deduplicating by email)
    const liveEmails = new Set(liveStudios.map((s) => s.email.toLowerCase()));
    const combined = [
      ...liveStudios,
      ...sampleStudios.filter((s) => !liveEmails.has(s.email.toLowerCase())),
    ];
    return combined;
  } catch {
    return sampleStudios;
  }
}

export async function updateAdminUserModeration(
  studio: AdminStudioRecord,
  updates: { status?: 'active' | 'suspended' | 'pending_kyc'; plan?: UserPlan }
): Promise<void> {
  if (studio.source !== 'firestore') return;
  try {
    await updateDoc(doc(db, 'users', studio.id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${studio.id}`);
  }
}

export async function fetchAllAdminEvents(): Promise<WeddingEvent[]> {
  try {
    const snap = await getDocs(query(collection(db, 'events'), limit(200)));
    const liveEvents: WeddingEvent[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || ''),
        title: String(data.title || 'Untitled Event'),
        slug: String(data.slug || d.id),
        coupleNames: String(data.coupleNames || ''),
        city: String(data.city || 'India'),
        date: String(data.date || ''),
        driveFolderId: String(data.driveFolderId || ''),
        driveLink: String(data.driveLink || ''),
        status:
          data.status === 'scanning' || data.status === 'live' || data.status === 'delivered'
            ? data.status
            : 'draft',
        coverUrl: String(data.coverUrl || MOCK_EVENTS[0].coverUrl),
        totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
        paidAmount: typeof data.paidAmount === 'number' ? data.paidAmount : 0,
        paymentLocked: Boolean(data.paymentLocked),
        albumLimit: typeof data.albumLimit === 'number' ? data.albumLimit : 60,
        watermark: Boolean(data.watermark),
        faceDeleteDate: String(data.faceDeleteDate || '2027-03-01'),
        abuseFlag:
          data.abuseFlag === 'under_review' ||
          data.abuseFlag === 'flagged' ||
          data.abuseFlag === 'cleared'
            ? data.abuseFlag
            : 'none',
        abuseReason: data.abuseReason ? String(data.abuseReason) : '',
        createdAt: new Date().toISOString(),
        photoCount: typeof data.photoCount === 'number' ? data.photoCount : 0,
        guestsScanned: 0,
        downloadsCount: 0,
        scanProgressPercent: data.status === 'live' ? 100 : 50,
      };
    });

    const liveIds = new Set(liveEvents.map((e) => e.id));
    const sampleWithFlags = MOCK_EVENTS.map((e, idx) => ({
      ...e,
      abuseFlag: (idx === 1 ? 'under_review' : 'none') as WeddingEvent['abuseFlag'],
      abuseReason:
        idx === 1 ? 'Automated check: 1 guest takedown ticket open' : '',
    }));

    return [
      ...liveEvents,
      ...sampleWithFlags.filter((e) => !liveIds.has(e.id)),
    ];
  } catch {
    return MOCK_EVENTS.map((e, idx) => ({
      ...e,
      abuseFlag: (idx === 1 ? 'under_review' : 'none') as WeddingEvent['abuseFlag'],
      abuseReason:
        idx === 1 ? 'Automated check: 1 guest takedown ticket open' : '',
    }));
  }
}

export async function updateEventAbuseAndStatus(
  eventId: string,
  updates: {
    status?: WeddingEvent['status'];
    abuseFlag?: WeddingEvent['abuseFlag'];
    abuseReason?: string;
  }
): Promise<void> {
  if (eventId.startsWith('evt-')) return;
  try {
    await updateDoc(doc(db, 'events', eventId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function fetchAllGuestSearchesForCompliance(): Promise<GuestSearch[]> {
  const sampleLogs: GuestSearch[] = [
    {
      id: 'gs-1',
      eventId: 'evt-sharma-wedding',
      whatsapp: '+91 98204 •••08',
      consent: true,
      matchedCount: 48,
      createdAt: '2026-12-16 09:42 IST',
    },
    {
      id: 'gs-2',
      eventId: 'evt-sharma-wedding',
      whatsapp: '+91 98112 •••91',
      consent: true,
      matchedCount: 19,
      createdAt: '2026-12-16 09:18 IST',
    },
    {
      id: 'gs-3',
      eventId: 'evt-meera-kabir',
      whatsapp: '+91 97650 •••14',
      consent: true,
      matchedCount: 31,
      createdAt: '2026-12-15 21:14 IST',
    },
  ];

  try {
    const snap = await getDocs(query(collection(db, 'guestSearches'), limit(100)));
    if (snap.empty) return sampleLogs;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        eventId: String(data.eventId || ''),
        whatsapp: String(data.whatsapp || '+91 98••• ••••'),
        consent: Boolean(data.consent),
        matchedCount: typeof data.matchedCount === 'number' ? data.matchedCount : 0,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
    });
  } catch {
    return sampleLogs;
  }
}

// ---------- PAYMENTS & COUPONS ----------

export async function fetchAdminPayments(): Promise<AdminPaymentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminPayments'), limit(100)));
    if (snap.empty) return DEFAULT_ADMIN_PAYMENTS;
    const rows = snap.docs.map((d) => d.data() as AdminPaymentRecord);
    const ids = new Set(rows.map((r) => r.id));
    return [...rows, ...DEFAULT_ADMIN_PAYMENTS.filter((d) => !ids.has(d.id))];
  } catch {
    return DEFAULT_ADMIN_PAYMENTS;
  }
}

export async function updateAdminPaymentRecord(
  payment: AdminPaymentRecord
): Promise<void> {
  const cleanId = payment.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  try {
    await setDoc(
      doc(db, 'adminPayments', cleanId),
      {
        ...payment,
        id: cleanId,
        failureReason: (payment.failureReason || '').slice(0, 300),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminPayments/${cleanId}`);
  }
}

export async function fetchAdminCoupons(): Promise<AdminCouponRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminCoupons'), limit(100)));
    if (snap.empty) return DEFAULT_ADMIN_COUPONS;
    const rows = snap.docs.map((d) => d.data() as AdminCouponRecord);
    const ids = new Set(rows.map((r) => r.id));
    return [...rows, ...DEFAULT_ADMIN_COUPONS.filter((c) => !ids.has(c.id))];
  } catch {
    return DEFAULT_ADMIN_COUPONS;
  }
}

export async function saveAdminCoupon(
  coupon: Omit<AdminCouponRecord, 'id'> & { id?: string }
): Promise<AdminCouponRecord> {
  const cleanCode = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  const id = (coupon.id || `CPN_${cleanCode}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const payload: AdminCouponRecord = {
    id,
    code: cleanCode || 'FACEFOLIO10',
    discountPercent: Math.min(100, Math.max(1, Math.round(coupon.discountPercent))),
    maxUses: Math.min(100000, Math.max(1, Math.round(coupon.maxUses))),
    usedCount: Math.max(0, Math.round(coupon.usedCount || 0)),
    validUntil: (coupon.validUntil || '2027-03-31').slice(0, 40),
    active: Boolean(coupon.active),
  };

  try {
    await setDoc(doc(db, 'adminCoupons', id), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminCoupons/${id}`);
  }
  return payload;
}

// ---------- SUPPORT & TAKEDOWNS ----------

export async function fetchAdminSupportTickets(): Promise<SupportTicket[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminSupport'), limit(150)));
    if (snap.empty) return DEFAULT_ADMIN_SUPPORT;
    const rows = snap.docs.map((d) => d.data() as SupportTicket);
    const ids = new Set(rows.map((r) => r.id));
    return [...rows, ...DEFAULT_ADMIN_SUPPORT.filter((t) => !ids.has(t.id))];
  } catch {
    return DEFAULT_ADMIN_SUPPORT;
  }
}

export async function saveAdminSupportTicket(
  ticket: SupportTicket
): Promise<void> {
  const id = ticket.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const payload: SupportTicket = {
    id,
    category: ticket.category || 'support',
    studioName: ticket.studioName.slice(0, 160),
    eventSlug: (ticket.eventSlug || '').slice(0, 120),
    reporterContact: (ticket.reporterContact || '').slice(0, 120),
    photoRef: (ticket.photoRef || '').slice(0, 160),
    subject: ticket.subject.slice(0, 300),
    priority: ticket.priority,
    status: ticket.status,
    updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };

  try {
    await setDoc(doc(db, 'adminSupport', id), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminSupport/${id}`);
  }
}

// ---------- COMPLIANCE & AUDIT LOGS ----------

export async function fetchAdminComplianceLogs(): Promise<ComplianceNotice[]> {
  try {
    const snap = await getDocs(query(collection(db, 'adminCompliance'), limit(150)));
    if (snap.empty) return DEFAULT_ADMIN_COMPLIANCE;
    const rows = snap.docs.map((d) => d.data() as ComplianceNotice);
    const ids = new Set(rows.map((r) => r.id));
    return [...rows, ...DEFAULT_ADMIN_COMPLIANCE.filter((c) => !ids.has(c.id))];
  } catch {
    return DEFAULT_ADMIN_COMPLIANCE;
  }
}

export async function saveAdminComplianceLog(
  log: Omit<ComplianceNotice, 'id'> & { id?: string }
): Promise<ComplianceNotice> {
  const id = (log.id || makeId('CMP')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const payload: ComplianceNotice = {
    id,
    kind: log.kind || 'audit',
    eventTitle: log.eventTitle.slice(0, 160),
    subjectContact: (log.subjectContact || '').slice(0, 120),
    actorEmail: (log.actorEmail || 'sanatkumaringle@gmail.com').slice(0, 200),
    action: log.action.slice(0, 300),
    scheduledDate: log.scheduledDate.slice(0, 40),
    status: log.status,
  };

  try {
    await setDoc(doc(db, 'adminCompliance', id), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `adminCompliance/${id}`);
  }
  return payload;
}

// ---------- PLATFORM CONFIG & ADMIN ROLES ----------

export async function fetchPlatformConfig(): Promise<PlatformConfigRecord> {
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'global'));
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: 'global',
        gstRate: typeof data.gstRate === 'number' ? data.gstRate : 18,
        defaultRetentionDays:
          typeof data.defaultRetentionDays === 'number'
            ? data.defaultRetentionDays
            : 90,
        featureFlags: {
          ...DEFAULT_PLATFORM_CONFIG.featureFlags,
          ...(data.featureFlags || {}),
        },
        planCatalog: Array.isArray(data.planCatalog) && data.planCatalog.length > 0
          ? data.planCatalog
          : DEFAULT_PLAN_CATALOG,
        templates: {
          ...DEFAULT_PLATFORM_CONFIG.templates,
          ...(data.templates || {}),
        },
        updatedAt: String(data.updatedAt || '2026-12-16'),
      };
    }
  } catch {
    // Fall back to default platform config
  }
  return DEFAULT_PLATFORM_CONFIG;
}

export async function savePlatformConfig(
  config: PlatformConfigRecord
): Promise<PlatformConfigRecord> {
  const payload: PlatformConfigRecord = {
    id: 'global',
    gstRate: Math.min(40, Math.max(0, Number(config.gstRate) || 18)),
    defaultRetentionDays: Math.min(
      3650,
      Math.max(7, Math.round(config.defaultRetentionDays || 90))
    ),
    featureFlags: { ...config.featureFlags },
    planCatalog: config.planCatalog.slice(0, 10),
    templates: { ...config.templates },
    updatedAt: new Date().toISOString().slice(0, 10),
  };

  try {
    await setDoc(doc(db, 'platformConfig', 'global'), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platformConfig/global');
  }
  return payload;
}

export async function fetchAdminGrants(): Promise<AdminGrantRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        grantedAt:
          typeof data.grantedAt?.toDate === 'function'
            ? data.grantedAt.toDate().toISOString().slice(0, 10)
            : 'Active',
      };
    });
  } catch {
    return [];
  }
}

export async function grantAdminByUid(uid: string, email: string): Promise<void> {
  const cleanUid = uid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!cleanUid) throw new Error('Valid Firebase UID is required.');
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: email.trim().slice(0, 200),
      grantedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${cleanUid}`);
  }
}

export async function revokeAdminByUid(uid: string): Promise<void> {
  const cleanUid = uid.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  if (!cleanUid) return;
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${cleanUid}`);
  }
}

import { jsPDF } from 'jspdf';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  MOCK_EVENTS,
  MOCK_INVOICES,
  MOCK_LEADS,
  MOCK_PHOTOS,
  STITCH_IMAGES,
} from '../data/mockData';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  InvoiceRecord,
  LeadRecord,
  LeadStage,
  PortfolioPackage,
  StudioPortfolioRecord,
  StudioShootRecord,
  UserPlan,
} from '../types';

function makeId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return `${prefix}_${raw}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

export function slugifyStudioName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return cleaned || 'atelier-aarav';
}

// ---------- LEADS ----------

const DEFAULT_KANBAN_LEADS: LeadRecord[] = [
  {
    id: 'lead-k-1',
    ownerId: 'demo-studio',
    name: 'Ishita & Raghav Bansal',
    phone: '+91 98204 51209',
    city: 'Jaipur',
    eventType: 'Haldi, Sangeet & Pheras',
    budget: 260000,
    date: '2026-12-19',
    source: 'WhatsApp Referral',
    notes: 'Requested 2 candid photographers + drone for palace baraat.',
    stage: 'inquiry',
  },
  {
    id: 'lead-k-2',
    ownerId: 'demo-studio',
    name: 'Riya Kapoor & Arjun Nair',
    phone: '+91 98112 34091',
    city: 'Udaipur',
    eventType: '3-Day Palace Wedding',
    budget: 340000,
    date: '2026-12-26',
    source: 'Instagram Reels',
    notes: 'Sent PDF quote with 80-spread linen album option.',
    stage: 'quote_sent',
  },
  {
    id: 'lead-k-3',
    ownerId: 'demo-studio',
    name: 'Tanvi & Siddharth Deshpande',
    phone: '+91 97650 88214',
    city: 'Pune',
    eventType: 'Maharashtrian Wedding + Reception',
    budget: 185000,
    date: '2026-12-19',
    source: 'WedMeGood',
    notes: '₹55,000 booking advance received via GPay UPI.',
    stage: 'advance_paid',
  },
  {
    id: 'lead-k-4',
    ownerId: 'demo-studio',
    name: 'Meera Deshmukh & Kabir Malhotra',
    phone: '+91 98201 77432',
    city: 'Mumbai',
    eventType: 'Sangeet & Cocktail Night',
    budget: 145000,
    date: '2026-12-12',
    source: 'Portfolio Form',
    notes: 'Shoot wrapped at Taj Lands End; color grading 75% done.',
    stage: 'shoot_done',
  },
  {
    id: 'lead-k-5',
    ownerId: 'demo-studio',
    name: 'Neha & Vikram Singhania',
    phone: '+91 99280 41290',
    city: 'Jaipur',
    eventType: 'Royal Haldi & Baraat',
    budget: 240000,
    date: '2026-11-22',
    source: 'Instagram Reels',
    notes: '4K Drive & album spreads delivered; client shared 5-star testimonial.',
    stage: 'delivered',
  },
];

export function normalizeLeadStage(stage: string): LeadStage {
  if (stage === 'proposal') return 'quote_sent';
  if (stage === 'booked') return 'advance_paid';
  if (stage === 'lost') return 'inquiry';
  if (
    stage === 'inquiry' ||
    stage === 'quote_sent' ||
    stage === 'advance_paid' ||
    stage === 'shoot_done' ||
    stage === 'delivered'
  ) {
    return stage;
  }
  return 'inquiry';
}

export async function fetchStudioLeads(ownerId: string): Promise<LeadRecord[]> {
  if (!ownerId) return DEFAULT_KANBAN_LEADS;
  try {
    const q = query(
      collection(db, 'leads'),
      where('ownerId', '==', ownerId),
      limit(200)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_KANBAN_LEADS.map((l) => ({ ...l, ownerId }));
    }
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || ownerId),
        name: String(data.name || ''),
        phone: data.phone ? String(data.phone) : '+91 98204 11408',
        city: String(data.city || 'Mumbai'),
        eventType: String(data.eventType || 'Wedding'),
        budget: typeof data.budget === 'number' ? data.budget : 150000,
        date: String(data.date || ''),
        source: String(data.source || 'Direct'),
        notes: data.notes ? String(data.notes) : '',
        portfolioSlug: data.portfolioSlug ? String(data.portfolioSlug) : undefined,
        stage: normalizeLeadStage(String(data.stage || 'inquiry')),
      };
    });
  } catch {
    return DEFAULT_KANBAN_LEADS.length > 0 ? DEFAULT_KANBAN_LEADS : MOCK_LEADS;
  }
}

export async function saveStudioLead(
  ownerId: string,
  lead: Omit<LeadRecord, 'id' | 'ownerId'> & { id?: string }
): Promise<LeadRecord> {
  const id = (lead.id || makeId('lead')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const payload: LeadRecord = {
    id,
    ownerId,
    name: lead.name.trim().slice(0, 120),
    phone: (lead.phone || '+91 98204 11408').trim().slice(0, 24),
    city: (lead.city || 'Mumbai').trim().slice(0, 80),
    eventType: (lead.eventType || 'Wedding').trim().slice(0, 80),
    budget: Math.max(0, Number(lead.budget) || 0),
    date: (lead.date || new Date().toISOString().slice(0, 10)).trim().slice(0, 40),
    source: (lead.source || 'Direct').trim().slice(0, 80),
    notes: (lead.notes || '').trim().slice(0, 1000),
    stage: normalizeLeadStage(lead.stage),
  };

  if (ownerId) {
    try {
      await setDoc(doc(db, 'leads', id), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `leads/${id}`);
    }
  }
  return payload;
}

export async function updateLeadStageInFirestore(
  lead: LeadRecord,
  nextStage: LeadStage
): Promise<void> {
  const docId = lead.id;
  if (!lead.ownerId || lead.id.startsWith('lead-k-')) {
    return;
  }
  try {
    await updateDoc(doc(db, 'leads', docId), { stage: nextStage });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leads/${docId}`);
  }
}

export async function deleteStudioLead(leadId: string): Promise<void> {
  if (leadId.startsWith('lead-k-')) return;
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leads/${leadId}`);
  }
}

// ---------- INVOICES ----------

export async function fetchStudioInvoices(
  ownerId: string
): Promise<InvoiceRecord[]> {
  if (!ownerId) return MOCK_INVOICES;
  try {
    const q = query(
      collection(db, 'invoices'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return MOCK_INVOICES.map((inv) => ({
        ...inv,
        invoiceNumber: inv.id,
        isGst: inv.gst > 0,
        subtotal: inv.total - inv.gst,
        upiId: 'atelieraarav@okicici',
        clientPhone: '+91 98204 11408',
      }));
    }
    return snap.docs.map((d) => {
      const data = d.data();
      const total = typeof data.total === 'number' ? data.total : 0;
      const gst = typeof data.gst === 'number' ? data.gst : 0;
      return {
        id: String(data.id || d.id),
        invoiceNumber: data.invoiceNumber ? String(data.invoiceNumber) : String(data.id || d.id),
        ownerId: String(data.ownerId || ownerId),
        eventId: String(data.eventId || 'general'),
        eventTitle: String(data.eventTitle || 'Wedding Photography'),
        clientName: String(data.clientName || 'Client'),
        clientPhone: data.clientPhone ? String(data.clientPhone) : '+91 98204 11408',
        date: String(data.date || new Date().toISOString().slice(0, 10)),
        items: Array.isArray(data.items) ? data.items : [{ label: 'Photography Package', qty: 1, rate: total }],
        subtotal: typeof data.subtotal === 'number' ? data.subtotal : Math.max(0, total - gst),
        isGst: typeof data.isGst === 'boolean' ? data.isGst : gst > 0,
        gst,
        gstin: data.gstin ? String(data.gstin) : '',
        total,
        upiId: data.upiId ? String(data.upiId) : 'atelieraarav@okicici',
        upiMethod: String(data.upiMethod || 'UPI Collect'),
        notes: data.notes ? String(data.notes) : '',
        status:
          data.status === 'paid' ||
          data.status === 'sent' ||
          data.status === 'overdue'
            ? data.status
            : 'draft',
      };
    });
  } catch {
    return MOCK_INVOICES;
  }
}

export async function saveStudioInvoice(
  ownerId: string,
  invoice: Omit<InvoiceRecord, 'id' | 'ownerId'> & { id?: string }
): Promise<InvoiceRecord> {
  const id = (invoice.id || makeId('inv')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const eventId = (invoice.eventId || 'custom_event').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const payload: InvoiceRecord = {
    id,
    invoiceNumber: (invoice.invoiceNumber || `FF-${Date.now().toString().slice(-5)}`).slice(0, 60),
    ownerId,
    eventId,
    eventTitle: (invoice.eventTitle || 'Wedding Coverage').trim().slice(0, 160),
    clientName: (invoice.clientName || 'Client').trim().slice(0, 120),
    clientPhone: (invoice.clientPhone || '+91 98204 11408').trim().slice(0, 24),
    date: (invoice.date || new Date().toISOString().slice(0, 10)).trim().slice(0, 40),
    items: invoice.items.slice(0, 50).map((it) => ({
      label: String(it.label || 'Service').slice(0, 140),
      qty: Math.max(1, Number(it.qty) || 1),
      rate: Math.max(0, Number(it.rate) || 0),
    })),
    subtotal: Math.max(0, Number(invoice.subtotal) || 0),
    isGst: Boolean(invoice.isGst),
    gst: Math.max(0, Number(invoice.gst) || 0),
    gstin: (invoice.gstin || '').trim().slice(0, 24),
    total: Math.max(0, Number(invoice.total) || 0),
    upiId: (invoice.upiId || 'atelieraarav@okicici').trim().slice(0, 120),
    upiMethod: (invoice.upiMethod || 'UPI Payment Link').trim().slice(0, 80),
    notes: (invoice.notes || '').trim().slice(0, 500),
    status: invoice.status,
  };

  if (ownerId) {
    try {
      await setDoc(doc(db, 'invoices', id), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `invoices/${id}`);
    }
  }
  return payload;
}

export function buildUpiPaymentLink(params: {
  upiId: string;
  studioName: string;
  amount: number;
  note: string;
}): string {
  const qs = new URLSearchParams({
    pa: params.upiId || 'atelieraarav@okicici',
    pn: params.studioName || 'FaceFolio Studio',
    tn: params.note || 'Photography Invoice',
    am: String(Math.max(1, Math.round(params.amount))),
    cu: 'INR',
  });
  return `upi://pay?${qs.toString()}`;
}

export function exportStudioInvoicePdf(
  invoice: InvoiceRecord,
  studioName: string
): void {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isGst = invoice.isGst ?? invoice.gst > 0;
  const subtotal =
    typeof invoice.subtotal === 'number'
      ? invoice.subtotal
      : Math.max(0, invoice.total - invoice.gst);
  const cgst = isGst ? Math.round(invoice.gst / 2) : 0;
  const sgst = isGst ? invoice.gst - cgst : 0;
  const invNo = invoice.invoiceNumber || invoice.id;
  const fmt = (n: number) =>
    `INR ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;

  pdf.setFillColor(251, 249, 246);
  pdf.rect(0, 0, 210, 48, 'F');

  pdf.setTextColor(91, 91, 214);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(isGst ? 'TAX INVOICE (SAC 998386)' : 'BILL OF SUPPLY (NON-GST)', 18, 18);

  pdf.setTextColor(42, 39, 51);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.text(studioName || 'FaceFolio Studio', 18, 28);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(107, 102, 114);
  if (isGst && invoice.gstin) {
    pdf.text(`GSTIN: ${invoice.gstin}`, 18, 35);
  } else {
    pdf.text('Curated Wedding & Editorial Photography', 18, 35);
  }

  pdf.text(`Invoice: ${invNo}`, 192, 22, { align: 'right' });
  pdf.text(`Date: ${invoice.date}`, 192, 29, { align: 'right' });
  pdf.text(`Status: ${invoice.status.toUpperCase()}`, 192, 36, { align: 'right' });

  pdf.setDrawColor(234, 229, 223);
  pdf.line(18, 52, 192, 52);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(107, 102, 114);
  pdf.text('BILLED TO', 18, 62);

  pdf.setFontSize(13);
  pdf.setTextColor(42, 39, 51);
  pdf.text(invoice.clientName, 18, 69);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(107, 102, 114);
  pdf.text(`Event: ${invoice.eventTitle}`, 18, 76);
  if (invoice.clientPhone) {
    pdf.text(`Phone: ${invoice.clientPhone}`, 18, 82);
  }

  pdf.setFillColor(243, 239, 234);
  pdf.rect(18, 92, 174, 10, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(42, 39, 51);
  pdf.text('ITEM / SERVICE', 22, 98.5);
  pdf.text('QTY', 132, 98.5, { align: 'right' });
  pdf.text('RATE', 160, 98.5, { align: 'right' });
  pdf.text('AMOUNT', 188, 98.5, { align: 'right' });

  let y = 111;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  invoice.items.forEach((it) => {
    pdf.setTextColor(42, 39, 51);
    pdf.text(it.label.slice(0, 56), 22, y);
    pdf.text(String(it.qty), 132, y, { align: 'right' });
    pdf.text(fmt(it.rate), 160, y, { align: 'right' });
    pdf.text(fmt(it.qty * it.rate), 188, y, { align: 'right' });
    y += 9;
  });

  y += 4;
  pdf.line(18, y, 192, y);
  y += 10;

  pdf.setTextColor(107, 102, 114);
  pdf.text('Subtotal', 120, y);
  pdf.text(fmt(subtotal), 188, y, { align: 'right' });
  y += 8;

  if (isGst) {
    pdf.text('CGST @ 9%', 120, y);
    pdf.text(fmt(cgst), 188, y, { align: 'right' });
    y += 7;
    pdf.text('SGST @ 9%', 120, y);
    pdf.text(fmt(sgst), 188, y, { align: 'right' });
    y += 9;
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(91, 91, 214);
  pdf.text('Grand Total', 120, y);
  pdf.text(fmt(invoice.total), 188, y, { align: 'right' });

  y += 14;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(107, 102, 114);
  pdf.text(
    `Pay via UPI ID: ${invoice.upiId || 'atelieraarav@okicici'} (${invoice.upiMethod})`,
    18,
    y
  );
  if (invoice.notes) {
    pdf.text(`Notes: ${invoice.notes.slice(0, 110)}`, 18, y + 6);
  }

  pdf.save(`${invNo.toLowerCase()}.pdf`);
}

// ---------- CALENDAR SHOOTS ----------

const DEFAULT_SHOOTS: StudioShootRecord[] = [
  {
    id: 'shoot-1',
    ownerId: 'demo-studio',
    title: 'Meera & Kabir — Sangeet Night',
    date: '2026-12-12',
    city: 'Mumbai',
    shootType: 'sangeet',
    notes: 'Taj Lands End • 2 Candid + 1 Cinema',
  },
  {
    id: 'shoot-2',
    ownerId: 'demo-studio',
    title: 'Ishita & Raghav — Royal Haldi',
    date: '2026-12-19',
    city: 'Jaipur',
    shootType: 'haldi',
    notes: 'Rambagh lawns morning ceremony',
  },
  {
    id: 'shoot-3',
    ownerId: 'demo-studio',
    title: 'Tanvi & Siddharth — Pheras & Reception',
    date: '2026-12-19',
    city: 'Pune',
    shootType: 'wedding',
    notes: 'Same Muhurat date — assign Team B!',
  },
  {
    id: 'shoot-4',
    ownerId: 'demo-studio',
    title: 'Riya & Arjun — Palace Muhurat',
    date: '2026-12-26',
    city: 'Udaipur',
    shootType: 'wedding',
    notes: '3-day destination crew travel',
  },
];

export async function fetchStudioShoots(
  ownerId: string
): Promise<StudioShootRecord[]> {
  if (!ownerId) return DEFAULT_SHOOTS;
  try {
    const q = query(
      collection(db, 'studioShoots'),
      where('ownerId', '==', ownerId),
      limit(150)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_SHOOTS.map((s) => ({ ...s, ownerId }));
    }
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        ownerId: String(data.ownerId || ownerId),
        title: String(data.title || 'Scheduled Shoot'),
        date: String(data.date || ''),
        city: String(data.city || 'India'),
        shootType:
          data.shootType === 'haldi' ||
          data.shootType === 'sangeet' ||
          data.shootType === 'prewedding' ||
          data.shootType === 'hold'
            ? data.shootType
            : 'wedding',
        notes: data.notes ? String(data.notes) : '',
      };
    });
  } catch {
    return DEFAULT_SHOOTS;
  }
}

export async function createStudioShoot(
  ownerId: string,
  shoot: Omit<StudioShootRecord, 'id' | 'ownerId'>
): Promise<StudioShootRecord> {
  const id = makeId('shoot');
  const payload: StudioShootRecord = {
    id,
    ownerId,
    title: shoot.title.trim().slice(0, 160),
    date: shoot.date.trim().slice(0, 40),
    city: (shoot.city || 'Mumbai').trim().slice(0, 80),
    shootType: shoot.shootType,
    notes: (shoot.notes || '').trim().slice(0, 400),
  };

  if (ownerId) {
    try {
      await setDoc(doc(db, 'studioShoots', id), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `studioShoots/${id}`);
    }
  }
  return payload;
}

// ---------- PORTFOLIO BUILDER ----------

export const DEFAULT_PORTFOLIO_PACKAGES: PortfolioPackage[] = [
  {
    id: 'pkg-intimate',
    name: 'Intimate Haldi & Pheras',
    priceInr: 95000,
    deliverables: '1 Lead Candid Photographer • 400+ Edited Photos • Guest AI Selfie Portal',
  },
  {
    id: 'pkg-editorial',
    name: '3-Day Editorial Wedding',
    priceInr: 185000,
    deliverables: '2 Candid + Traditional Team • 1,800+ 4K Photos • 80-Spread Linen Album',
    popular: true,
  },
  {
    id: 'pkg-palace',
    name: 'Destination Palace Photo + Film',
    priceInr: 320000,
    deliverables: '4-Member Photo & 4K Cinema Crew • Drone • Same-Day Edits • 100-Spread Album',
  },
];

export function buildDefaultPortfolio(
  ownerId: string,
  studioName = 'Atelier Aarav Photography'
): StudioPortfolioRecord {
  const slug = slugifyStudioName(studioName);
  return {
    id: slug,
    ownerId,
    studioSlug: slug,
    studioName,
    tagline: 'Timeless, light-filled Indian wedding stories & editorial portraits',
    city: 'Mumbai • Pune • Jaipur',
    whatsapp: '+91 98204 11408',
    bio: 'We document multi-day Indian celebrations with calm warmth, rich editorial framing, and effortless AI photo delivery for every family member.',
    coverUrl: STITCH_IMAGES.heroSharmaWedding,
    published: true,
    featuredEventIds: MOCK_EVENTS.slice(0, 3).map((e) => e.id),
    featuredPhotos: MOCK_PHOTOS.map((p) => ({
      id: p.id,
      url: p.thumbUrl,
      title: p.alt,
      ceremony: p.ceremony,
    })),
    packages: DEFAULT_PORTFOLIO_PACKAGES,
    updatedAt: new Date().toISOString().slice(0, 40),
  };
}

export async function fetchOwnerPortfolio(
  ownerId: string,
  studioName: string
): Promise<StudioPortfolioRecord> {
  if (!ownerId) {
    return buildDefaultPortfolio('demo-studio', studioName);
  }
  try {
    const q = query(
      collection(db, 'portfolios'),
      where('ownerId', '==', ownerId),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = snap.docs[0].data();
      return {
        id: String(data.id || snap.docs[0].id),
        ownerId: String(data.ownerId || ownerId),
        studioSlug: String(data.studioSlug || snap.docs[0].id),
        studioName: String(data.studioName || studioName),
        tagline: String(data.tagline || ''),
        city: String(data.city || 'India'),
        whatsapp: String(data.whatsapp || '+91 98204 11408'),
        bio: String(data.bio || ''),
        coverUrl: String(data.coverUrl || STITCH_IMAGES.heroSharmaWedding),
        published: Boolean(data.published),
        featuredEventIds: Array.isArray(data.featuredEventIds)
          ? data.featuredEventIds.map(String)
          : [],
        featuredPhotos: Array.isArray(data.featuredPhotos) ? data.featuredPhotos : [],
        packages: Array.isArray(data.packages) && data.packages.length > 0
          ? data.packages
          : DEFAULT_PORTFOLIO_PACKAGES,
        updatedAt: String(data.updatedAt || new Date().toISOString().slice(0, 40)),
      };
    }
  } catch {
    // Fall back to default portfolio template
  }
  return buildDefaultPortfolio(ownerId, studioName);
}

export async function saveOwnerPortfolio(
  portfolio: StudioPortfolioRecord
): Promise<StudioPortfolioRecord> {
  const cleanSlug = slugifyStudioName(portfolio.studioSlug).slice(0, 120);
  const payload: StudioPortfolioRecord = {
    ...portfolio,
    id: cleanSlug,
    studioSlug: cleanSlug,
    studioName: portfolio.studioName.trim().slice(0, 160),
    tagline: portfolio.tagline.trim().slice(0, 200),
    city: portfolio.city.trim().slice(0, 80),
    whatsapp: portfolio.whatsapp.trim().slice(0, 24),
    bio: portfolio.bio.trim().slice(0, 1000),
    coverUrl: (portfolio.coverUrl || STITCH_IMAGES.heroSharmaWedding).slice(0, 500),
    featuredEventIds: portfolio.featuredEventIds.slice(0, 20),
    featuredPhotos: portfolio.featuredPhotos.slice(0, 30),
    packages: portfolio.packages.slice(0, 6),
    updatedAt: new Date().toISOString().slice(0, 40),
  };

  if (portfolio.ownerId) {
    try {
      await setDoc(doc(db, 'portfolios', cleanSlug), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `portfolios/${cleanSlug}`);
    }
  }

  return payload;
}

export async function fetchPublicPortfolioBySlug(
  studioSlug: string
): Promise<StudioPortfolioRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'portfolios', studioSlug));
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: String(data.id || studioSlug),
        ownerId: String(data.ownerId || ''),
        studioSlug: String(data.studioSlug || studioSlug),
        studioName: String(data.studioName || 'FaceFolio Studio'),
        tagline: String(data.tagline || ''),
        city: String(data.city || 'India'),
        whatsapp: String(data.whatsapp || '+91 98204 11408'),
        bio: String(data.bio || ''),
        coverUrl: String(data.coverUrl || STITCH_IMAGES.heroSharmaWedding),
        published: Boolean(data.published),
        featuredEventIds: Array.isArray(data.featuredEventIds)
          ? data.featuredEventIds.map(String)
          : [],
        featuredPhotos: Array.isArray(data.featuredPhotos) ? data.featuredPhotos : [],
        packages: Array.isArray(data.packages) ? data.packages : DEFAULT_PORTFOLIO_PACKAGES,
        updatedAt: String(data.updatedAt || ''),
      };
    }
  } catch {
    // Fall back to sample studio showcase
  }

  if (studioSlug === 'atelier-aarav' || studioSlug === 'facefolio-studio') {
    return buildDefaultPortfolio('demo-studio', 'Atelier Aarav Photography');
  }

  return null;
}

export async function submitPublicPortfolioEnquiry(params: {
  portfolio: StudioPortfolioRecord;
  name: string;
  phone: string;
  city: string;
  eventType: string;
  date: string;
  budget: number;
  notes: string;
}): Promise<void> {
  const id = makeId('inq');
  const isDemo = params.portfolio.ownerId === 'demo-studio' || !params.portfolio.ownerId;
  if (isDemo) return;

  try {
    await setDoc(doc(db, 'leads', id), {
      id,
      ownerId: params.portfolio.ownerId,
      name: params.name.trim().slice(0, 120),
      phone: params.phone.trim().slice(0, 24),
      city: params.city.trim().slice(0, 80),
      eventType: params.eventType.trim().slice(0, 80),
      budget: Math.max(0, Number(params.budget) || 0),
      date: params.date.trim().slice(0, 40),
      source: 'Portfolio Form',
      notes: params.notes.trim().slice(0, 1000),
      portfolioSlug: params.portfolio.studioSlug,
      stage: 'inquiry',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leads/${id}`);
  }
}

// ---------- BILLING ----------

export async function updateStudioPlanInFirestore(
  userId: string,
  nextPlan: UserPlan
): Promise<void> {
  if (!userId) return;
  try {
    await updateDoc(doc(db, 'users', userId), { plan: nextPlan });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

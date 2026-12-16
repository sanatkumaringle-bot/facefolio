export type UserRole = 'photographer' | 'admin';
export type UserPlan = 'starter' | 'free' | 'pro' | 'studio' | 'atelier' | 'per_event';

export interface UserProfile {
  id: string;
  name: string;
  studioName: string;
  email: string;
  role: UserRole;
  plan: UserPlan;
  status?: 'active' | 'suspended' | 'pending_kyc';
  city?: string;
  createdAt: string;
}

export type EventStatus = 'draft' | 'scanning' | 'live' | 'delivered';

export interface WeddingEvent {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  coupleNames: string;
  city: string;
  date: string;
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  driveFolderId: string;
  driveLink: string;
  status: EventStatus;
  coverUrl: string;
  totalAmount: number;
  paidAmount: number;
  paymentLocked: boolean;
  albumLimit: number;
  extraPhotoPrice?: number;
  paymentSchedule?: string;
  watermark: boolean;
  faceDeleteDate: string;
  guestConsentText?: string;
  selectionLocked?: boolean;
  selectionDeadline?: string;
  rawUnlocked?: boolean;
  contractSigned?: boolean;
  contractSignedAt?: string;
  lastSyncedAt?: string;
  abuseFlag?: 'none' | 'under_review' | 'flagged' | 'cleared';
  abuseReason?: string;
  createdAt: string;
  photoCount: number;
  guestsScanned: number;
  downloadsCount: number;
  scanProgressPercent: number;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
}

export interface PhotoRecord {
  id: string;
  eventId: string;
  ownerId?: string;
  driveFileId: string;
  name?: string;
  mimeType?: string;
  thumbUrl: string;
  previewUrl: string;
  faceCount: number;
  blurFlag: boolean;
  ceremony: 'Haldi' | 'Sangeet' | 'Baraat' | 'Wedding' | 'Reception';
  aspectClass: string;
  alt: string;
  filename: string;
}

export interface FaceRecord {
  id: string;
  photoId: string;
  eventId: string;
  ownerId?: string;
  descriptor: number[];
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface ClusterLabelRecord {
  id: string;
  eventId: string;
  ownerId: string;
  anchorFaceId: string;
  label: string;
  mergedIntoAnchorId: string;
}

export interface FaceCluster {
  anchorFaceId: string;
  defaultName: string;
  customLabel: string;
  displayName: string;
  faces: FaceRecord[];
  photoIds: string[];
  photoCount: number;
  representativeFace: FaceRecord;
  representativeThumbUrl: string;
}

export interface GuestSearch {
  id: string;
  eventId: string;
  whatsapp: string;
  consent: boolean;
  matchedCount: number;
  createdAt: string;
}

export interface SelectionRecord {
  id: string;
  eventId: string;
  photoId: string;
  favorite: boolean;
  comment?: string;
}

export type LeadStage =
  | 'inquiry'
  | 'quote_sent'
  | 'advance_paid'
  | 'shoot_done'
  | 'delivered'
  | 'proposal'
  | 'booked'
  | 'lost';

export interface LeadRecord {
  id: string;
  ownerId: string;
  name: string;
  phone?: string;
  city: string;
  eventType: string;
  budget: number;
  date: string;
  source: string;
  notes?: string;
  portfolioSlug?: string;
  stage: LeadStage;
}

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface InvoiceItem {
  label: string;
  qty: number;
  rate: number;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber?: string;
  ownerId?: string;
  eventId: string;
  eventTitle: string;
  clientName: string;
  clientPhone?: string;
  date: string;
  items: InvoiceItem[];
  subtotal?: number;
  isGst?: boolean;
  gst: number;
  gstin?: string;
  total: number;
  upiId?: string;
  upiMethod: string;
  notes?: string;
  status: InvoiceStatus;
}

export interface PortfolioPhotoItem {
  id: string;
  url: string;
  title: string;
  ceremony: string;
}

export interface PortfolioPackage {
  id: string;
  name: string;
  priceInr: number;
  deliverables: string;
  popular?: boolean;
}

export interface StudioPortfolioRecord {
  id: string;
  ownerId: string;
  studioSlug: string;
  studioName: string;
  tagline: string;
  city: string;
  whatsapp: string;
  bio: string;
  coverUrl: string;
  published: boolean;
  featuredEventIds: string[];
  featuredPhotos: PortfolioPhotoItem[];
  packages: PortfolioPackage[];
  updatedAt: string;
}

export interface StudioShootRecord {
  id: string;
  ownerId: string;
  title: string;
  date: string;
  city: string;
  shootType: 'wedding' | 'haldi' | 'sangeet' | 'prewedding' | 'hold';
  notes?: string;
}

export interface PricingTier {
  id: UserPlan;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  popular?: boolean;
  features: string[];
  ctaLabel: string;
}

export interface AdminStudioRecord {
  id: string;
  studioName: string;
  ownerName: string;
  city: string;
  email: string;
  plan: UserPlan;
  eventsCount: number;
  gmvInr: number;
  status: 'active' | 'suspended' | 'pending_kyc' | 'flagged';
  source?: 'firestore' | 'sample';
}

export interface AdminPaymentRecord {
  id: string;
  studioName: string;
  email: string;
  plan: string;
  amountInr: number;
  method: string;
  status: 'captured' | 'failed' | 'refunded';
  failureReason?: string;
  createdAt: string;
}

export interface AdminCouponRecord {
  id: string;
  code: string;
  discountPercent: number;
  maxUses: number;
  usedCount: number;
  validUntil: string;
  active: boolean;
}

export interface AdminPlanConfig {
  id: string;
  name: string;
  priceInr: number;
  cycle: 'month' | 'event';
  eventsLimitLabel: string;
  photosLimitLabel: string;
  active: boolean;
}

export interface SupportTicket {
  id: string;
  category?: 'support' | 'wrong_photo' | 'takedown';
  studioName: string;
  eventSlug?: string;
  reporterContact?: string;
  photoRef?: string;
  subject: string;
  priority: 'normal' | 'high';
  status: 'open' | 'investigating' | 'resolved' | 'removed';
  updatedAt: string;
}

export interface ComplianceNotice {
  id: string;
  kind?: 'deletion_request' | 'audit' | 'purge_schedule';
  eventTitle: string;
  subjectContact?: string;
  actorEmail?: string;
  action: string;
  scheduledDate: string;
  status: 'pending' | 'scheduled' | 'completed';
}

export interface AdminGrantRecord {
  uid: string;
  email: string;
  grantedAt: string;
}

export interface PlatformConfigRecord {
  id: string;
  gstRate: number;
  defaultRetentionDays: number;
  featureFlags: {
    aiSelfieSearch: boolean;
    whatsappOtpLive: boolean;
    rawUpsellCheckout: boolean;
    publicPortfolios: boolean;
    autoDpdpPurge: boolean;
  };
  planCatalog: AdminPlanConfig[];
  templates: {
    guestConsentText: string;
    whatsappOtpTemplate: string;
    takedownConfirmationText: string;
  };
  updatedAt: string;
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Loader2,
  Lock,
  MessageCircle,
  QrCode,
  Save,
  ScanFace,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import { WeddingEvent } from '../../types';
import { MOCK_PHOTOS, STITCH_IMAGES } from '../../data/mockData';
import {
  AnimatedCounter,
  MotionCard,
  SafeImage,
} from '../ui/DesignPrimitives';

interface EventPublishTabProps {
  event: WeddingEvent;
  studioName: string;
  isMockEvent: boolean;
  stats: {
    guestsScanned: number;
    photosMatched: number;
    downloads: number;
  };
  loadingStats: boolean;
  onTogglePublishStatus: (nextStatus: 'draft' | 'live') => Promise<void>;
  onSaveSettings: (settings: {
    watermark: boolean;
    paymentLocked: boolean;
    faceDeleteDate: string;
    guestConsentText: string;
  }) => Promise<void>;
  onShowToast: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

function toDateInputValue(raw: string): string {
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

function getDefaultConsentText(event: WeddingEvent): string {
  return (
    event.guestConsentText ||
    `Your selfie is processed ephemerally to match your photos from ${
      event.coupleNames || event.title
    } and is never stored or shared.`
  );
}

export const EventPublishTab: React.FC<EventPublishTabProps> = ({
  event,
  studioName,
  isMockEvent,
  stats,
  loadingStats,
  onTogglePublishStatus,
  onSaveSettings,
  onShowToast,
}) => {
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const isLive = event.status === 'live';
  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/e/${event.slug}`
      : `https://facefolio.in/e/${event.slug}`;

  const [togglingStatus, setTogglingStatus] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingPdf, setExportingPdf] = useState<'poster' | 'table' | null>(null);

  // Local settings state synced from event
  const [watermark, setWatermark] = useState(Boolean(event.watermark));
  const [paymentLocked, setPaymentLocked] = useState(Boolean(event.paymentLocked));
  const [faceDeleteDate, setFaceDeleteDate] = useState(
    toDateInputValue(event.faceDeleteDate) || '2027-02-18'
  );
  const [guestConsentText, setGuestConsentText] = useState(
    getDefaultConsentText(event)
  );

  useEffect(() => {
    setWatermark(Boolean(event.watermark));
    setPaymentLocked(Boolean(event.paymentLocked));
    setFaceDeleteDate(toDateInputValue(event.faceDeleteDate) || event.faceDeleteDate || '2027-02-18');
    setGuestConsentText(getDefaultConsentText(event));
  }, [
    event.id,
    event.watermark,
    event.paymentLocked,
    event.faceDeleteDate,
    event.guestConsentText,
    event.coupleNames,
    event.title,
  ]);

  const whatsappShareUrl = useMemo(() => {
    const message = `Find your wedding photos from ${event.title} using a quick selfie on FaceFolio:\n${publicUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [event.title, publicUrl]);

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      onShowToast('Public guest link copied to clipboard', 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onShowToast(publicUrl, 'info');
    }
  };

  const handleToggleLive = async () => {
    const nextStatus = isLive ? 'draft' : 'live';
    setTogglingStatus(true);
    try {
      await onTogglePublishStatus(nextStatus);
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleImmediateToggleSetting = async (
    field: 'watermark' | 'paymentLocked',
    nextVal: boolean
  ) => {
    const updatedWatermark = field === 'watermark' ? nextVal : watermark;
    const updatedPaymentLocked =
      field === 'paymentLocked' ? nextVal : paymentLocked;

    if (field === 'watermark') setWatermark(nextVal);
    if (field === 'paymentLocked') setPaymentLocked(nextVal);

    setSavingSettings(true);
    try {
      await onSaveSettings({
        watermark: updatedWatermark,
        paymentLocked: updatedPaymentLocked,
        faceDeleteDate,
        guestConsentText,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveTextAndDateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings({
        watermark,
        paymentLocked,
        faceDeleteDate,
        guestConsentText,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const getQrDataUrl = (): string | null => {
    const canvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!canvas) return null;
    return canvas.toDataURL('image/png', 1.0);
  };

  const handleDownloadA4Poster = () => {
    const qrDataUrl = getQrDataUrl();
    if (!qrDataUrl) {
      onShowToast('QR code is still preparing. Please try again.', 'error');
      return;
    }

    setExportingPdf('poster');
    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageW = 210;
      const pageH = 297;

      // Warm Ivory Background
      pdf.setFillColor(251, 249, 246);
      pdf.rect(0, 0, pageW, pageH, 'F');

      // Champagne Gold Editorial Double Border
      pdf.setDrawColor(201, 166, 107);
      pdf.setLineWidth(0.9);
      pdf.rect(12, 12, pageW - 24, pageH - 24);
      pdf.setLineWidth(0.3);
      pdf.rect(15.5, 15.5, pageW - 31, pageH - 31);

      // Studio Eyebrow
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(91, 91, 214);
      pdf.text(studioName.toUpperCase(), pageW / 2, 34, { align: 'center' });

      // Event Title & Couple Names
      pdf.setFont('times', 'bold');
      pdf.setFontSize(28);
      pdf.setTextColor(42, 39, 51);
      const titleLines = pdf.splitTextToSize(event.coupleNames || event.title, 156);
      pdf.text(titleLines, pageW / 2, 52, { align: 'center' });

      const afterTitleY = 52 + titleLines.length * 11;

      // Date & City
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(12);
      pdf.setTextColor(107, 102, 114);
      pdf.text(`${event.date}  •  ${event.city}`, pageW / 2, afterTitleY + 4, {
        align: 'center',
      });

      // White Card Frame Around QR
      const cardW = 114;
      const cardH = 114;
      const cardX = (pageW - cardW) / 2;
      const cardY = afterTitleY + 18;
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(234, 229, 223);
      pdf.setLineWidth(0.5);
      pdf.roundedRect(cardX, cardY, cardW, cardH, 6, 6, 'FD');

      pdf.addImage(qrDataUrl, 'PNG', cardX + 11, cardY + 11, 92, 92);

      // Callout Heading
      const calloutY = cardY + cardH + 22;
      pdf.setFont('times', 'bold');
      pdf.setFontSize(22);
      pdf.setTextColor(42, 39, 51);
      pdf.text('Scan to Find Your Wedding Photos', pageW / 2, calloutY, {
        align: 'center',
      });

      // 3-Step Guide
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(11.5);
      pdf.setTextColor(107, 102, 114);
      pdf.text(
        '1. Point your phone camera at the QR code above',
        pageW / 2,
        calloutY + 14,
        { align: 'center' }
      );
      pdf.text(
        '2. Verify on WhatsApp & take a quick selfie',
        pageW / 2,
        calloutY + 23,
        { align: 'center' }
      );
      pdf.text(
        '3. View & save every frame featuring you instantly',
        pageW / 2,
        calloutY + 32,
        { align: 'center' }
      );

      // Footer Trust + Link
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(91, 91, 214);
      pdf.text(publicUrl, pageW / 2, pageH - 26, { align: 'center' });

      pdf.setFontSize(8.5);
      pdf.setTextColor(140, 134, 147);
      pdf.text(
        'Selfies are processed ephemerally and never saved  •  FaceFolio',
        pageW / 2,
        pageH - 20,
        { align: 'center' }
      );

      pdf.save(`${event.slug}-A4-poster.pdf`);
      onShowToast('A4 reception poster downloaded', 'success');
    } catch {
      onShowToast('Unable to export A4 poster PDF.', 'error');
    } finally {
      setExportingPdf(null);
    }
  };

  const handleDownloadTableCard = () => {
    const qrDataUrl = getQrDataUrl();
    if (!qrDataUrl) {
      onShowToast('QR code is still preparing. Please try again.', 'error');
      return;
    }

    setExportingPdf('table');
    try {
      // A6 Tent Table Card (105mm x 148mm)
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [105, 148],
      });

      const pageW = 105;
      const pageH = 148;

      pdf.setFillColor(251, 249, 246);
      pdf.rect(0, 0, pageW, pageH, 'F');

      pdf.setDrawColor(201, 166, 107);
      pdf.setLineWidth(0.6);
      pdf.rect(6, 6, pageW - 12, pageH - 12);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(91, 91, 214);
      pdf.text(studioName.toUpperCase(), pageW / 2, 18, { align: 'center' });

      pdf.setFont('times', 'bold');
      pdf.setFontSize(15);
      pdf.setTextColor(42, 39, 51);
      const titleLines = pdf.splitTextToSize(event.coupleNames || event.title, 82);
      pdf.text(titleLines, pageW / 2, 27, { align: 'center' });

      const qrSize = 54;
      const qrBoxX = (pageW - (qrSize + 8)) / 2;
      const qrBoxY = 42 + Math.max(0, titleLines.length - 1) * 5;

      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(234, 229, 223);
      pdf.roundedRect(qrBoxX, qrBoxY, qrSize + 8, qrSize + 8, 4, 4, 'FD');
      pdf.addImage(qrDataUrl, 'PNG', qrBoxX + 4, qrBoxY + 4, qrSize, qrSize);

      const textY = qrBoxY + qrSize + 18;
      pdf.setFont('times', 'bold');
      pdf.setFontSize(12.5);
      pdf.setTextColor(42, 39, 51);
      pdf.text('Find Your Photos Instantly', pageW / 2, textY, {
        align: 'center',
      });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(107, 102, 114);
      pdf.text('Scan QR • Take a selfie • Save memories', pageW / 2, textY + 7, {
        align: 'center',
      });

      pdf.setFontSize(7);
      pdf.setTextColor(140, 134, 147);
      pdf.text(`${event.date} • ${event.city}`, pageW / 2, pageH - 11, {
        align: 'center',
      });

      pdf.save(`${event.slug}-table-card.pdf`);
      onShowToast('Reception table card downloaded', 'success');
    } catch {
      onShowToast('Unable to export table card PDF.', 'error');
    } finally {
      setExportingPdf(null);
    }
  };

  const previewThumbs = MOCK_PHOTOS.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Live Stats Row */}
      <section
        aria-label="Live Guest Stats"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <MotionCard className="p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-light-on-surface-variant">
              Guests scanned
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
              {loadingStats ? (
                '—'
              ) : (
                <AnimatedCounter value={stats.guestsScanned} />
              )}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center shrink-0">
            <ScanFace className="w-5 h-5 stroke-[1.75]" />
          </div>
        </MotionCard>

        <MotionCard className="p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-light-on-surface-variant">
              Photos matched
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
              {loadingStats ? (
                '—'
              ) : (
                <AnimatedCounter value={stats.photosMatched} />
              )}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-success/12 text-success flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 stroke-[1.75]" />
          </div>
        </MotionCard>

        <MotionCard className="p-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-light-on-surface-variant">
              Downloads
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface mt-1 tabular-nums">
              {loadingStats ? '—' : <AnimatedCounter value={stats.downloads} />}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blush-rose text-brand-gold flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 stroke-[1.75]" />
          </div>
        </MotionCard>
      </section>

      {/* Main 2-Column Split: Controls Left + Sticky Phone Preview Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns */}
        <div className="xl:col-span-7 space-y-6">
          {/* 1. Publish to Website Toggle + Public Link */}
          <MotionCard className="p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="font-display text-xl font-semibold text-light-on-surface">
                    Publish to website
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                      isLive
                        ? 'bg-success/12 text-success border-success/25'
                        : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant'
                    }`}
                  >
                    {isLive ? 'Live' : 'Draft'}
                  </span>
                </div>
                <p className="text-xs text-light-on-surface-variant leading-relaxed">
                  {isLive
                    ? 'Guests can visit the public link, verify on WhatsApp, and find their photos.'
                    : 'Draft mode active — the public guest page at /e/' +
                      event.slug +
                      ' is hidden until switched Live.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isLive}
                aria-label="Publish to website"
                disabled={togglingStatus}
                onClick={handleToggleLive}
                className={`relative w-13 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-indigo cursor-pointer disabled:opacity-60 ${
                  isLive ? 'bg-indigo-gradient' : 'bg-light-outline-variant'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform ${
                    isLive ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {isMockEvent && (
              <p className="text-[11px] text-brand-indigo bg-brand-indigo-tint/70 border border-brand-indigo/20 rounded-xl px-3.5 py-2">
                Sample event preview — changes apply to this session. Create a Drive event to persist publish toggles to Firestore.
              </p>
            )}

            {/* Public Guest Link + Copy Button */}
            <div className="space-y-2 pt-2 border-t border-light-outline-variant">
              <label
                htmlFor="publish-guest-link"
                className="block text-xs font-semibold text-light-on-surface"
              >
                Public guest link
              </label>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant min-w-0">
                  <Globe className="w-4 h-4 text-brand-indigo shrink-0 stroke-[1.75]" />
                  <input
                    id="publish-guest-link"
                    type="text"
                    readOnly
                    value={publicUrl}
                    className="w-full bg-transparent font-mono text-xs text-light-on-surface focus:outline-none truncate"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyPublicUrl}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-brand-indigo-tint text-brand-indigo border border-brand-indigo/20 text-xs font-semibold hover:bg-brand-indigo/15 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[2]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
                        Copy Link
                      </>
                    )}
                  </button>
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Open
                    <ExternalLink className="w-3.5 h-3.5 stroke-[1.75]" />
                  </a>
                </div>
              </div>
            </div>
          </MotionCard>

          {/* 2. QR Code & Reception Printables */}
          <MotionCard className="p-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
              {/* Live QRCodeCanvas from qrcode.react */}
              <div
                ref={qrCanvasWrapperRef}
                className="p-3.5 rounded-[20px] bg-white border border-light-outline-variant shadow-editorial-sm shrink-0"
              >
                <QRCodeCanvas
                  value={publicUrl}
                  size={140}
                  bgColor="#FFFFFF"
                  fgColor="#2A2733"
                  level="H"
                  includeMargin={false}
                />
              </div>

              <div className="flex-1 space-y-4 text-center sm:text-left">
                <div className="space-y-1">
                  <h3 className="font-display text-lg font-semibold text-light-on-surface">
                    Reception QR & Print Standees
                  </h3>
                  <p className="text-xs sm:text-sm text-light-on-surface-variant leading-relaxed">
                    Display at venue entrances or reception tables so guests scan and get their photos before dinner ends.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <button
                    type="button"
                    disabled={exportingPdf !== null}
                    onClick={handleDownloadA4Poster}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer disabled:opacity-60"
                  >
                    {exportingPdf === 'poster' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
                    )}
                    Download A4 poster
                  </button>

                  <button
                    type="button"
                    disabled={exportingPdf !== null}
                    onClick={handleDownloadTableCard}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer disabled:opacity-60"
                  >
                    {exportingPdf === 'table' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <QrCode className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
                    )}
                    Download table card
                  </button>

                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95"
                  >
                    <MessageCircle className="w-3.5 h-3.5 stroke-[1.75]" />
                    Share on WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </MotionCard>

          {/* 3. Privacy, Watermark & Unlock Settings */}
          <MotionCard className="p-6">
            <form onSubmit={handleSaveTextAndDateSettings} className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-light-on-surface">
                  Privacy & Download Settings
                </h3>
                {savingSettings && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-indigo">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Saving...
                  </span>
                )}
              </div>

              {/* Setting 1: Watermark on/off */}
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-light-outline-variant">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-light-on-surface">
                    Watermark previews
                  </p>
                  <p className="text-xs text-light-on-surface-variant">
                    Overlay subtle studio branding across guest preview frames.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={watermark}
                  aria-label="Watermark previews"
                  onClick={() =>
                    void handleImmediateToggleSetting('watermark', !watermark)
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                    watermark ? 'bg-brand-indigo' : 'bg-light-outline-variant'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${
                      watermark ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Setting 2: Require payment to unlock downloads */}
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-light-outline-variant">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-light-on-surface">
                    Require payment to unlock downloads
                  </p>
                  <p className="text-xs text-light-on-surface-variant">
                    Shows a gold lock badge on matched photos and holds 4K downloads until settled.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={paymentLocked}
                  aria-label="Require payment to unlock downloads"
                  onClick={() =>
                    void handleImmediateToggleSetting(
                      'paymentLocked',
                      !paymentLocked
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                    paymentLocked ? 'bg-brand-gold' : 'bg-light-outline-variant'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform ${
                      paymentLocked ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Setting 3: Auto-delete face data date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-1.5">
                  <label
                    htmlFor="publish-face-delete-date"
                    className="block text-xs font-semibold text-light-on-surface"
                  >
                    Auto-delete face data date
                  </label>
                  <input
                    id="publish-face-delete-date"
                    type="date"
                    value={toDateInputValue(faceDeleteDate) || ''}
                    onChange={(e) => setFaceDeleteDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface tabular-nums focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl bg-brand-indigo-tint/60 border border-brand-indigo/20 flex items-center gap-2 text-xs text-brand-indigo font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0 stroke-[1.75]" />
                  DPDP compliant auto-purge schedule
                </div>
              </div>

              {/* Setting 4: Guest consent text */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="publish-guest-consent"
                    className="block text-xs font-semibold text-light-on-surface"
                  >
                    Guest consent text
                  </label>
                  <span className="text-[11px] text-light-on-surface-variant tabular-nums">
                    {guestConsentText.length}/500
                  </span>
                </div>
                <textarea
                  id="publish-guest-consent"
                  rows={3}
                  maxLength={500}
                  value={guestConsentText}
                  onChange={(e) => setGuestConsentText(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface leading-relaxed focus:outline-none focus:border-brand-indigo"
                />
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {savingSettings ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 stroke-[1.75]" />
                  )}
                  Save Settings
                </button>
              </div>
            </form>
          </MotionCard>
        </div>

        {/* Right 5 Columns: Sticky Phone Mockup Preview of Live Guest Page */}
        <aside className="xl:col-span-5 xl:sticky xl:top-24 flex flex-col items-center">
          <div className="w-full max-w-[336px] rounded-[34px] bg-white border-[5px] border-light-outline-variant p-2.5 shadow-editorial-lg">
            {/* Phone Notch & Status Bar */}
            <div className="px-4 py-1.5 flex items-center justify-between text-[11px] font-semibold text-light-on-surface tabular-nums">
              <span>9:41</span>
              <span className="w-16 h-3.5 rounded-full bg-light-surface-container" />
              <span>5G</span>
            </div>

            {/* Inner Mobile Screen */}
            <div className="rounded-[24px] bg-light-background border border-light-outline-variant overflow-hidden flex flex-col">
              {/* Draft Notice Strip inside preview if Draft */}
              {!isLive && (
                <div className="px-3 py-1.5 bg-blush-rose text-light-on-error-container text-[10px] font-semibold text-center border-b border-light-error/20">
                  Draft preview — toggle Live to allow guest access
                </div>
              )}

              {/* Cover Header */}
              <div className="relative h-56 overflow-hidden">
                <SafeImage
                  src={event.coverUrl || STITCH_IMAGES.heroSharmaWedding}
                  alt={event.title}
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#FBF9F6] via-[#FBF9F6]/20 to-transparent" />

                {/* Live Watermark Reflection */}
                {(watermark || paymentLocked) && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <span className="-rotate-20 bg-white/35 backdrop-blur-[1px] border border-white/60 px-3 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-[0.14em] text-[#2A2733]/80">
                      {studioName}
                    </span>
                  </div>
                )}

                {/* Gold Lock Badge Reflection */}
                {paymentLocked && (
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 border border-brand-gold/40 text-brand-gold text-[10px] font-semibold shadow-sm">
                    <Lock className="w-2.5 h-2.5 stroke-[2]" />
                    Preview
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-gold">
                    {event.date} • {event.city}
                  </p>
                  <h4 className="font-display text-xl font-semibold text-light-on-surface leading-tight">
                    {event.coupleNames || event.title}
                  </h4>
                  <p className="text-[11px] text-light-on-surface-variant tabular-nums">
                    {event.photoCount.toLocaleString('en-IN')} photos • {studioName}
                  </p>
                </div>
              </div>

              {/* Mockup Action & Consent Preview */}
              <div className="p-4 space-y-3.5">
                <div className="w-full py-2.5 px-4 rounded-xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm flex items-center justify-center gap-1.5">
                  <ScanFace className="w-3.5 h-3.5 stroke-[1.75]" />
                  Find My Photos
                </div>

                {/* Miniature Photo Strip */}
                <div className="grid grid-cols-3 gap-1.5">
                  {previewThumbs.map((thumb) => (
                    <div
                      key={thumb.id}
                      className="relative aspect-[4/5] rounded-lg overflow-hidden border border-light-outline-variant"
                    >
                      <SafeImage
                        src={thumb.thumbUrl}
                        alt={thumb.alt}
                        className="w-full h-full object-cover"
                      />
                      {(watermark || paymentLocked) && (
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="-rotate-24 text-[7px] font-bold uppercase tracking-wider text-white/90 drop-shadow">
                            Preview
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Consent & Retention Excerpt */}
                <div className="rounded-xl bg-white border border-light-outline-variant p-3 space-y-1.5">
                  <p className="text-[10px] text-light-on-surface-variant leading-relaxed line-clamp-3">
                    {guestConsentText}
                  </p>
                  <p className="inline-flex items-center gap-1 text-[10px] font-medium text-brand-indigo">
                    <ShieldCheck className="w-3 h-3 stroke-[1.75]" />
                    Auto-purge: {faceDeleteDate || '90 days post-event'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-light-on-surface-variant">
            <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
            Live mobile guest page preview
          </p>
        </aside>
      </div>
    </div>
  );
};

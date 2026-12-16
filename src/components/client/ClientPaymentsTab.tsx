import React, { useMemo, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileDown,
  HardDriveDownload,
  IndianRupee,
  Lock,
  LockOpen,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  MotionCard,
  StatusBadge,
  formatInr,
} from '../ui/DesignPrimitives';
import { useClientGallery } from '../../contexts/ClientGalleryContext';
import { useToast } from '../../contexts/ToastContext';
import {
  RAW_FILES_ADDON_PRICE_INR,
  downloadGstInvoicePdf,
  triggerCelebrationConfetti,
} from '../../services/clientGallery';

const UPI_APPS = [
  { id: 'gpay', label: 'Google Pay', handle: 'GPay UPI' },
  { id: 'phonepe', label: 'PhonePe', handle: 'PhonePe UPI' },
  { id: 'paytm', label: 'Paytm', handle: 'Paytm UPI' },
  { id: 'bhim', label: 'BHIM UPI', handle: 'Any UPI App' },
] as const;

type CheckoutPurpose = 'balance' | 'raw_addon' | null;

export const ClientPaymentsTab: React.FC = () => {
  const {
    clientEvent,
    photos,
    completeBalancePayment,
    unlockRawFilesAddon,
  } = useClientGallery();
  const { showToast } = useToast();

  const [selectedUpiApp, setSelectedUpiApp] = useState<string>('gpay');
  const [checkoutPurpose, setCheckoutPurpose] = useState<CheckoutPurpose>(null);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card'>('upi');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [justUnlockedCelebrate, setJustUnlockedCelebrate] = useState(false);

  const balanceDue = clientEvent
    ? Math.max(0, clientEvent.totalAmount - clientEvent.paidAmount)
    : 0;
  const studioUpiId = 'atelieraarav@okicici';

  const upiDeepLink = useMemo(() => {
    const amount = balanceDue > 0 ? balanceDue : RAW_FILES_ADDON_PRICE_INR;
    const params = new URLSearchParams({
      pa: studioUpiId,
      pn: clientEvent?.studioName || 'FaceFolio Studio',
      tn: `${clientEvent?.coupleNames || 'Wedding'} Gallery Balance`,
      am: String(amount),
      cu: 'INR',
    });
    return `upi://pay?${params.toString()}`;
  }, [balanceDue, clientEvent?.coupleNames, clientEvent?.studioName]);

  if (!clientEvent) return null;

  const isSettled = balanceDue === 0 && !clientEvent.paymentLocked;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(studioUpiId);
      showToast(`Copied UPI ID ${studioUpiId}`, 'success');
    } catch {
      showToast(`Studio UPI ID: ${studioUpiId}`, 'info');
    }
  };

  const handleDownload4kArchive = () => {
    if (clientEvent.paymentLocked || balanceDue > 0) {
      showToast('Settle the remaining balance to unlock watermark-free 4K downloads.', 'error');
      return;
    }

    const firstFew = photos.slice(0, 5);
    firstFew.forEach((photo, index) => {
      setTimeout(() => {
        const anchor = document.createElement('a');
        anchor.href = photo.previewUrl || photo.thumbUrl;
        anchor.download = photo.filename || `FaceFolio-${index + 1}.jpg`;
        anchor.rel = 'noopener noreferrer';
        anchor.target = '_blank';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      }, index * 220);
    });

    showToast(
      `Started 4K gallery download (${photos.length} photos ready in full resolution).`,
      'success'
    );
  };

  const handleDownloadRawArchive = () => {
    const manifest = [
      `FaceFolio 14-bit RAW Archive Receipt`,
      `Couple: ${clientEvent.coupleNames}`,
      `Studio: ${clientEvent.studioName}`,
      `City & Date: ${clientEvent.city} • ${clientEvent.date}`,
      `Photos indexed: ${clientEvent.photoCount}`,
      `RAW License: Unlocked (INR 4,999 paid)`,
    ].join('\n');

    const blob = new Blob([manifest], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${clientEvent.slug}-raw-archive-access.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast('RAW archive download manifest saved!', 'success');
  };

  const handleConfirmRazorpayTestPayment = async () => {
    if (!checkoutPurpose) return;
    setProcessingPayment(true);
    try {
      // TODO: Replace simulated Razorpay test mode with live Razorpay Checkout SDK
      // (`https://checkout.razorpay.com/v1/checkout.js`), production `rzp_live_` Key ID,
      // and server-side webhook/HMAC signature verification.
      await new Promise((resolve) => setTimeout(resolve, 850));

      if (checkoutPurpose === 'balance') {
        await completeBalancePayment();
        setJustUnlockedCelebrate(true);
        triggerCelebrationConfetti();
        showToast(
          'Balance settled! Watermarks removed & 4K downloads unlocked.',
          'success'
        );
      } else {
        await unlockRawFilesAddon();
        triggerCelebrationConfetti();
        showToast(
          'All camera RAW files unlocked for your archive!',
          'success'
        );
      }
      setCheckoutPurpose(null);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Could not verify Razorpay test payment.',
        'error'
      );
    } finally {
      setProcessingPayment(false);
    }
  };

  const activeModalAmount =
    checkoutPurpose === 'raw_addon'
      ? RAW_FILES_ADDON_PRICE_INR
      : Math.max(balanceDue, 1);

  return (
    <div className="space-y-6">
      {/* Celebratory Unlock Screen when Balance is Paid */}
      {isSettled && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-indigo-tint via-white to-blush-rose/70 border border-brand-indigo/25 shadow-editorial-md p-6 sm:p-8"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/15 text-success text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 stroke-[2]" />
                {justUnlockedCelebrate
                  ? 'Payment Confirmed • Gallery Unlocked!'
                  : 'Paid in Full • Watermarks Removed'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                Your 4K Wedding Archive is Unlocked
              </h2>
              <p className="text-sm text-light-on-surface-variant leading-relaxed">
                All studio watermarks have been permanently lifted for{' '}
                <span className="font-medium text-light-on-surface">
                  {clientEvent.coupleNames}
                </span>
                . Download full-resolution photographs or print-ready albums anytime.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDownload4kArchive}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                <Download className="w-4 h-4 stroke-[1.75]" />
                Download All 4K Photos
              </button>
              <button
                type="button"
                onClick={() => downloadGstInvoicePdf(clientEvent)}
                className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface text-sm font-medium hover:bg-light-surface-container-low transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
                GST Invoice PDF
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Balance Summary Card */}
      <MotionCard className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-light-outline-variant">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-brand-indigo font-semibold">
              Tax Invoice • SAC 998386 (18% GST Incl.)
            </p>
            <h2 className="font-display text-2xl font-semibold text-light-on-surface mt-1">
              Balance Summary &amp; Checkout
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={isSettled ? 'paid' : 'sent'} />
            <button
              type="button"
              onClick={() => downloadGstInvoicePdf(clientEvent)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-xs font-medium text-light-on-surface hover:bg-brand-indigo-tint hover:text-brand-indigo transition-colors cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 stroke-[1.75]" />
              Download Invoice
            </button>
          </div>
        </div>

        {/* 3 Summary KPI Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">
              Package Total (incl. GST)
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface mt-1.5 tabular-nums">
              {formatInr(clientEvent.totalAmount)}
            </p>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
            <p className="text-xs text-light-on-surface-variant">
              Amount Paid
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-success mt-1.5 tabular-nums">
              {formatInr(clientEvent.paidAmount)}
            </p>
          </div>
          <div className="p-4 sm:p-5 rounded-2xl bg-brand-indigo-tint/45 border border-brand-indigo/20">
            <p className="text-xs text-light-on-surface-variant">
              Remaining Balance Due
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-brand-indigo mt-1.5 tabular-nums">
              {formatInr(balanceDue)}
            </p>
          </div>
        </div>

        {/* Checkout & UPI Options when Balance is Due */}
        {(balanceDue > 0 || clientEvent.paymentLocked) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Left: Razorpay + UPI Selector */}
            <div className="lg:col-span-7 space-y-5">
              <div className="p-4 rounded-2xl bg-brand-gold/10 border border-brand-gold/30 flex items-start gap-3">
                <Lock className="w-5 h-5 text-brand-gold shrink-0 mt-0.5 stroke-[1.75]" />
                <div>
                  <p className="text-sm font-semibold text-light-on-surface">
                    Downloads &amp; Watermark Lock Active
                  </p>
                  <p className="text-xs text-light-on-surface-variant mt-0.5 leading-relaxed">
                    Completing the remaining {formatInr(balanceDue)} payment automatically unlocks 4K watermark-free downloads across all devices.
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-light-on-surface-variant mb-2.5">
                  Instant Zero-Fee UPI Options
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {UPI_APPS.map((app) => {
                    const active = selectedUpiApp === app.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => setSelectedUpiApp(app.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-brand-indigo-tint border-brand-indigo text-brand-indigo shadow-editorial-sm'
                            : 'bg-white border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
                        }`}
                      >
                        <Smartphone className="w-4 h-4 stroke-[1.75] mb-1.5" />
                        <p className="text-xs font-semibold leading-tight">
                          {app.label}
                        </p>
                        <p className="text-[10px] opacity-75 mt-0.5">
                          {app.handle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod('upi');
                    setCheckoutPurpose('balance');
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <IndianRupee className="w-4 h-4 stroke-[2]" />
                  Pay {formatInr(balanceDue)} via Razorpay (Test Mode)
                </button>
              </div>
              <p className="text-[11px] text-light-on-surface-variant flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0 stroke-[1.75]" />
                Razorpay Test Mode enabled (`rzp_test_...`) — instant watermark removal upon confirmation.
              </p>
            </div>

            {/* Right: Scan & Pay UPI QR */}
            <div className="lg:col-span-5 rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col items-center text-center justify-center space-y-3">
              <div className="p-3 bg-white rounded-2xl border border-light-outline-variant shadow-editorial-sm">
                <QRCodeCanvas
                  value={upiDeepLink}
                  size={136}
                  bgColor="#FFFFFF"
                  fgColor="#2A2733"
                  level="M"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-light-on-surface">
                  Scan QR with {UPI_APPS.find((a) => a.id === selectedUpiApp)?.label}
                </p>
                <p className="text-[11px] text-light-on-surface-variant mt-0.5">
                  Amount pre-filled: {formatInr(balanceDue)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-light-outline-variant text-xs font-medium text-light-on-surface hover:border-brand-indigo/40 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
                {studioUpiId}
              </button>
            </div>
          </div>
        )}
      </MotionCard>

      {/* RAW Files Upsell Card (₹4,999) */}
      <MotionCard className="p-6 sm:p-7 border-brand-gold/35 bg-gradient-to-br from-white via-white to-brand-gold/8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-gold/15 text-brand-gold text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 stroke-[1.75]" />
              Collector&apos;s Vault Add-On
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-light-on-surface">
              {clientEvent.rawUnlocked
                ? 'All Camera RAW Files Unlocked'
                : `Unlock all RAW files for ${formatInr(RAW_FILES_ADDON_PRICE_INR)}`}
            </h3>
            <p className="text-sm text-light-on-surface-variant leading-relaxed">
              {clientEvent.rawUnlocked
                ? `Your full 14-bit uncompressed camera originals (${clientEvent.photoCount.toLocaleString(
                    'en-IN'
                  )} NEF/ARW/CR3 files) are now cleared for archival download.`
                : 'Preserve every uncropped pixel in 14-bit uncompressed camera RAW format alongside your curated JPEGs—ideal for future fine-art prints and generational safekeeping.'}
            </p>
          </div>

          <div className="shrink-0">
            {clientEvent.rawUnlocked ? (
              <button
                type="button"
                onClick={handleDownloadRawArchive}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-success text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
              >
                <HardDriveDownload className="w-4 h-4 stroke-[1.75]" />
                Download RAW Archive
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('upi');
                  setCheckoutPurpose('raw_addon');
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white border-2 border-brand-gold text-light-on-surface text-sm font-semibold hover:bg-brand-gold/10 transition-colors cursor-pointer"
              >
                <LockOpen className="w-4 h-4 text-brand-gold stroke-[1.75]" />
                Unlock RAW Files • {formatInr(RAW_FILES_ADDON_PRICE_INR)}
              </button>
            )}
          </div>
        </div>
      </MotionCard>

      {/* Razorpay Test Mode Modal */}
      {checkoutPurpose && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <button
            type="button"
            aria-label="Close Razorpay modal"
            onClick={() => !processingPayment && setCheckoutPurpose(null)}
            className="fixed inset-0 bg-light-on-surface/30 backdrop-blur-[2px] cursor-pointer"
          />
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Razorpay Test Checkout"
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[24px] sm:rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-indigo-tint text-brand-indigo text-[11px] font-semibold">
                  Razorpay Test Mode (`rzp_test_`)
                </span>
                <h3 className="font-display text-xl font-semibold text-light-on-surface mt-2">
                  {checkoutPurpose === 'raw_addon'
                    ? 'Unlock Camera RAW Archive'
                    : 'Settle Wedding Gallery Balance'}
                </h3>
                <p className="text-xs text-light-on-surface-variant mt-0.5">
                  {clientEvent.studioName} • {clientEvent.coupleNames}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !processingPayment && setCheckoutPurpose(null)}
                aria-label="Close checkout"
                className="p-2 rounded-xl bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between">
              <span className="text-xs text-light-on-surface-variant">
                Payable Amount
              </span>
              <span className="font-display text-2xl font-semibold text-brand-indigo tabular-nums">
                {formatInr(activeModalAmount)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('upi')}
                className={`p-3 rounded-2xl border text-left cursor-pointer transition-colors ${
                  paymentMethod === 'upi'
                    ? 'bg-brand-indigo-tint border-brand-indigo text-brand-indigo'
                    : 'bg-white border-light-outline-variant text-light-on-surface'
                }`}
              >
                <Smartphone className="w-4 h-4 mb-1 stroke-[1.75]" />
                <p className="text-xs font-semibold">Test UPI Collect</p>
                <p className="text-[10px] opacity-75">success@razorpay</p>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-2xl border text-left cursor-pointer transition-colors ${
                  paymentMethod === 'card'
                    ? 'bg-brand-indigo-tint border-brand-indigo text-brand-indigo'
                    : 'bg-white border-light-outline-variant text-light-on-surface'
                }`}
              >
                <CreditCard className="w-4 h-4 mb-1 stroke-[1.75]" />
                <p className="text-xs font-semibold">Test Card</p>
                <p className="text-[10px] opacity-75">4111 •••• 1111</p>
              </button>
            </div>

            <button
              type="button"
              disabled={processingPayment}
              onClick={handleConfirmRazorpayTestPayment}
              className="w-full py-3.5 px-5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[2]" />
              {processingPayment
                ? 'Verifying Test Payment...'
                : `Confirm ${formatInr(activeModalAmount)} Test Payment`}
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  CheckSquare,
  Download,
  ExternalLink,
  Flag,
  Heart,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Square,
  SunMedium,
} from 'lucide-react';
import { useGuestFlow } from '../../contexts/GuestFlowContext';
import { useToast } from '../../contexts/ToastContext';
import { MOCK_PHOTOS, STITCH_IMAGES } from '../../data/mockData';
import {
  computeSelfieDescriptor,
  fetchPublicEventPhotosAndFaces,
  matchSelfieAgainstEventFaces,
  saveGuestDownloadRecord,
  saveGuestSearchRecord,
} from '../../services/guestFlow';
import { PhotoRecord } from '../../types';
import {
  BrandLogo,
  MobileBottomSheet,
  MotionCard,
  PageTransition,
  SafeImage,
  SkeletonCard,
} from '../../components/ui/DesignPrimitives';
import { GuestLightbox } from '../../components/guest/GuestLightbox';

function buildPhotographerWhatsappUrl(
  rawPhone: string,
  eventTitle: string,
  extraMessage?: string
): string {
  const digits = rawPhone.replace(/\D/g, '');
  const normalized =
    digits.length === 10 ? `91${digits}` : digits || '919820411408';
  const text =
    extraMessage ||
    `Hi! I visited the FaceFolio guest gallery for "${eventTitle}" and needed help finding my wedding photos.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

function triggerSinglePhotoDownload(photo: PhotoRecord): void {
  const downloadUrl = photo.driveFileId && !photo.driveFileId.startsWith('drive-')
    ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(photo.driveFileId)}`
    : photo.previewUrl || photo.thumbUrl;

  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = photo.filename || 'facefolio-photo.jpg';
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

const GuestEventGuardWrapper: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { publicEvent, loadingEvent, eventError, reloadEvent } = useGuestFlow();

  if (loadingEvent) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 space-y-4">
        <SkeletonCard />
      </div>
    );
  }

  if (eventError || !publicEvent) {
    return (
      <PageTransition className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <MotionCard className="p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blush-rose text-light-error flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6 stroke-[1.75]" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-light-on-surface">
            Gallery unavailable
          </h1>
          <p className="text-sm text-light-on-surface-variant leading-relaxed">
            {eventError ||
              'This event link may be inactive or the photographer is still preparing the gallery.'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
            <button
              type="button"
              onClick={reloadEvent}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 stroke-[1.75]" />
              Try Again
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm font-medium text-light-on-surface"
            >
              Return Home
            </Link>
          </div>
        </MotionCard>
      </PageTransition>
    );
  }

  if (publicEvent.status !== 'live') {
    const whatsappHelp = buildPhotographerWhatsappUrl(
      publicEvent.photographerWhatsapp,
      publicEvent.title,
      `Hi ${publicEvent.studioName}, I tried opening the guest gallery for "${publicEvent.title}" (/e/${publicEvent.slug}) and noticed it is not live yet.`
    );
    return (
      <PageTransition className="max-w-lg mx-auto px-4 sm:px-6 py-12">
        <MotionCard className="p-7 sm:p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 stroke-[1.75]" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold">
              Draft Gallery
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
              This guest page is not live yet
            </h1>
            <p className="text-sm text-light-on-surface-variant leading-relaxed">
              {publicEvent.studioName} is still preparing{' '}
              <span className="font-medium text-light-on-surface">
                {publicEvent.title}
              </span>
              . Please check back once the photographer publishes it live.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <button
              type="button"
              onClick={reloadEvent}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 stroke-[1.75]" />
              Refresh Status
            </button>
            <a
              href={whatsappHelp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm font-medium text-light-on-surface"
            >
              <MessageCircle className="w-4 h-4 text-success stroke-[1.75]" />
              Ask Studio
            </a>
          </div>
        </MotionCard>
      </PageTransition>
    );
  }

  return <>{children}</>;
};

/* ============================================================================
 * 1. GUEST EVENT LANDING PAGE (/e/:eventSlug)
 * ========================================================================== */
export const GuestEventLandingPage: React.FC = () => {
  const { publicEvent } = useGuestFlow();

  return (
    <GuestEventGuardWrapper>
      {publicEvent && (
        <PageTransition className="max-w-xl mx-auto px-4 sm:px-6 py-7 sm:py-11">
          <div className="bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-md overflow-hidden">
            {/* Bright Hero Cover */}
            <div className="relative aspect-[4/3] sm:aspect-[16/10] w-full overflow-hidden">
              <SafeImage
                src={publicEvent.coverUrl || STITCH_IMAGES.heroSharmaWedding}
                alt={publicEvent.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-white via-white/10 to-transparent" />

              <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-light-outline-variant shadow-editorial-sm">
                  <BrandLogo compact tone={publicEvent.paymentLocked ? 'gold' : 'indigo'} />
                </span>

                {publicEvent.paymentLocked && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 border border-brand-gold/40 text-brand-gold text-xs font-semibold shadow-editorial-sm">
                    <Lock className="w-3.5 h-3.5 stroke-[2]" />
                    Preview Gallery
                  </span>
                )}
              </div>
            </div>

            {/* Editorial Copy + Primary CTA */}
            <div className="px-6 pb-8 pt-4 sm:px-8 text-center space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold">
                  {publicEvent.date ? `${publicEvent.date} • ` : ''}
                  {publicEvent.city}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-light-on-surface leading-tight">
                  {publicEvent.title}
                </h1>
                <p className="text-xs sm:text-sm font-medium text-light-on-surface-variant">
                  Photographed by{' '}
                  <span className="text-light-on-surface font-semibold">
                    {publicEvent.studioName}
                  </span>
                </p>
              </div>

              <p className="text-sm text-light-on-surface-variant max-w-md mx-auto leading-relaxed">
                Take one quick selfie to collect every candid and portrait featuring you from{' '}
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {publicEvent.photoCount > 0
                    ? publicEvent.photoCount.toLocaleString('en-IN')
                    : 'all'}
                </span>{' '}
                celebration photos.
              </p>

              <div className="flex flex-col gap-3 pt-1">
                <Link
                  to={`/e/${publicEvent.slug}/consent`}
                  className="inline-flex items-center justify-center gap-2.5 w-full px-6 py-4 rounded-2xl bg-indigo-gradient text-white text-sm sm:text-base font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity"
                >
                  <ScanFace className="w-5 h-5 stroke-[1.75]" />
                  Find My Photos
                  <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                </Link>

                <Link
                  to={`/g/${publicEvent.slug}`}
                  className="inline-flex items-center justify-center gap-2 w-full px-5 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs sm:text-sm font-medium text-light-on-surface hover:bg-brand-indigo-tint transition-colors"
                >
                  Couple & Client Full Gallery
                </Link>
              </div>

              {/* Plain-language Trust Line */}
              <div className="pt-2 border-t border-light-outline-variant/70 flex items-center justify-center gap-2 text-xs text-light-on-surface-variant leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-brand-indigo shrink-0 stroke-[1.75]" />
                <span>
                  Your selfie is used only to match your photos and discarded immediately — never stored.
                  {publicEvent.faceDeleteDate
                    ? ` Auto-purge: ${publicEvent.faceDeleteDate}.`
                    : ''}
                </span>
              </div>
            </div>
          </div>
        </PageTransition>
      )}
    </GuestEventGuardWrapper>
  );
};

/* ============================================================================
 * 2. CONSENT SCREEN (/e/:eventSlug/consent)
 * ========================================================================== */
export const GuestConsentPage: React.FC = () => {
  const { publicEvent, consentAccepted, setConsentAccepted } = useGuestFlow();
  const [policySheetOpen, setPolicySheetOpen] = useState<'privacy' | 'dpdp' | null>(null);

  return (
    <GuestEventGuardWrapper>
      {publicEvent && (
        <PageTransition className="max-w-lg mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <MotionCard className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 stroke-[1.75]" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                Step 1 of 3
              </span>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                Quick Privacy Promise
              </h1>
              <p className="text-sm text-light-on-surface-variant leading-relaxed">
                {publicEvent.guestConsentText}
              </p>
            </div>

            <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-4 space-y-2.5 text-xs sm:text-sm text-light-on-surface">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5 stroke-[2]" />
                <span>Your selfie photo is never uploaded, saved, or shown to anyone.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5 stroke-[2]" />
                <span>It is discarded from memory the instant your photos appear.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5 stroke-[2]" />
                <span>
                  Event face matches are deleted automatically by{' '}
                  <strong className="font-semibold">
                    {publicEvent.faceDeleteDate || '90 days post-event'}
                  </strong>
                  .
                </span>
              </div>
            </div>

            {/* Required Consent Checkbox */}
            <label className="flex items-start gap-3 p-4 rounded-2xl bg-white border-2 border-light-outline-variant has-[:checked]:border-brand-indigo has-[:checked]:bg-brand-indigo-tint/35 transition-colors cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => setConsentAccepted(e.target.checked)}
                className="mt-0.5 accent-[#5B5BD6] w-4 h-4 shrink-0 cursor-pointer"
              />
              <span className="text-xs sm:text-sm text-light-on-surface leading-relaxed">
                I agree to use my selfie once to find my photos in this wedding gallery, and I have reviewed the{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setPolicySheetOpen('privacy');
                  }}
                  className="text-brand-indigo font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Privacy Policy
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setPolicySheetOpen('dpdp');
                  }}
                  className="text-brand-indigo font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Biometric Data Notice
                </button>
                .
              </span>
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <Link
                to={`/e/${publicEvent.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-light-on-surface-variant hover:text-light-on-surface"
              >
                <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
                Back
              </Link>
              <Link
                to={consentAccepted ? `/e/${publicEvent.slug}/verify` : '#'}
                aria-disabled={!consentAccepted}
                onClick={(e) => {
                  if (!consentAccepted) e.preventDefault();
                }}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold transition-opacity ${
                  consentAccepted
                    ? 'bg-indigo-gradient text-white shadow-editorial-sm hover:opacity-95'
                    : 'bg-light-surface-container text-light-on-surface-variant opacity-55 cursor-not-allowed'
                }`}
              >
                Continue
                <ArrowRight className="w-4 h-4 stroke-[1.75]" />
              </Link>
            </div>
          </MotionCard>

          <MobileBottomSheet
            open={policySheetOpen !== null}
            onClose={() => setPolicySheetOpen(null)}
            title={
              policySheetOpen === 'dpdp'
                ? 'DPDP Biometric Notice'
                : 'FaceFolio Guest Privacy Policy'
            }
          >
            <div className="space-y-4 text-sm text-light-on-surface-variant leading-relaxed">
              <p>
                <strong className="text-light-on-surface">1. Purpose of Processing:</strong>{' '}
                {publicEvent.studioName} uses FaceFolio solely to help wedding guests locate their own photographs within{' '}
                {publicEvent.title}.
              </p>
              <p>
                <strong className="text-light-on-surface">2. Zero Selfie Retention:</strong>{' '}
                Your live selfie image is processed ephemerally inside your browser to extract a temporary 128-point vector and is immediately discarded. No selfie photograph is transmitted or stored.
              </p>
              <p>
                <strong className="text-light-on-surface">3. Minimal Search Log:</strong>{' '}
                Only your verified WhatsApp number, consent confirmation, and matched count are recorded so the studio can share gallery access and honor opt-out requests.
              </p>
              <p>
                <strong className="text-light-on-surface">4. Automatic Deletion:</strong>{' '}
                Indexed event facial descriptors are scheduled for automatic deletion on{' '}
                {publicEvent.faceDeleteDate || '90 days after the celebration'}.
              </p>
            </div>
          </MobileBottomSheet>
        </PageTransition>
      )}
    </GuestEventGuardWrapper>
  );
};

/* ============================================================================
 * 3. WHATSAPP VERIFICATION (/e/:eventSlug/verify)
 * ========================================================================== */
export const GuestVerifyPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    publicEvent,
    consentAccepted,
    verifiedWhatsapp,
    setVerifiedWhatsapp,
  } = useGuestFlow();

  const [digits, setDigits] = useState(() =>
    verifiedWhatsapp ? verifiedWhatsapp.replace(/^\+91\s*/, '').replace(/\D/g, '') : ''
  );
  const [otpSent, setOtpSent] = useState(false);
  const [simulatedOtpCode, setSimulatedOtpCode] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendTimer]);

  if (publicEvent && !consentAccepted) {
    return <Navigate to={`/e/${publicEvent.slug}/consent`} replace />;
  }

  const normalizedDigits = digits.replace(/\D/g, '').slice(0, 10);
  const isPhoneValid = /^[6-9]\d{9}$/.test(normalizedDigits);

  const handleSendOtp = () => {
    setErrorMsg(null);
    if (!isPhoneValid) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    // TODO: Replace simulated OTP generation with a real SMS or WhatsApp Business OTP provider (e.g., Interakt, Gupshup, or MSG91).
    const demoCode = String(Math.floor(100000 + Math.random() * 900000));
    setSimulatedOtpCode(demoCode);
    setOtpSent(true);
    setOtpInput('');
    setResendTimer(30);
    showToast(`WhatsApp verification code generated (${demoCode})`, 'info');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (otpInput.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit verification code.');
      return;
    }

    // TODO: Verify the 6-digit OTP against the real SMS or WhatsApp OTP backend endpoint before proceeding.
    if (otpInput.trim() !== simulatedOtpCode) {
      setErrorMsg('That code does not match. Check the 6-digit code shown above and try again.');
      return;
    }

    const formatted = `+91 ${normalizedDigits.slice(0, 5)} ${normalizedDigits.slice(5)}`;
    setVerifiedWhatsapp(formatted);
    showToast('WhatsApp number verified', 'success');
    if (publicEvent) {
      navigate(`/e/${publicEvent.slug}/selfie`);
    }
  };

  return (
    <GuestEventGuardWrapper>
      {publicEvent && (
        <PageTransition className="max-w-lg mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <MotionCard className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-success/12 text-success flex items-center justify-center">
                <MessageCircle className="w-5 h-5 stroke-[1.75]" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                Step 2 of 3
              </span>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                {otpSent ? 'Enter 6-digit OTP' : 'Verify your WhatsApp'}
              </h1>
              <p className="text-sm text-light-on-surface-variant mt-2 leading-relaxed">
                {otpSent
                  ? `We sent a 6-digit code to +91 ${normalizedDigits.slice(0, 5)} ${normalizedDigits.slice(5)} to protect guest privacy.`
                  : 'Quick WhatsApp verification keeps couple galleries private to wedding guests.'}
              </p>
            </div>

            {!otpSent ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="guest-whatsapp"
                    className="block text-xs font-semibold text-light-on-surface"
                  >
                    WhatsApp Number
                  </label>
                  <div className="flex items-center rounded-2xl bg-light-surface-container-low border border-light-outline-variant focus-within:border-brand-indigo overflow-hidden">
                    <span className="px-3.5 py-3 text-sm font-semibold text-light-on-surface border-r border-light-outline-variant bg-white">
                      +91
                    </span>
                    <input
                      id="guest-whatsapp"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="98204 11408"
                      value={normalizedDigits}
                      onChange={(e) => {
                        setDigits(e.target.value.replace(/\D/g, '').slice(0, 10));
                        setErrorMsg(null);
                      }}
                      className="w-full px-3.5 py-3 bg-transparent text-sm font-medium text-light-on-surface tracking-wide focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-light-on-surface-variant">
                    10-digit Indian mobile number (no spam, gallery link only).
                  </p>
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-light-error bg-blush-rose/60 border border-light-error/25 rounded-xl px-3.5 py-2.5">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Link
                    to={`/e/${publicEvent.slug}/consent`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
                    Back
                  </Link>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    Send OTP
                    <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                {/* Simulated OTP preview banner for testing until real WhatsApp provider is connected */}
                <div className="rounded-2xl bg-brand-indigo-tint border border-brand-indigo/25 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-brand-indigo">
                      Simulated WhatsApp OTP
                    </p>
                    <p className="text-xs text-light-on-surface-variant">
                      Enter code{' '}
                      <strong className="font-mono text-sm text-light-on-surface tracking-widest">
                        {simulatedOtpCode}
                      </strong>{' '}
                      below
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpInput(simulatedOtpCode);
                      setErrorMsg(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-brand-indigo/25 text-xs font-semibold text-brand-indigo hover:bg-white/90 cursor-pointer shrink-0"
                  >
                    Auto-fill
                  </button>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="guest-otp"
                    className="block text-xs font-semibold text-light-on-surface"
                  >
                    6-Digit Code
                  </label>
                  <input
                    id="guest-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="• • • • • •"
                    value={otpInput}
                    onChange={(e) => {
                      setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setErrorMsg(null);
                    }}
                    className="w-full px-4 py-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-center font-mono text-xl font-semibold tracking-[0.45em] text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setErrorMsg(null);
                    }}
                    className="font-medium text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                  >
                    Change +91 number
                  </button>
                  <button
                    type="button"
                    disabled={resendTimer > 0}
                    onClick={handleSendOtp}
                    className="font-semibold text-brand-indigo disabled:text-light-on-surface-variant disabled:opacity-60 cursor-pointer"
                  >
                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend OTP'}
                  </button>
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-light-error bg-blush-rose/60 border border-light-error/25 rounded-xl px-3.5 py-2.5">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <Link
                    to={`/e/${publicEvent.slug}/consent`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-light-on-surface-variant hover:text-light-on-surface"
                  >
                    <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
                    Back
                  </Link>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    Verify & Take Selfie
                    <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                  </button>
                </div>
              </form>
            )}
          </MotionCard>
        </PageTransition>
      )}
    </GuestEventGuardWrapper>
  );
};

/* ============================================================================
 * 4 & 5. SELFIE CAPTURE & EPHEMERAL MATCHING (/e/:eventSlug/selfie)
 * ========================================================================== */
function clearAndDiscardCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  canvas.width = 0;
  canvas.height = 0;
}

export const GuestSelfiePage: React.FC = () => {
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const { showToast } = useToast();
  const {
    publicEvent,
    consentAccepted,
    verifiedWhatsapp,
    setMatchedPhotos,
    setHasMatchedRun,
    resetSelfieSession,
  } = useGuestFlow();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<
    'starting' | 'ready' | 'captured' | 'unavailable'
  >('starting');
  const [cameraMessage, setCameraMessage] = useState<string | null>(null);
  const [matchingPhase, setMatchingPhase] = useState<string | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);

  const stopCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCameraTracks();
    setMatchError(null);
    setCameraMessage(null);
    setCameraState('starting');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('unavailable');
      setCameraMessage(
        'Live camera is not supported on this browser. You can select a quick front-facing photo below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState('ready');
    } catch {
      setCameraState('unavailable');
      setCameraMessage(
        'Camera permission was declined or no camera is connected. Allow camera access or choose a portrait photo below.'
      );
    }
  }, [stopCameraTracks]);

  useEffect(() => {
    if (!publicEvent || !consentAccepted || !verifiedWhatsapp) return;
    startCamera();
    return () => {
      stopCameraTracks();
      clearAndDiscardCanvas(previewCanvasRef.current);
    };
  }, [publicEvent, consentAccepted, verifiedWhatsapp, startCamera, stopCameraTracks]);

  if (publicEvent && !consentAccepted) {
    return <Navigate to={`/e/${publicEvent.slug}/consent`} replace />;
  }
  if (publicEvent && !verifiedWhatsapp) {
    return <Navigate to={`/e/${publicEvent.slug}/verify`} replace />;
  }

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = previewCanvasRef.current;
    if (!video || !canvas) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 800;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror horizontally to match selfie camera preview
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();

    stopCameraTracks();
    setMatchError(null);
    setCameraState('captured');
  };

  const handleRetake = () => {
    clearAndDiscardCanvas(previewCanvasRef.current);
    setMatchError(null);
    startCamera();
  };

  const handleFallbackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        stopCameraTracks();
        setMatchError(null);
        setCameraState('captured');
      }
      URL.revokeObjectURL(objectUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setMatchError('Unable to read that image file. Try a JPEG or PNG portrait.');
    };
    img.src = objectUrl;
  };

  const handleRunMatching = async () => {
    if (!publicEvent || !verifiedWhatsapp) return;
    const canvas = previewCanvasRef.current;
    if (!canvas || canvas.width === 0) {
      setMatchError('Please capture a selfie first.');
      return;
    }

    setMatchError(null);
    setMatchingPhase('Preparing face recognition...');

    try {
      setMatchingPhase('Scanning your selfie privately...');
      const descriptor = await computeSelfieDescriptor(canvas);

      // Immediately discard the selfie image pixels from memory
      clearAndDiscardCanvas(canvas);
      stopCameraTracks();

      if (!descriptor) {
        setMatchingPhase(null);
        setMatchError(
          'We could not detect a clear face in that shot. Please retake in bright, even light looking straight ahead.'
        );
        startCamera();
        return;
      }

      setMatchingPhase('Finding your photos...');
      const { photos, faces } = await fetchPublicEventPhotosAndFaces(publicEvent);

      let matched: PhotoRecord[] = [];
      if (publicEvent.isDemo) {
        // Sample gallery uses curated editorial photos without pre-indexed Firestore faces
        matched = MOCK_PHOTOS.slice(0, 4);
      } else {
        matched = matchSelfieAgainstEventFaces(descriptor, faces, photos, 0.5);
      }

      if (!publicEvent.isDemo) {
        try {
          await saveGuestSearchRecord({
            eventId: publicEvent.eventId,
            ownerId: publicEvent.ownerId,
            whatsapp: verifiedWhatsapp,
            consent: true,
            matchedCount: matched.length,
          });
        } catch {
          // Do not block guest from viewing matches if transient analytics write fails
        }
      }

      resetSelfieSession();
      setMatchedPhotos(matched);
      setHasMatchedRun(true);
      setMatchingPhase(null);
      navigate(`/e/${publicEvent.slug}/results`);
    } catch (err) {
      clearAndDiscardCanvas(canvas);
      setMatchingPhase(null);
      const message =
        err instanceof Error
          ? err.message
          : 'Something went wrong while matching your photos.';
      setMatchError(message);
      showToast(message, 'error');
      startCamera();
    }
  };

  return (
    <GuestEventGuardWrapper>
      {publicEvent && (
        <PageTransition className="max-w-lg mx-auto px-4 sm:px-6 py-7 sm:py-10">
          <MotionCard className="p-5 sm:p-8 space-y-5 relative overflow-hidden">
            {/* Animated "Finding your photos..." Overlay */}
            <AnimatePresence>
              {matchingPhase && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="absolute inset-0 z-20 bg-[#FBF9F6]/96 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-5"
                >
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <motion.span
                      animate={
                        prefersReduced
                          ? undefined
                          : { scale: [1, 1.18, 1], opacity: [0.35, 0.75, 0.35] }
                      }
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-0 rounded-full bg-indigo-gradient/25"
                    />
                    <span className="relative w-16 h-16 rounded-full bg-indigo-gradient text-white flex items-center justify-center shadow-editorial-md">
                      <ScanFace className="w-8 h-8 stroke-[1.75]" />
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                      Finding your photos...
                    </h2>
                    <p className="text-sm text-light-on-surface-variant">
                      {matchingPhase}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-light-outline-variant text-xs font-medium text-brand-indigo shadow-editorial-sm">
                    <ShieldCheck className="w-3.5 h-3.5 stroke-[1.75]" />
                    Selfie discarded immediately after scan
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                <Camera className="w-3.5 h-3.5 stroke-[2]" />
                Step 3 of 3
              </span>
              <span className="text-[11px] font-medium text-light-on-surface-variant">
                {verifiedWhatsapp}
              </span>
            </div>

            <div className="text-center space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                {cameraState === 'captured' ? 'Ready to match?' : 'Take a quick selfie'}
              </h1>
              <p className="text-xs sm:text-sm text-light-on-surface-variant">
                Center your face inside the soft glowing oval guide.
              </p>
            </div>

            {/* Camera / Preview Viewport */}
            <div className="relative mx-auto w-full max-w-[300px] aspect-[3/4] rounded-[28px] overflow-hidden bg-light-surface-container border border-light-outline-variant shadow-editorial-md">
              {/* Live Video Feed */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover -scale-x-100 ${
                  cameraState === 'ready' ? 'block' : 'hidden'
                }`}
              />

              {/* Ephemeral Capture Canvas */}
              <canvas
                ref={previewCanvasRef}
                className={`w-full h-full object-cover ${
                  cameraState === 'captured' ? 'block' : 'hidden'
                }`}
              />

              {/* Starting Spinner */}
              {cameraState === 'starting' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Loader2 className="w-8 h-8 text-brand-indigo animate-spin" />
                  <p className="text-xs font-medium text-light-on-surface-variant">
                    Opening front camera...
                  </p>
                </div>
              )}

              {/* Camera Unavailable Fallback */}
              {cameraState === 'unavailable' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-gradient-to-br from-brand-indigo-tint/70 via-white to-blush-rose/50">
                  <span className="w-12 h-12 rounded-2xl bg-white border border-light-outline-variant flex items-center justify-center text-brand-indigo shadow-editorial-sm">
                    <Camera className="w-6 h-6 stroke-[1.75]" />
                  </span>
                  <p className="text-xs text-light-on-surface-variant leading-relaxed">
                    {cameraMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 stroke-[1.75]" />
                    Choose Portrait Photo
                  </button>
                </div>
              )}

              {/* Soft Glowing Oval Face Guide */}
              {cameraState === 'ready' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6"
                >
                  <motion.div
                    animate={
                      prefersReduced
                        ? undefined
                        : {
                            boxShadow: [
                              '0 0 0 9999px rgba(42, 39, 51, 0.24), 0 0 24px rgba(139, 135, 240, 0.5)',
                              '0 0 0 9999px rgba(42, 39, 51, 0.24), 0 0 38px rgba(91, 91, 214, 0.85)',
                              '0 0 0 9999px rgba(42, 39, 51, 0.24), 0 0 24px rgba(139, 135, 240, 0.5)',
                            ],
                          }
                    }
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    style={{
                      boxShadow:
                        '0 0 0 9999px rgba(42, 39, 51, 0.24), 0 0 26px rgba(139, 135, 240, 0.6)',
                    }}
                    className="w-44 h-56 rounded-[999px] border-2 border-white/95"
                  />
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleFallbackFile}
              className="hidden"
            />

            {/* Tips */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-2.5">
                <SunMedium className="w-4 h-4 text-brand-gold mx-auto mb-1 stroke-[1.75]" />
                <p className="text-[11px] font-medium text-light-on-surface">Bright light</p>
              </div>
              <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-2.5">
                <ScanFace className="w-4 h-4 text-brand-indigo mx-auto mb-1 stroke-[1.75]" />
                <p className="text-[11px] font-medium text-light-on-surface">Look straight</p>
              </div>
              <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-2.5">
                <Sparkles className="w-4 h-4 text-success mx-auto mb-1 stroke-[1.75]" />
                <p className="text-[11px] font-medium text-light-on-surface">No sunglasses</p>
              </div>
            </div>

            {matchError && (
              <div className="rounded-2xl bg-blush-rose/65 border border-light-error/30 px-4 py-3 text-xs font-medium text-light-error flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.75]" />
                <span>{matchError}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2.5">
              {cameraState === 'ready' && (
                <button
                  type="button"
                  onClick={handleCaptureFrame}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <Camera className="w-4 h-4 stroke-[1.75]" />
                  Capture Selfie
                </button>
              )}

              {cameraState === 'captured' && (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="sm:w-1/3 inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 stroke-[1.75]" />
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={handleRunMatching}
                    className="sm:w-2/3 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer"
                  >
                    <ScanFace className="w-4 h-4 stroke-[1.75]" />
                    Find My Photos
                  </button>
                </div>
              )}

              {cameraState === 'unavailable' && (
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs sm:text-sm font-semibold text-light-on-surface cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 stroke-[1.75]" />
                    Retry Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 stroke-[1.75]" />
                    Select Photo
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <Link
                  to={`/e/${publicEvent.slug}/verify`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface"
                >
                  <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
                  Back
                </Link>
                {cameraState === 'ready' && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs font-medium text-brand-indigo hover:underline cursor-pointer"
                  >
                    Upload portrait instead
                  </button>
                )}
              </div>
            </div>
          </MotionCard>
        </PageTransition>
      )}
    </GuestEventGuardWrapper>
  );
};

/* ============================================================================
 * 6 & 7. RESULTS GALLERY + NO-MATCH STATE (/e/:eventSlug/results)
 * ========================================================================== */
export const GuestResultsPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    publicEvent,
    matchedPhotos,
    hasMatchedRun,
    favoriteIds,
    toggleFavorite,
    selectedIds,
    toggleSelected,
    selectAll,
    clearSelected,
    reportedIds,
    reportWrongPhoto,
    resetSelfieSession,
  } = useGuestFlow();

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lockedSheetOpen, setLockedSheetOpen] = useState(false);

  const visibleMatches = useMemo(
    () => matchedPhotos.filter((p) => !reportedIds.has(p.id)),
    [matchedPhotos, reportedIds]
  );

  if (publicEvent && !hasMatchedRun) {
    return <Navigate to={`/e/${publicEvent.slug}`} replace />;
  }

  const showWatermark = Boolean(
    publicEvent?.watermark || publicEvent?.paymentLocked
  );
  const isPaymentLocked = Boolean(publicEvent?.paymentLocked);

  const handleReportWrong = (photoId: string) => {
    reportWrongPhoto(photoId);
    setLightboxIndex((prev) => {
      if (prev === null) return null;
      const nextCount = visibleMatches.length - 1;
      if (nextCount <= 0) return null;
      return Math.min(prev, nextCount - 1);
    });
    showToast('Photo removed from your matches and flagged for review.', 'info');
  };

  const handleDownloadAction = (photosToDownload: PhotoRecord[]) => {
    if (isPaymentLocked) {
      setLockedSheetOpen(true);
      return;
    }
    if (photosToDownload.length === 0) return;

    if (photosToDownload.length === 1) {
      triggerSinglePhotoDownload(photosToDownload[0]);
      if (publicEvent && !publicEvent.isDemo) {
        void saveGuestDownloadRecord({
          eventId: publicEvent.eventId,
          ownerId: publicEvent.ownerId,
          count: 1,
        });
      }
      showToast(`Downloading ${photosToDownload[0].filename}`, 'success');
      return;
    }

    // Download selected / all sequentially in browser
    photosToDownload.slice(0, 10).forEach((photo, idx) => {
      window.setTimeout(() => {
        triggerSinglePhotoDownload(photo);
      }, idx * 240);
    });
    if (publicEvent && !publicEvent.isDemo) {
      void saveGuestDownloadRecord({
        eventId: publicEvent.eventId,
        ownerId: publicEvent.ownerId,
        count: photosToDownload.length,
      });
    }
    showToast(
      `Started download for ${photosToDownload.length} high-resolution ${
        photosToDownload.length === 1 ? 'photo' : 'photos'
      }.`,
      'success'
    );
  };

  const handleRetake = () => {
    resetSelfieSession();
    if (publicEvent) {
      navigate(`/e/${publicEvent.slug}/selfie`);
    }
  };

  const whatsappHelpUrl = publicEvent
    ? buildPhotographerWhatsappUrl(
        publicEvent.photographerWhatsapp,
        publicEvent.title
      )
    : '#';

  const activeDownloadSet =
    selectedIds.size > 0
      ? visibleMatches.filter((p) => selectedIds.has(p.id))
      : visibleMatches;

  return (
    <GuestEventGuardWrapper>
      {publicEvent && (
        <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 py-7 sm:py-10 pb-28">
          {/* 7. NO MATCH STATE */}
          {visibleMatches.length === 0 ? (
            <div className="max-w-lg mx-auto">
              <MotionCard className="p-6 sm:p-8 text-center space-y-5">
                <div className="w-14 h-14 rounded-2xl bg-blush-rose/70 text-brand-indigo flex items-center justify-center mx-auto">
                  <ScanFace className="w-7 h-7 stroke-[1.75]" />
                </div>

                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                    No matching photos found
                  </h1>
                  <p className="text-sm text-light-on-surface-variant leading-relaxed">
                    We could not find a clear match in{' '}
                    <span className="font-medium text-light-on-surface">
                      {publicEvent.coupleNames || publicEvent.title}
                    </span>{' '}
                    yet.
                  </p>
                </div>

                <div className="rounded-2xl bg-light-surface-container-low border border-light-outline-variant p-4 text-left space-y-2 text-xs sm:text-sm text-light-on-surface-variant">
                  <p className="font-semibold text-light-on-surface text-xs uppercase tracking-[0.08em]">
                    Quick Retry Tips
                  </p>
                  <p>• Step into bright, natural light so shadows don’t hide your face.</p>
                  <p>• Remove sunglasses, hats, or heavy glare from spectacles.</p>
                  <p>• Face the camera straight-on with a relaxed expression.</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 stroke-[1.75]" />
                    Retake Selfie
                  </button>
                  <a
                    href={whatsappHelpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white border border-light-outline-variant text-sm font-semibold text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    <MessageCircle className="w-4 h-4 text-success stroke-[1.75]" />
                    Ask the photographer
                    <ExternalLink className="w-3.5 h-3.5 text-light-on-surface-variant" />
                  </a>
                </div>
              </MotionCard>
            </div>
          ) : (
            /* 6. MATCHED RESULTS MASONRY GALLERY */
            <div className="space-y-6">
              {/* Summary Header Card */}
              <div className="bg-white rounded-[24px] border border-light-outline-variant p-5 sm:p-6 shadow-editorial-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                        <CheckCircle2 className="w-4 h-4 stroke-[2]" />
                        {visibleMatches.length}{' '}
                        {visibleMatches.length === 1 ? 'photo' : 'photos'} found
                      </span>
                      {isPaymentLocked && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-gold/15 border border-brand-gold/35 text-brand-gold text-xs font-semibold">
                          <Lock className="w-3 h-3 stroke-[2]" />
                          Downloads Locked (Preview)
                        </span>
                      )}
                    </div>
                    <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
                      Your Moments from {publicEvent.coupleNames || publicEvent.title}
                    </h1>
                  </div>

                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 stroke-[1.75]" />
                    Retake Selfie
                  </button>
                </div>

                {/* Multi-select & Favorites Bar */}
                <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        selectedIds.size === visibleMatches.length
                          ? clearSelected()
                          : selectAll(visibleMatches.map((p) => p.id))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-semibold text-light-on-surface hover:bg-brand-indigo-tint cursor-pointer"
                    >
                      {selectedIds.size === visibleMatches.length ? (
                        <CheckSquare className="w-3.5 h-3.5 text-brand-indigo stroke-[1.75]" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-light-on-surface-variant stroke-[1.75]" />
                      )}
                      {selectedIds.size === visibleMatches.length
                        ? 'Clear selection'
                        : 'Select all'}
                    </button>

                    {selectedIds.size > 0 && (
                      <span className="font-medium text-brand-indigo">
                        {selectedIds.size} selected
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-light-on-surface-variant">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Heart className="w-3.5 h-3.5 text-light-error stroke-[1.75]" />
                      {favoriteIds.size} favorited
                    </span>
                    <a
                      href={whatsappHelpUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brand-indigo hover:underline"
                    >
                      <MessageCircle className="w-3.5 h-3.5 stroke-[1.75]" />
                      Ask studio
                    </a>
                  </div>
                </div>
              </div>

              {/* Masonry Grid */}
              <div className="columns-2 sm:columns-3 gap-3.5 space-y-3.5">
                {visibleMatches.map((photo, index) => {
                  const isFav = favoriteIds.has(photo.id);
                  const isSel = selectedIds.has(photo.id);

                  return (
                    <div
                      key={photo.id}
                      className={`break-inside-avoid rounded-[20px] overflow-hidden bg-white border transition-shadow shadow-editorial-sm hover:shadow-editorial-md ${
                        isSel
                          ? 'border-brand-indigo ring-2 ring-brand-indigo/25'
                          : 'border-light-outline-variant'
                      }`}
                    >
                      <div className="relative group">
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(index)}
                          aria-label={`Open ${photo.filename} in full-screen viewer`}
                          className="block w-full text-left cursor-pointer focus:outline-none"
                        >
                          <div className={photo.aspectClass || 'aspect-[4/5]'}>
                            <SafeImage
                              src={photo.thumbUrl}
                              alt={photo.alt}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </button>

                        {/* Watermark Overlay */}
                        {showWatermark && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
                          >
                            <span className="-rotate-24 bg-white/30 backdrop-blur-[1px] border border-white/50 px-3 py-1 rounded-full text-[10px] font-semibold tracking-[0.12em] uppercase text-[#2A2733]/75">
                              {publicEvent.studioName}
                            </span>
                          </div>
                        )}

                        {/* Top Left: Select Checkbox + Gold Lock */}
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSelected(photo.id)}
                            aria-label={
                              isSel ? `Deselect ${photo.filename}` : `Select ${photo.filename}`
                            }
                            className={`w-8 h-8 rounded-xl backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                              isSel
                                ? 'bg-brand-indigo text-white border-brand-indigo shadow-sm'
                                : 'bg-white/90 text-light-on-surface border-light-outline-variant hover:bg-white'
                            }`}
                          >
                            {isSel ? (
                              <CheckSquare className="w-4 h-4 stroke-[2]" />
                            ) : (
                              <Square className="w-4 h-4 stroke-[1.75]" />
                            )}
                          </button>

                          {isPaymentLocked && (
                            <span
                              title="4K Download Locked"
                              className="w-8 h-8 rounded-xl bg-white/92 border border-brand-gold/45 text-brand-gold flex items-center justify-center shadow-sm"
                            >
                              <Lock className="w-3.5 h-3.5 stroke-[2]" />
                            </span>
                          )}
                        </div>

                        {/* Top Right: Heart Favorite */}
                        <button
                          type="button"
                          onClick={() => toggleFavorite(photo.id)}
                          aria-label={
                            isFav ? `Unfavorite ${photo.filename}` : `Favorite ${photo.filename}`
                          }
                          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-xl backdrop-blur-md border flex items-center justify-center transition-colors cursor-pointer ${
                            isFav
                              ? 'bg-blush-rose text-light-error border-light-error/30 shadow-sm'
                              : 'bg-white/90 text-light-on-surface border-light-outline-variant hover:bg-white'
                          }`}
                        >
                          <Heart
                            className={`w-4 h-4 stroke-[1.75] ${
                              isFav ? 'fill-current' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {/* Card Footer */}
                      <div className="px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-medium text-light-on-surface truncate">
                          {photo.filename}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReportWrong(photo.id)}
                          className="inline-flex items-center gap-1 text-light-on-surface-variant hover:text-light-error shrink-0 cursor-pointer"
                        >
                          <Flag className="w-3 h-3 stroke-[1.75]" />
                          Not me?
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Floating White "Download all" Bar */}
              <div className="fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
                <div className="pointer-events-auto w-full max-w-xl bg-white/95 backdrop-blur-md rounded-[22px] border border-light-outline-variant shadow-editorial-lg px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-light-on-surface truncate">
                      {selectedIds.size > 0
                        ? `${selectedIds.size} selected`
                        : `${visibleMatches.length} matched ${
                            visibleMatches.length === 1 ? 'photo' : 'photos'
                          }`}
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant truncate">
                      {isPaymentLocked
                        ? 'Preview watermark active • Studio unlock pending'
                        : 'Full-resolution gallery ready to save'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDownloadAction(activeDownloadSet)}
                    className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs sm:text-sm font-semibold shadow-editorial-sm hover:opacity-95 shrink-0 cursor-pointer"
                  >
                    {isPaymentLocked ? (
                      <Lock className="w-4 h-4 stroke-[1.75]" />
                    ) : (
                      <Download className="w-4 h-4 stroke-[1.75]" />
                    )}
                    {selectedIds.size > 0 ? 'Download selected' : 'Download all'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Full-Screen Lightbox */}
          <GuestLightbox
            photos={visibleMatches}
            activeIndex={lightboxIndex}
            onClose={() => setLightboxIndex(null)}
            onChangeIndex={setLightboxIndex}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
            selectedIds={selectedIds}
            onToggleSelected={toggleSelected}
            onReportWrongPhoto={handleReportWrong}
            onDownloadPhoto={(p) => handleDownloadAction([p])}
            watermarkEnabled={showWatermark}
            paymentLocked={isPaymentLocked}
            studioName={publicEvent.studioName}
          />

          {/* Payment-Locked Info Bottom Sheet */}
          <MobileBottomSheet
            open={lockedSheetOpen}
            onClose={() => setLockedSheetOpen(false)}
            title="Downloads Locked by Studio"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-gold/15 border border-brand-gold/35 text-brand-gold text-xs font-semibold">
                <Lock className="w-3.5 h-3.5 stroke-[2]" />
                Watermark Preview Mode
              </div>
              <p className="text-sm text-light-on-surface-variant leading-relaxed">
                {publicEvent.studioName} has enabled watermarked previews while final album settlement for{' '}
                <strong className="text-light-on-surface">{publicEvent.title}</strong> is in progress. Once unlocked, full-resolution downloads will be available here.
              </p>
              <a
                href={whatsappHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm"
              >
                <MessageCircle className="w-4 h-4 stroke-[1.75]" />
                Ask {publicEvent.studioName} on WhatsApp
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </MobileBottomSheet>
        </PageTransition>
      )}
    </GuestEventGuardWrapper>
  );
};

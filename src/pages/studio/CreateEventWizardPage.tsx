import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FolderOpen,
  HelpCircle,
  IndianRupee,
  Loader2,
  Lock,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { DriveFileItem } from '../../types';
import {
  DriveApiError,
  extractDriveFolderId,
  fetchDriveFolderImages,
  getDriveThumbnailUrl,
} from '../../services/googleDrive';
import { createEventWithDrivePhotos } from '../../services/eventsFirestore';
import {
  MotionCard,
  PageTransition,
  SafeImage,
  formatInr,
} from '../../components/ui/DesignPrimitives';

type WizardStep = 1 | 2 | 3 | 4;
type DriveStatus = 'idle' | 'checking' | 'success' | 'error';

const STEPS: { id: WizardStep; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 1, title: 'Event Details', subtitle: 'Ceremony & privacy', icon: Calendar },
  { id: 2, title: 'Client Details', subtitle: 'Host & WhatsApp', icon: User },
  { id: 3, title: 'Package & Pricing', subtitle: 'Album & UPI rules', icon: IndianRupee },
  { id: 4, title: 'Google Drive', subtitle: 'Import & scan photos', icon: FolderOpen },
];

const SCHEDULE_PRESETS = [
  '50% booking advance, 30% on shoot day, 20% before 4K download',
  '40% booking advance, 60% on final gallery delivery via UPI',
  '100% full package settled prior to shoot',
];

function getDefaultDeleteDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return d.toISOString().slice(0, 10);
}

export const CreateEventWizardPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();

  const [step, setStep] = useState<WizardStep>(1);
  const [direction, setDirection] = useState<1 | -1>(1);

  // Step 1: Event details
  const [title, setTitle] = useState('');
  const [coupleNames, setCoupleNames] = useState('');
  const [city, setCity] = useState('Pune');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [faceDeleteDate, setFaceDeleteDate] = useState(getDefaultDeleteDate);
  const [watermark, setWatermark] = useState(true);

  // Step 2: Client details
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('+91 ');
  const [clientEmail, setClientEmail] = useState('');

  // Step 3: Package and pricing
  const [albumLimit, setAlbumLimit] = useState(80);
  const [extraPhotoPrice, setExtraPhotoPrice] = useState(250);
  const [totalAmount, setTotalAmount] = useState(185000);
  const [paidAmount, setPaidAmount] = useState(110000);
  const [paymentLocked, setPaymentLocked] = useState(true);
  const [paymentSchedule, setPaymentSchedule] = useState(SCHEDULE_PRESETS[0]);

  // Step 4: Connect Google Drive
  const [driveLink, setDriveLink] = useState('');
  const [driveStatus, setDriveStatus] = useState<DriveStatus>('idle');
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFolderId, setDriveFolderId] = useState('');
  const [driveFolderName, setDriveFolderName] = useState('');
  const [scannedCount, setScannedCount] = useState(0);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);

  // Form & Save state
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{ saved: number; total: number } | null>(null);

  const balanceDue = useMemo(
    () => Math.max(0, (Number(totalAmount) || 0) - (Number(paidAmount) || 0)),
    [totalAmount, paidAmount]
  );

  const previewSlug = useMemo(() => {
    const cleaned = (title || 'your-wedding-event')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return cleaned || 'wedding-gallery';
  }, [title]);

  const validateCurrentStep = (): boolean => {
    setStepError(null);
    if (step === 1) {
      if (!title.trim()) {
        setStepError('Please enter an event title (e.g. Priya & Rohan — Sharma Wedding).');
        return false;
      }
      if (!date.trim()) {
        setStepError('Please choose the primary event date.');
        return false;
      }
    } else if (step === 2) {
      if (!clientName.trim()) {
        setStepError('Please enter the primary client or host name.');
        return false;
      }
      const digits = clientPhone.replace(/\D/g, '');
      if (digits.length < 10) {
        setStepError('Please enter a valid 10-digit WhatsApp phone number.');
        return false;
      }
      if (clientEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
        setStepError('Please enter a valid client email address or leave it blank.');
        return false;
      }
    } else if (step === 3) {
      if (albumLimit < 0 || albumLimit > 5000) {
        setStepError('Album photo limit must be between 0 and 5,000.');
        return false;
      }
      if (totalAmount < 0 || paidAmount < 0 || extraPhotoPrice < 0) {
        setStepError('Pricing amounts in INR cannot be negative.');
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateCurrentStep()) return;
    setDirection(1);
    setStep((prev) => (prev < 4 ? ((prev + 1) as WizardStep) : prev));
  };

  const goBack = () => {
    setStepError(null);
    setDirection(-1);
    setStep((prev) => (prev > 1 ? ((prev - 1) as WizardStep) : prev));
  };

  const handleCheckDriveFolder = async () => {
    setDriveError(null);
    const extracted = extractDriveFolderId(driveLink);
    if (!extracted) {
      setDriveStatus('error');
      setDriveError(
        'Could not find a folder ID in that link. Supported formats: drive.google.com/drive/folders/ID or drive.google.com/open?id=ID'
      );
      return;
    }

    setDriveFolderId(extracted);
    setDriveStatus('checking');
    setScannedCount(0);
    setDriveFiles([]);

    try {
      const result = await fetchDriveFolderImages(extracted, (count) => {
        setScannedCount(count);
      });
      setDriveFolderName(result.folderName);
      setDriveFiles(result.files);
      setScannedCount(result.files.length);
      setDriveStatus('success');

      if (result.files.length === 0) {
        showToast('Folder is public, but no image files were found inside.', 'info');
      } else {
        showToast(
          `Folder connected, ${result.files.length.toLocaleString('en-IN')} photos found`,
          'success'
        );
      }
    } catch (error) {
      setDriveStatus('error');
      if (error instanceof DriveApiError) {
        setDriveError(error.message);
      } else {
        setDriveError(
          'Unexpected error checking Google Drive folder. Please confirm sharing permissions and retry.'
        );
      }
    }
  };

  const handleCreateEvent = async () => {
    const ownerId = profile?.id || user?.uid;
    if (!ownerId) {
      showToast('Please sign in to your studio account before saving an event.', 'error');
      return;
    }
    if (driveStatus !== 'success' || !driveFolderId) {
      setDriveError('Please verify and connect a public Google Drive folder before creating the event.');
      return;
    }

    setSaving(true);
    setSaveProgress({ saved: 0, total: driveFiles.length });

    try {
      const created = await createEventWithDrivePhotos(
        {
          ownerId,
          studioName: profile?.studioName || profile?.name || 'FaceFolio Studio',
          title,
          coupleNames: coupleNames || title,
          city,
          date,
          watermark,
          faceDeleteDate,
          clientName,
          clientPhone,
          clientEmail,
          albumLimit,
          extraPhotoPrice,
          totalAmount,
          paidAmount,
          paymentLocked,
          paymentSchedule,
          driveFolderId,
          driveLink,
          files: driveFiles,
        },
        (saved, total) => setSaveProgress({ saved, total })
      );

      showToast(
        `Event "${created.title}" created with ${driveFiles.length.toLocaleString('en-IN')} photos`,
        'success'
      );
      navigate(`/app/events/${created.id}`, { replace: true });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to save event to Firestore. Please try again.';
      setDriveError(message);
      showToast('Failed to save event to Firestore', 'error');
    } finally {
      setSaving(false);
      setSaveProgress(null);
    }
  };

  const firstSix = driveFiles.slice(0, 6);

  return (
    <PageTransition className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/app/events"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-light-on-surface-variant hover:text-light-on-surface mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.75]" />
            Back to Events
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Create Wedding Event
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Set up client proofing, UPI payment rules, and connect your Google Drive folder.
          </p>
        </div>

        <div className="text-xs text-light-on-surface-variant bg-white border border-light-outline-variant rounded-2xl px-3.5 py-2 shadow-editorial-sm self-start sm:self-auto">
          Gallery URL: <span className="font-mono text-brand-indigo font-medium">/g/{previewSlug}</span>
        </div>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="bg-white rounded-[20px] border border-light-outline-variant p-4 sm:p-5 shadow-editorial-sm">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((item) => {
            const Icon = item.icon;
            const isActive = step === item.id;
            const isDone = step > item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step) {
                    setStepError(null);
                    setDirection(-1);
                    setStep(item.id);
                  }
                }}
                disabled={item.id > step}
                className={`flex items-center gap-3 p-2.5 rounded-2xl text-left transition-colors ${
                  isActive
                    ? 'bg-brand-indigo-tint border border-brand-indigo/25'
                    : isDone
                      ? 'bg-success/8 border border-success/20 cursor-pointer hover:bg-success/12'
                      : 'bg-light-surface-container-low border border-transparent opacity-65'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-indigo-gradient text-white'
                      : isDone
                        ? 'bg-success text-white'
                        : 'bg-white text-light-on-surface-variant border border-light-outline-variant'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-4 h-4 stroke-[2.25]" />
                  ) : (
                    <Icon className="w-4 h-4 stroke-[1.75]" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-light-on-surface truncate">
                    {item.id}. {item.title}
                  </p>
                  <p className="text-[11px] text-light-on-surface-variant truncate">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Step Validation Banner */}
      {stepError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-2xl bg-blush-rose border border-light-error/30 text-light-on-error-container text-sm"
        >
          <AlertCircle className="w-4 h-4 text-light-error shrink-0 mt-0.5 stroke-[1.75]" />
          <span>{stepError}</span>
        </div>
      )}

      {/* Animated Step Body */}
      <MotionCard className="p-6 sm:p-8 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, x: direction * 20 }
            }
            animate={{ opacity: 1, x: 0 }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, x: direction * -20 }
            }
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                    1. Event Details
                  </h2>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    Name the celebration and configure guest preview privacy.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="evt-title" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Event Title *
                    </label>
                    <input
                      id="evt-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Priya & Rohan — Sharma Wedding"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="evt-couple" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Couple / Family Names
                    </label>
                    <input
                      id="evt-couple"
                      type="text"
                      value={coupleNames}
                      onChange={(e) => setCoupleNames(e.target.value)}
                      placeholder="e.g. Priya Kulkarni & Rohan Sharma"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="evt-city" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      City / Venue
                    </label>
                    <input
                      id="evt-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Pune, Maharashtra"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="evt-date" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Wedding / Event Date *
                    </label>
                    <input
                      id="evt-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="evt-delete-date" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Face Biometric Auto-Delete Date (DPDP)
                    </label>
                    <input
                      id="evt-delete-date"
                      type="date"
                      value={faceDeleteDate}
                      onChange={(e) => setFaceDeleteDate(e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermark}
                    onChange={(e) => setWatermark(e.target.checked)}
                    className="mt-0.5 accent-[#5B5BD6] w-4 h-4"
                  />
                  <div>
                    <p className="text-sm font-semibold text-light-on-surface">
                      Show subtle studio watermark on guest previews
                    </p>
                    <p className="text-xs text-light-on-surface-variant mt-0.5">
                      Protects proofing frames until guests or couples download authorized originals.
                    </p>
                  </div>
                </label>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                    2. Client Details
                  </h2>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    Used for private gallery delivery, WhatsApp invites, and GST invoices.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="client-name" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Primary Client / Host Name *
                    </label>
                    <input
                      id="client-name"
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="client-phone" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      WhatsApp Phone Number *
                    </label>
                    <input
                      id="client-phone"
                      type="tel"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="+91 98204 11408"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="client-email" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Client Email (for GST Invoice)
                    </label>
                    <input
                      id="client-email"
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="sharma.family@example.in"
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                    3. Package & Pricing
                  </h2>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    Configure album selection limits, extra print pricing in INR, and UPI settlement rules.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pkg-album-limit" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Album Photo Limit (Included Photos)
                    </label>
                    <input
                      id="pkg-album-limit"
                      type="number"
                      min={0}
                      max={5000}
                      value={albumLimit}
                      onChange={(e) => setAlbumLimit(Number(e.target.value))}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="pkg-extra-price" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Extra Photo Price (₹ INR / photo)
                    </label>
                    <input
                      id="pkg-extra-price"
                      type="number"
                      min={0}
                      value={extraPhotoPrice}
                      onChange={(e) => setExtraPhotoPrice(Number(e.target.value))}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="pkg-total" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Total Package Value (₹ INR incl. GST)
                    </label>
                    <input
                      id="pkg-total"
                      type="number"
                      min={0}
                      value={totalAmount}
                      onChange={(e) => setTotalAmount(Number(e.target.value))}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div>
                    <label htmlFor="pkg-paid" className="block text-xs font-semibold text-light-on-surface mb-1.5">
                      Advance Received via UPI (₹ INR)
                    </label>
                    <input
                      id="pkg-paid"
                      type="number"
                      min={0}
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(Number(e.target.value))}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <label htmlFor="pkg-schedule" className="block text-xs font-semibold text-light-on-surface">
                      Payment Schedule
                    </label>
                    <input
                      id="pkg-schedule"
                      type="text"
                      value={paymentSchedule}
                      onChange={(e) => setPaymentSchedule(e.target.value)}
                      maxLength={300}
                      className="w-full px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                    />
                    <div className="flex flex-wrap gap-2 pt-1">
                      {SCHEDULE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setPaymentSchedule(preset)}
                          className="text-[11px] px-3 py-1 rounded-xl bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-brand-indigo hover:border-brand-indigo/30 transition-colors cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-brand-indigo-tint/60 border border-brand-indigo/20">
                  <div>
                    <p className="text-xs font-medium text-light-on-surface-variant">
                      Remaining Client Balance Due
                    </p>
                    <p className="font-display text-2xl font-semibold text-brand-indigo tabular-nums">
                      {formatInr(balanceDue)}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-light-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paymentLocked}
                      onChange={(e) => setPaymentLocked(e.target.checked)}
                      className="accent-[#5B5BD6] w-4 h-4"
                    />
                    <Lock className="w-4 h-4 text-brand-gold stroke-[1.75]" />
                    Lock 4K downloads until balance cleared
                  </label>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                    4. Connect Google Drive Folder
                  </h2>
                  <p className="text-sm text-light-on-surface-variant mt-1">
                    Paste your shared Google Drive folder URL to index every JPEG/PNG without re-uploading.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="url"
                    value={driveLink}
                    onChange={(e) => {
                      setDriveLink(e.target.value);
                      if (driveStatus !== 'idle') {
                        setDriveStatus('idle');
                        setDriveError(null);
                      }
                    }}
                    placeholder="https://drive.google.com/drive/folders/1AbCdEf... or ?id=..."
                    className="flex-1 px-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                  />
                  <button
                    type="button"
                    disabled={driveStatus === 'checking' || saving}
                    onClick={handleCheckDriveFolder}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer shrink-0"
                  >
                    {driveStatus === 'checking' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin stroke-[2]" />
                        Checking link...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 stroke-[1.75]" />
                        Check Folder
                      </>
                    )}
                  </button>
                </div>

                {/* Live Validation States */}
                {driveStatus === 'checking' && (
                  <div className="space-y-4 p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-sm font-medium text-brand-indigo">
                        <Loader2 className="w-4 h-4 animate-spin stroke-[2]" />
                        <span>
                          Checking link and indexing photos
                          {scannedCount > 0 ? ` (${scannedCount.toLocaleString('en-IN')} found so far...)` : '...'}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} className="aspect-square rounded-2xl skeleton-shimmer" />
                      ))}
                    </div>
                  </div>
                )}

                {driveStatus === 'error' && driveError && (
                  <div
                    role="alert"
                    className="p-4 sm:p-5 rounded-2xl bg-blush-rose border border-light-error/30 space-y-2"
                  >
                    <div className="flex items-start gap-2.5 text-light-on-error-container">
                      <AlertCircle className="w-5 h-5 text-light-error shrink-0 mt-0.5 stroke-[1.75]" />
                      <div>
                        <p className="text-sm font-semibold">Folder Check Failed</p>
                        <p className="text-xs sm:text-sm mt-0.5 leading-relaxed">{driveError}</p>
                      </div>
                    </div>
                  </div>
                )}

                {driveStatus === 'success' && (
                  <div className="p-5 rounded-2xl bg-success/8 border border-success/25 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-success">
                        <CheckCircle2 className="w-5 h-5 stroke-[2]" />
                        <span className="text-sm font-semibold text-light-on-surface tabular-nums">
                          Folder connected, {driveFiles.length.toLocaleString('en-IN')} photos found
                        </span>
                      </div>
                      <span className="text-xs text-light-on-surface-variant truncate">
                        {driveFolderName}
                      </span>
                    </div>

                    {firstSix.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-light-on-surface-variant">
                          Preview strip (first {firstSix.length} Drive thumbnails):
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                          {firstSix.map((file) => (
                            <div
                              key={file.id}
                              className="aspect-square rounded-2xl overflow-hidden bg-white border border-light-outline-variant shadow-editorial-sm"
                            >
                              <SafeImage
                                src={getDriveThumbnailUrl(file.id, 800)}
                                alt={file.name}
                                fallbackLabel={file.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-light-on-surface-variant">
                        This folder is accessible, but it currently contains 0 image files. You can still create the event and sync photos later.
                      </p>
                    )}
                  </div>
                )}

                {/* Saving Progress Bar */}
                {saving && saveProgress && (
                  <div className="p-4 rounded-2xl bg-brand-indigo-tint/70 border border-brand-indigo/25 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-brand-indigo">
                      <span>Saving event & indexing photos in Firestore...</span>
                      <span className="tabular-nums">
                        {saveProgress.saved.toLocaleString('en-IN')} / {saveProgress.total.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white overflow-hidden">
                      <div
                        className="h-full bg-indigo-gradient transition-all duration-200"
                        style={{
                          width: `${
                            saveProgress.total > 0
                              ? Math.round((saveProgress.saved / saveProgress.total) * 100)
                              : 100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Help Card */}
                <div className="p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-brand-gold">
                    <HelpCircle className="w-4 h-4 stroke-[1.75]" />
                    How to share your Google Drive folder
                  </div>
                  <ol className="text-xs sm:text-sm text-light-on-surface-variant space-y-1.5 list-decimal list-inside leading-relaxed">
                    <li>Open the wedding photo folder in <span className="font-medium text-light-on-surface">Google Drive</span>.</li>
                    <li>Click the three dots or right-click the folder and select <span className="font-medium text-light-on-surface">Share</span>.</li>
                    <li>Under <span className="font-medium text-light-on-surface">General access</span>, switch from Restricted to <span className="font-medium text-light-on-surface">Anyone with the link</span> as <span className="font-medium text-light-on-surface">Viewer</span>.</li>
                    <li>Click <span className="font-medium text-light-on-surface">Copy link</span> and paste it above (works with both <code className="font-mono text-xs">/folders/...</code> and <code className="font-mono text-xs">?id=...</code>).</li>
                  </ol>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Wizard Footer Controls */}
        <div className="mt-8 pt-6 border-t border-light-outline-variant flex items-center justify-between gap-4">
          {step > 1 ? (
            <button
              type="button"
              disabled={saving}
              onClick={goBack}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-light-outline-variant bg-white text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
              Previous
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity cursor-pointer"
            >
              Continue
              <ArrowRight className="w-4 h-4 stroke-[1.75]" />
            </button>
          ) : (
            <button
              type="button"
              disabled={driveStatus !== 'success' || saving}
              onClick={handleCreateEvent}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin stroke-[2]" />
                  Creating Event...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 stroke-[2]" />
                  Create Event & Save Photos
                </>
              )}
            </button>
          )}
        </div>
      </MotionCard>
    </PageTransition>
  );
};

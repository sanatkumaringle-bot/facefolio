import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  MotionCard,
  PageTransition,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { MOCK_EVENTS } from '../../data/mockData';
import { fetchStudioEvents } from '../../services/eventsFirestore';
import { updateStudioPlanInFirestore } from '../../services/studioWorkspace';
import { UserPlan, WeddingEvent } from '../../types';

interface BillingPlanOption {
  id: Extract<UserPlan, 'free' | 'pro' | 'studio' | 'per_event'>;
  name: string;
  priceLabel: string;
  cycleLabel: string;
  amountInr: number;
  tagline: string;
  eventsLimit: number | null;
  photosLimit: number;
  scansLimit: number;
  popular?: boolean;
  features: string[];
}

const STUDIO_PLANS: BillingPlanOption[] = [
  {
    id: 'free',
    name: 'Free',
    priceLabel: '₹0',
    cycleLabel: '/month',
    amountInr: 0,
    tagline: 'Try FaceFolio AI selfie search on intimate shoots.',
    eventsLimit: 2,
    photosLimit: 500,
    scansLimit: 250,
    features: [
      'Up to 2 active wedding galleries',
      '500 indexed Google Drive photos',
      'AI guest selfie discovery + QR poster',
      'Client proofing & album limit counter',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceLabel: '₹799',
    cycleLabel: '/month',
    amountInr: 799,
    tagline: 'Built for solo candid & wedding photographers.',
    eventsLimit: 15,
    photosLimit: 25000,
    scansLimit: 10000,
    features: [
      'Up to 15 active wedding galleries',
      '25,000 indexed Drive photos',
      'GST & non-GST PDF invoicing + UPI links',
      'Leads Kanban CRM & Muhurat shoot calendar',
    ],
  },
  {
    id: 'studio',
    name: 'Studio',
    priceLabel: '₹1,999',
    cycleLabel: '/month',
    amountInr: 1999,
    tagline: 'Unlimited scale for multi-crew Indian wedding houses.',
    eventsLimit: null,
    photosLimit: 150000,
    scansLimit: 75000,
    popular: true,
    features: [
      'Unlimited wedding galleries & ceremonies',
      '1,50,000 indexed 4K photos',
      'Custom public portfolio at /p/your-studio',
      'RAW upsell unlocks, OTP contracts & priority support',
    ],
  },
  {
    id: 'per_event',
    name: 'Per-event',
    priceLabel: '₹299',
    cycleLabel: '/event',
    amountInr: 299,
    tagline: 'Zero monthly commitment — unlock one big fat wedding.',
    eventsLimit: 5,
    photosLimit: 10000,
    scansLimit: 5000,
    features: [
      '₹299 one-time pass per full wedding gallery',
      'Up to 10,000 photos in a single Drive folder',
      'WhatsApp guest verification & A4 QR poster',
      'Payment lock, Razorpay/UPI & album proofing',
    ],
  },
];

function normalizeActivePlan(
  rawPlan?: UserPlan
): 'free' | 'pro' | 'studio' | 'per_event' {
  if (rawPlan === 'pro') return 'pro';
  if (rawPlan === 'studio' || rawPlan === 'atelier') return 'studio';
  if (rawPlan === 'per_event') return 'per_event';
  return 'free';
}

export const StudioBillingPage: React.FC = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const ownerId = profile?.id || user?.uid || '';

  const [events, setEvents] = useState<WeddingEvent[]>(MOCK_EVENTS);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<BillingPlanOption | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingUsage(true);
      try {
        const fetched = ownerId ? await fetchStudioEvents(ownerId) : [];
        if (!active) return;
        setEvents(fetched.length > 0 ? fetched : MOCK_EVENTS);
      } catch {
        if (!active) return;
        setEvents(MOCK_EVENTS);
      } finally {
        if (active) setLoadingUsage(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [ownerId]);

  const activePlanId = normalizeActivePlan(profile?.plan);
  const currentPlanMeta =
    STUDIO_PLANS.find((p) => p.id === activePlanId) || STUDIO_PLANS[0];

  const usage = useMemo(() => {
    const eventsCount = events.length;
    const photosCount = events.reduce((sum, e) => sum + (e.photoCount || 0), 0);
    const scansCount = events.reduce((sum, e) => sum + (e.guestsScanned || 0), 0);
    return { eventsCount, photosCount, scansCount };
  }, [events]);

  const handleSelectPlan = async (plan: BillingPlanOption) => {
    if (plan.id === activePlanId) {
      showToast(`You are already on the ${plan.name} plan.`, 'info');
      return;
    }
    if (plan.amountInr === 0) {
      await applyPlanSwitch(plan);
      return;
    }
    setCheckoutPlan(plan);
  };

  const applyPlanSwitch = async (plan: BillingPlanOption) => {
    setSwitching(true);
    try {
      if (user?.uid) {
        await updateStudioPlanInFirestore(user.uid, plan.id);
        await refreshProfile();
      }
      showToast(
        plan.amountInr === 0
          ? `Switched studio workspace to ${plan.name} plan.`
          : `Razorpay test payment verified • ${plan.name} plan activated!`,
        'success'
      );
      setCheckoutPlan(null);
    } catch {
      showToast('Could not update subscription plan. Please try again.', 'error');
    } finally {
      setSwitching(false);
    }
  };

  const eventsPct = currentPlanMeta.eventsLimit
    ? Math.min(100, Math.round((usage.eventsCount / currentPlanMeta.eventsLimit) * 100))
    : Math.min(100, Math.round((usage.eventsCount / 50) * 100));
  const photosPct = Math.min(
    100,
    Math.round((usage.photosCount / currentPlanMeta.photosLimit) * 100)
  );
  const scansPct = Math.min(
    100,
    Math.round((usage.scansCount / currentPlanMeta.scansLimit) * 100)
  );

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-indigo mb-1">
            Billing & Usage
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Studio Plan & Quota Meter
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Transparent INR plans with UPI AutoPay & Razorpay GST invoicing.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white border border-light-outline-variant shadow-editorial-sm self-start sm:self-auto">
          <Sparkles className="w-4 h-4 text-brand-gold stroke-[1.75]" />
          <div className="text-xs">
            <span className="text-light-on-surface-variant">Current Plan: </span>
            <span className="font-semibold text-brand-indigo">
              {currentPlanMeta.name} ({currentPlanMeta.priceLabel}
              {currentPlanMeta.cycleLabel})
            </span>
          </div>
        </div>
      </div>

      {/* Usage Meter */}
      <MotionCard className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Studio Usage Meter
            </h2>
            <p className="text-xs text-light-on-surface-variant mt-0.5">
              Live utilization across your connected Google Drive galleries and AI face index.
            </p>
          </div>
          <span className="text-xs font-medium px-3 py-1 rounded-2xl bg-brand-indigo-tint text-brand-indigo self-start sm:self-auto">
            {loadingUsage ? 'Calculating…' : `${currentPlanMeta.name} Allowance`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Events Meter */}
          <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-light-on-surface-variant flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-brand-indigo" />
                Active Wedding Events
              </span>
              <span className="font-semibold text-light-on-surface tabular-nums">
                {usage.eventsCount} /{' '}
                {currentPlanMeta.eventsLimit === null
                  ? 'Unlimited'
                  : currentPlanMeta.eventsLimit}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white border border-light-outline-variant overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  eventsPct >= 85 ? 'bg-brand-gold' : 'bg-indigo-gradient'
                }`}
                style={{ width: `${Math.max(8, eventsPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-light-on-surface-variant">
              {currentPlanMeta.eventsLimit === null
                ? 'Unlimited concurrent galleries active.'
                : `${Math.max(0, currentPlanMeta.eventsLimit - usage.eventsCount)} event slots remaining`}
            </p>
          </div>

          {/* Indexed Photos Meter */}
          <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-light-on-surface-variant flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-brand-gold" />
                Drive Photos Indexed
              </span>
              <span className="font-semibold text-light-on-surface tabular-nums">
                {usage.photosCount.toLocaleString('en-IN')} /{' '}
                {currentPlanMeta.photosLimit.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white border border-light-outline-variant overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  photosPct >= 85 ? 'bg-brand-gold' : 'bg-indigo-gradient'
                }`}
                style={{ width: `${Math.max(6, photosPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-light-on-surface-variant tabular-nums">
              {photosPct}% of photo storage index used
            </p>
          </div>

          {/* Guest Scans Meter */}
          <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-light-on-surface-variant flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-success" />
                Guest Selfie Matches
              </span>
              <span className="font-semibold text-light-on-surface tabular-nums">
                {usage.scansCount.toLocaleString('en-IN')} /{' '}
                {currentPlanMeta.scansLimit.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-white border border-light-outline-variant overflow-hidden">
              <div
                className="h-full rounded-full bg-success transition-all duration-500"
                style={{ width: `${Math.max(6, scansPct)}%` }}
              />
            </div>
            <p className="text-[11px] text-light-on-surface-variant tabular-nums">
              {scansPct}% of monthly guest AI matches used
            </p>
          </div>
        </div>
      </MotionCard>

      {/* Plan Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {STUDIO_PLANS.map((plan) => {
          const isActive = plan.id === activePlanId;
          return (
            <MotionCard
              key={plan.id}
              className={`p-6 flex flex-col justify-between relative ${
                plan.popular
                  ? 'border-brand-indigo/60 ring-2 ring-brand-indigo/15'
                  : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-display text-xl font-semibold text-light-on-surface">
                    {plan.name}
                  </span>
                  {isActive ? (
                    <span className="px-2.5 py-1 rounded-xl bg-success/12 text-success text-[11px] font-semibold">
                      Active
                    </span>
                  ) : plan.popular ? (
                    <span className="px-2.5 py-1 rounded-xl bg-brand-indigo-tint text-brand-indigo text-[11px] font-semibold">
                      Most Popular
                    </span>
                  ) : null}
                </div>

                <div className="flex items-baseline gap-1 mb-2">
                  <span className="font-display text-3xl font-semibold text-light-on-surface tabular-nums">
                    {plan.priceLabel}
                  </span>
                  <span className="text-xs text-light-on-surface-variant">
                    {plan.cycleLabel}
                  </span>
                </div>

                <p className="text-xs text-light-on-surface-variant leading-relaxed mb-5">
                  {plan.tagline}
                </p>

                <ul className="space-y-2.5 pt-4 border-t border-light-outline-variant">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-light-on-surface"
                    >
                      <Check className="w-3.5 h-3.5 text-brand-indigo shrink-0 mt-0.5 stroke-[2.2]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isActive || switching}
                onClick={() => void handleSelectPlan(plan)}
                className={`mt-6 w-full py-2.5 px-4 rounded-2xl text-xs font-semibold transition-all cursor-pointer disabled:cursor-default ${
                  isActive
                    ? 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
                    : plan.popular
                    ? 'bg-indigo-gradient text-white shadow-editorial-sm hover:opacity-95'
                    : 'bg-white text-brand-indigo border border-brand-indigo/35 hover:bg-brand-indigo-tint/60'
                }`}
              >
                {isActive
                  ? 'Current Active Plan'
                  : plan.amountInr === 0
                  ? 'Switch to Free'
                  : plan.id === 'per_event'
                  ? 'Buy ₹299 Event Pass'
                  : `Upgrade to ${plan.name}`}
              </button>
            </MotionCard>
          );
        })}
      </div>

      {/* GST & UPI Mandate Note */}
      <MotionCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-light-surface-container-low/70">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white border border-light-outline-variant flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-brand-gold stroke-[1.75]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-light-on-surface">
              Indian GST Tax Invoices & UPI AutoPay Ready
            </p>
            <p className="text-xs text-light-on-surface-variant mt-0.5">
              Input tax credit (18% GST) invoices are generated automatically on Pro, Studio, and Per-event passes.
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-light-on-surface-variant shrink-0">
          Powered by Razorpay Test Mode
        </span>
      </MotionCard>

      {/* Razorpay Test Checkout Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close billing modal"
            onClick={() => setCheckoutPlan(null)}
            className="fixed inset-0 bg-light-on-surface/30 backdrop-blur-[2px]"
          />
          <div className="relative z-10 max-w-md w-full bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-indigo">
                  Razorpay Test Checkout
                </p>
                <h3 className="font-display text-2xl font-semibold text-light-on-surface mt-0.5">
                  {checkoutPlan.name} Plan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Close"
                className="p-2 rounded-xl text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">Base Plan Fee</span>
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {formatInr(checkoutPlan.amountInr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-light-on-surface-variant">GST (18%)</span>
                <span className="font-semibold text-light-on-surface tabular-nums">
                  {formatInr(Math.round(checkoutPlan.amountInr * 0.18))}
                </span>
              </div>
              <div className="pt-2 border-t border-light-outline-variant flex justify-between text-sm">
                <span className="font-semibold text-light-on-surface">Total Payable</span>
                <span className="font-semibold text-brand-indigo tabular-nums">
                  {formatInr(Math.round(checkoutPlan.amountInr * 1.18))}
                </span>
              </div>
            </div>

            {/* TODO: Replace simulated Razorpay test checkout with live Razorpay Subscriptions / Orders key_id */}
            <p className="text-[11px] text-light-on-surface-variant">
              Test mode simulation: instant UPI / Card authorization without charging a real card.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="flex-1 py-2.5 px-4 rounded-2xl border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => void applyPlanSwitch(checkoutPlan)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer disabled:opacity-60"
              >
                <IndianRupee className="w-3.5 h-3.5" />
                {switching ? 'Activating…' : 'Complete Test Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
};

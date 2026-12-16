import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, IndianRupee, Receipt, ShieldCheck } from 'lucide-react';
import { PRICING_TIERS } from '../../data/mockData';
import {
  MotionCard,
  PageTransition,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';

export const PricingPage: React.FC = () => {
  const { user } = useAuth();
  const [annual, setAnnual] = useState(true);

  return (
    <PageTransition className="py-12 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-12 space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-indigo">
          Transparent INR Studio Plans
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-light-on-surface leading-tight">
          Built for Indian wedding seasons.
        </h1>
        <p className="text-base text-light-on-surface-variant">
          All plans connect directly to Google Drive, support UPI client collection, and issue 18% GST tax invoices.
        </p>

        <div className="inline-flex items-center gap-1 p-1.5 rounded-2xl bg-white border border-light-outline-variant shadow-editorial-sm">
          <button
            type="button"
            onClick={() => setAnnual(false)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              !annual
                ? 'bg-indigo-gradient text-white shadow-editorial-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setAnnual(true)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              annual
                ? 'bg-indigo-gradient text-white shadow-editorial-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Annual Billing (Save 20%)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {PRICING_TIERS.map((tier) => {
          const basePrice = annual ? tier.annualPriceInr : tier.monthlyPriceInr;
          const gstAmount = Math.round(basePrice * 0.18);
          const totalWithGst = basePrice + gstAmount;

          return (
            <MotionCard
              key={tier.id}
              className={`p-7 flex flex-col justify-between ${
                tier.popular
                  ? 'border-brand-indigo ring-2 ring-brand-indigo/15 shadow-editorial-md'
                  : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="font-display text-2xl font-semibold text-light-on-surface">
                    {tier.name}
                  </h2>
                  {tier.popular && (
                    <span className="px-3 py-1 rounded-full bg-brand-indigo-tint text-brand-indigo text-xs font-semibold">
                      Most Popular
                    </span>
                  )}
                </div>
                <p className="text-sm text-light-on-surface-variant mb-6 min-h-[40px]">
                  {tier.tagline}
                </p>

                <div className="pb-6 mb-6 border-b border-light-outline-variant">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-semibold text-light-on-surface tabular-nums">
                      {basePrice === 0 ? '₹0' : formatInr(basePrice)}
                    </span>
                    {basePrice > 0 && (
                      <span className="text-sm text-light-on-surface-variant">
                        / month
                      </span>
                    )}
                  </div>
                  {basePrice > 0 ? (
                    <p className="text-xs text-light-on-surface-variant mt-1.5 tabular-nums">
                      + {formatInr(gstAmount)} GST (18%) ={' '}
                      <span className="font-semibold text-light-on-surface">
                        {formatInr(totalWithGst)}/mo billed via UPI/Card
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-light-on-surface-variant mt-1.5">
                      No credit card or UPI mandate required
                    </p>
                  )}
                </div>

                <ul className="space-y-3 mb-8">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-sm text-light-on-surface"
                    >
                      <span className="w-5 h-5 rounded-full bg-success/12 text-success flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 stroke-[2.25]" />
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={user ? '/app/billing' : '/login'}
                className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                  tier.popular
                    ? 'bg-indigo-gradient text-white shadow-editorial-sm hover:opacity-95'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-brand-indigo-tint hover:text-brand-indigo'
                }`}
              >
                {tier.ctaLabel}
                <ArrowRight className="w-4 h-4 stroke-[1.75]" />
              </Link>
            </MotionCard>
          );
        })}
      </div>

      <div className="mt-12 rounded-[24px] bg-white border border-light-outline-variant p-6 sm:p-8 shadow-editorial-sm grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5 stroke-[1.75]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              UPI Autopay & NetBanking
            </h3>
            <p className="text-xs text-light-on-surface-variant mt-1 leading-relaxed">
              Pay seamlessly via GPay, PhonePe, BHIM UPI, or corporate cards in INR.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-brand-gold/15 text-brand-gold flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5 stroke-[1.75]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              Input Tax Credit Ready
            </h3>
            <p className="text-xs text-light-on-surface-variant mt-1 leading-relaxed">
              Enter your studio GSTIN in Settings to claim 18% GST input credit monthly.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-success/12 text-success flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[1.75]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              DPDP Retention Guarantees
            </h3>
            <p className="text-xs text-light-on-surface-variant mt-1 leading-relaxed">
              Automated biometric purge certificates on every completed event.
            </p>
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FolderSync,
  Heart,
  IndianRupee,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Smartphone,
} from 'lucide-react';
import {
  AnimatedCounter,
  MotionCard,
  PageTransition,
  SafeImage,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import {
  MOCK_PHOTOS,
  PRICING_TIERS,
  STITCH_IMAGES,
  TESTIMONIALS,
} from '../../data/mockData';
import { useAuth } from '../../contexts/AuthContext';

const FAQS = [
  {
    q: 'Do I have to re-upload 4K RAW or JPEG exports from Google Drive?',
    a: 'No. Paste your shared Google Drive folder link once. FaceFolio reads subfolder ceremonies like Haldi, Sangeet, and Baraat directly, generates fast web previews, and keeps your 4K originals untouched in Drive.',
  },
  {
    q: 'How does Guest Selfie Matching stay compliant with Indian privacy expectations?',
    a: 'Every guest sees a clear consent notice and verifies via WhatsApp before taking a selfie. Face embeddings auto-purge on your scheduled 30, 60, or 90-day retention date.',
  },
  {
    q: 'Can clients pay their remaining wedding balance via UPI before downloading 4K files?',
    a: 'Yes. Toggle Payment Lock on any gallery so guests and couples can browse watermarked previews freely while 4K ZIP downloads unlock immediately after UPI / Razorpay settlement.',
  },
  {
    q: 'Are GST invoices generated automatically for studio packages and print add-ons?',
    a: 'Every studio invoice supports HSN/SAC 998386 photography codes with automatic 18% GST (CGST/SGST or IGST) breakdown in INR.',
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const prefersReduced = useReducedMotion();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <PageTransition>
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 right-0 w-[460px] h-[460px] rounded-full bg-brand-indigo-tint/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-32 -left-24 w-[340px] h-[340px] rounded-full bg-blush-rose/60 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-indigo">
              <Sparkles className="w-3.5 h-3.5 text-brand-gold stroke-[1.75]" />
              Built for Indian Wedding Photographers
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight text-light-on-surface leading-[1.08]">
              Deliver every wedding smile.{' '}
              <span className="italic font-medium text-brand-indigo">Effortlessly.</span>
            </h1>

            <p className="text-base sm:text-lg text-light-on-surface-variant leading-relaxed max-w-xl">
              Connect your Google Drive wedding folders, let every guest find their Haldi, Sangeet, and Baraat portraits with a single selfie, and settle 4K gallery balances over UPI with 18% GST invoicing.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
              <Link
                to={user ? '/app' : '/login'}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-md hover:opacity-95 transition-opacity"
              >
                {user ? 'Open Studio Dashboard' : 'Start Free Studio'}
                <ArrowRight className="w-4 h-4 stroke-[2]" />
              </Link>
              <Link
                to="/e/sharma-wedding"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white border border-light-outline-variant text-light-on-surface text-sm font-medium hover:bg-light-surface-container-low transition-colors shadow-editorial-sm"
              >
                <ScanFace className="w-4 h-4 text-brand-indigo stroke-[1.75]" />
                Try Live Guest Selfie Demo
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-light-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-success stroke-[2.25]" />
                Zero Drive re-uploads
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-success stroke-[2.25]" />
                WhatsApp guest delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-success stroke-[2.25]" />
                UPI & GST billing ready
              </span>
            </div>
          </div>

          {/* Photography-First Editorial Hero Frame */}
          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-lg">
              <div className="rounded-[24px] overflow-hidden bg-white p-2.5 border border-light-outline-variant shadow-editorial-lg">
                <div className="relative aspect-[4/5] rounded-[18px] overflow-hidden">
                  <SafeImage
                    src={STITCH_IMAGES.heroSharmaWedding}
                    alt="Priya and Rohan golden hour wedding portrait in Pune"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2A2733]/75 via-[#2A2733]/25 to-transparent p-5 text-white">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-white/85 font-medium">
                      Live Sample Event • Pune
                    </p>
                    <p className="font-display text-2xl font-semibold mt-0.5">
                      Priya & Rohan — Sharma Wedding
                    </p>
                  </div>
                </div>
              </div>

              {/* Floating Soft Editorial Card */}
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.12 }}
                className="mt-4 sm:mt-0 sm:absolute sm:-left-6 sm:bottom-8 bg-white/95 backdrop-blur-md rounded-[20px] border border-light-outline-variant p-4 shadow-editorial-md max-w-[260px]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl overflow-hidden shrink-0 border border-light-outline-variant">
                    <SafeImage
                      src={STITCH_IMAGES.bridalPortrait}
                      alt="Bridal portrait matched preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-light-on-surface tabular-nums">
                      412 guests matched
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant">
                      3,100 Drive 4K photos indexed
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Animated Counter Proof Strip */}
      <section className="border-y border-light-outline-variant bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
              <AnimatedCounter value={48200} suffix="+" />
            </p>
            <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
              Indian wedding frames delivered weekly
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-brand-indigo tabular-nums">
              1.8 sec
            </p>
            <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
              Median guest selfie recognition speed
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface tabular-nums">
              <AnimatedCounter value={94} suffix="%" />
            </p>
            <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
              Faster couple album proofing turnaround
            </p>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface tabular-nums">
              ₹0 markup
            </p>
            <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
              Direct UPI & GST settlement to studio
            </p>
          </div>
        </div>
      </section>

      {/* Three Connected Areas */}
      <section id="workflow" className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-indigo mb-2">
            One Editorial Platform
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-light-on-surface leading-tight">
            Crafted for the three moments of every Indian wedding delivery.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <MotionCard className="p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center mb-5">
                <Smartphone className="w-5 h-5 stroke-[1.75]" />
              </div>
              <h3 className="font-display text-xl font-semibold text-light-on-surface mb-2">
                1. Guest Selfie Finder
              </h3>
              <p className="text-sm text-light-on-surface-variant leading-relaxed mb-5">
                Guests scan a QR code at the mandap or tap your WhatsApp link, approve consent, verify their number, and receive only photos featuring them.
              </p>
            </div>
            <Link
              to="/e/sharma-wedding"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-indigo hover:underline"
            >
              Open Guest Experience
              <ArrowRight className="w-4 h-4 stroke-[1.75]" />
            </Link>
          </MotionCard>

          <MotionCard className="p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-blush-rose text-light-on-surface flex items-center justify-center mb-5">
                <Heart className="w-5 h-5 text-brand-gold stroke-[1.75]" />
              </div>
              <h3 className="font-display text-xl font-semibold text-light-on-surface mb-2">
                2. Private Client Vault
              </h3>
              <p className="text-sm text-light-on-surface-variant leading-relaxed mb-5">
                Couples browse ceremony tabs, heart favorites, pick 80 album spreads with retouch notes, review contracts, and clear balances via UPI.
              </p>
            </div>
            <Link
              to="/g/sharma-wedding"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-indigo hover:underline"
            >
              View Sharma Gallery
              <ArrowRight className="w-4 h-4 stroke-[1.75]" />
            </Link>
          </MotionCard>

          <MotionCard className="p-6 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-brand-gold/15 text-brand-gold flex items-center justify-center mb-5">
                <FolderSync className="w-5 h-5 stroke-[1.75]" />
              </div>
              <h3 className="font-display text-xl font-semibold text-light-on-surface mb-2">
                3. Photographer Studio OS
              </h3>
              <p className="text-sm text-light-on-surface-variant leading-relaxed mb-5">
                Import Google Drive folders in seconds, manage bridal leads from Instagram & WedMeGood, schedule shoots, and send GST-ready invoices.
              </p>
            </div>
            <Link
              to={user ? '/app' : '/login'}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-indigo hover:underline"
            >
              Enter Studio Workspace
              <ArrowRight className="w-4 h-4 stroke-[1.75]" />
            </Link>
          </MotionCard>
        </div>
      </section>

      {/* Photography Showcase */}
      <section className="py-12 sm:py-16 bg-white border-y border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-2">
                Photography Comes First
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-light-on-surface">
                Quiet ivory chrome around vibrant Indian celebrations.
              </h2>
            </div>
            <Link
              to="/g/sharma-wedding"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-light-outline-variant text-sm font-medium text-light-on-surface hover:bg-light-surface-container-low transition-colors self-start sm:self-auto"
            >
              Inspect Full Sample Gallery
              <ArrowRight className="w-4 h-4 stroke-[1.75]" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {MOCK_PHOTOS.map((photo) => (
              <Link
                key={photo.id}
                to="/g/sharma-wedding"
                className="group relative rounded-[20px] overflow-hidden bg-light-surface-container border border-light-outline-variant shadow-editorial-sm"
              >
                <div className="aspect-[4/5] w-full overflow-hidden">
                  <SafeImage
                    src={photo.thumbUrl}
                    alt={photo.alt}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#2A2733]/75 via-[#2A2733]/20 to-transparent text-white flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-white/80">
                      {photo.ceremony}
                    </p>
                    <p className="text-xs sm:text-sm font-medium line-clamp-1">
                      {photo.filename}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-white/90 tabular-nums">
                    {photo.faceCount} {photo.faceCount === 1 ? 'face' : 'faces'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Studio Testimonials */}
      <section className="py-16 sm:py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-indigo mb-2">
            Trusted Across India
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-light-on-surface">
            Loved by boutique studios in Mumbai, Pune, Kochi & Jaipur.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((item) => (
            <MotionCard key={item.name} className="p-6 flex flex-col justify-between">
              <p className="text-sm text-light-on-surface leading-relaxed mb-6">
                “{item.quote}”
              </p>
              <div className="flex items-center gap-3 pt-4 border-t border-light-outline-variant">
                <div className="w-11 h-11 rounded-full overflow-hidden border border-light-outline-variant shrink-0">
                  <SafeImage
                    src={item.avatar}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-light-on-surface">
                    {item.name}
                  </p>
                  <p className="text-xs text-light-on-surface-variant">
                    {item.studio}
                  </p>
                </div>
              </div>
            </MotionCard>
          ))}
        </div>
      </section>

      {/* Pricing Summary + FAQ */}
      <section className="py-16 bg-white border-t border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-indigo">
              Simple INR Pricing
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-light-on-surface leading-tight">
              Start free, scale during wedding season.
            </h2>
            <p className="text-sm text-light-on-surface-variant leading-relaxed">
              Every paid plan supports UPI Autopay, Razorpay cards, and downloadable 18% GST tax invoices for your studio accounting.
            </p>
            <div className="bg-light-surface-container-low rounded-[20px] border border-light-outline-variant p-5 space-y-3">
              {PRICING_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className="flex items-center justify-between text-sm py-1.5 border-b last:border-b-0 border-light-outline-variant"
                >
                  <span className="font-semibold text-light-on-surface">
                    {tier.name}
                  </span>
                  <span className="font-medium text-brand-indigo tabular-nums">
                    {tier.monthlyPriceInr === 0
                      ? 'Free forever'
                      : `${formatInr(tier.monthlyPriceInr)} / month`}
                  </span>
                </div>
              ))}
            </div>
            <Link
              to="/pricing"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity"
            >
              <IndianRupee className="w-4 h-4 stroke-[2]" />
              Compare Full INR & GST Plans
            </Link>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-light-background rounded-[20px] border border-light-outline-variant overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-light-on-surface">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-light-on-surface-variant shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-light-on-surface-variant leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Studio CTA */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[24px] bg-indigo-gradient p-8 sm:p-12 text-white shadow-editorial-lg flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-2 max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white/85">
              <ShieldCheck className="w-4 h-4 stroke-[1.75]" />
              Ready for Wedding Season 2026–27
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Give every couple & wedding guest a gallery worth keeping.
            </h2>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
            <Link
              to={user ? '/app' : '/login'}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white text-brand-indigo text-sm font-semibold shadow-editorial-sm hover:bg-light-background transition-colors"
            >
              {user ? 'Go to Studio Panel' : 'Studio Sign In'}
              <ArrowRight className="w-4 h-4 stroke-[2]" />
            </Link>
            <Link
              to="/e/sharma-wedding"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-white/15 border border-white/30 text-white text-sm font-medium hover:bg-white/25 transition-colors"
            >
              Guest Demo
            </Link>
          </div>
        </div>
      </section>
    </PageTransition>
  );
};

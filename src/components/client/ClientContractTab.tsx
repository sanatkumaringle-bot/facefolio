import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Copyright,
  FileSignature,
  IndianRupee,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { MotionCard, formatInr } from '../ui/DesignPrimitives';
import { useClientGallery } from '../../contexts/ClientGalleryContext';
import { useToast } from '../../contexts/ToastContext';
import { triggerCelebrationConfetti } from '../../services/clientGallery';

export const ClientContractTab: React.FC = () => {
  const { clientEvent, signContractAndPayAdvance } = useClientGallery();
  const { showToast } = useToast();

  const [signerName, setSignerName] = useState(
    clientEvent?.coupleNames.split('&')[0]?.trim() || ''
  );
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!clientEvent) return null;

  const balanceDue = Math.max(0, clientEvent.totalAmount - clientEvent.paidAmount);
  const suggestedAdvance =
    balanceDue > 0
      ? Math.min(balanceDue, Math.max(10000, Math.round(balanceDue * 0.25)))
      : 0;

  const handleSendOtp = () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      showToast('Enter a valid 10-digit Indian mobile number for e-Sign OTP.', 'error');
      return;
    }
    // TODO: Integrate real SMS OTP / Aadhaar eSign API (e.g., MSG91 / Digio) before production.
    setOtpSent(true);
    setOtpCode('482910');
    showToast(`Test e-Sign OTP sent to +91 ${digits.slice(-10)} (482910)`, 'info');
  };

  const handleSignAndPayAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signerName.trim()) {
      showToast('Please enter your full legal name to sign.', 'error');
      return;
    }
    if (!otpSent || otpCode.replace(/\D/g, '').length !== 6) {
      showToast('Verify your 6-digit e-Sign OTP before signing.', 'error');
      return;
    }
    if (!agreedTerms) {
      showToast('Please accept the studio agreement clauses.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      // TODO: Connect "Sign and Pay Advance" to live Razorpay Order creation & signature verification.
      await new Promise((resolve) => setTimeout(resolve, 650));
      await signContractAndPayAdvance(suggestedAdvance);
      triggerCelebrationConfetti();
      showToast(
        suggestedAdvance > 0
          ? `Contract signed & ${formatInr(suggestedAdvance)} advance recorded!`
          : 'Wedding coverage contract signed digitally!',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save e-signature.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <MotionCard className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-light-outline-variant">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-brand-gold font-semibold">
              Studio Coverage Agreement
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface mt-1">
              {clientEvent.coupleNames} — Wedding Contract
            </h2>
            <p className="text-xs sm:text-sm text-light-on-surface-variant mt-1">
              Executed between {clientEvent.studioName} &amp; Client • {clientEvent.city} ({clientEvent.date})
            </p>
          </div>

          {clientEvent.contractSigned ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-success/12 text-success text-xs font-semibold shrink-0 self-start">
              <CheckCircle2 className="w-4 h-4 stroke-[2]" />
              e-Signed &amp; Active
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-brand-gold/15 text-brand-gold text-xs font-semibold shrink-0 self-start">
              <FileSignature className="w-4 h-4 stroke-[1.75]" />
              Awaiting e-Signature
            </span>
          )}
        </div>

        {/* 3 Structured Contract Clauses */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-indigo-tint text-brand-indigo flex items-center justify-center">
              <CalendarClock className="w-4 h-4 stroke-[1.75]" />
            </div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              01. Delivery Timeline
            </h3>
            <p className="text-xs text-light-on-surface-variant leading-relaxed">
              Curated sneak peeks delivered within 72 hours. Full 4K color-graded gallery delivered within 21 business days. Handcrafted {clientEvent.albumLimit}-photo layflat album ships within 18 days after Final Selection lock.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-gold/15 text-brand-gold flex items-center justify-center">
              <Copyright className="w-4 h-4 stroke-[1.75]" />
            </div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              02. Copyright &amp; Privacy
            </h3>
            <p className="text-xs text-light-on-surface-variant leading-relaxed">
              Couple &amp; family receive lifetime personal printing and social sharing rights. {clientEvent.studioName} retains editorial copyright and respects private guest opt-out requests and automated DPDP biometric deletion schedules.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-blush-rose text-light-error flex items-center justify-center">
              <ShieldAlert className="w-4 h-4 stroke-[1.75]" />
            </div>
            <h3 className="text-sm font-semibold text-light-on-surface">
              03. Cancellation &amp; Reschedule
            </h3>
            <p className="text-xs text-light-on-surface-variant leading-relaxed">
              Booking retainer secures exclusive event dates and is non-refundable within 45 days of the ceremony. One complimentary date transfer is honoured for revised muhurat dates subject to studio availability.
            </p>
          </div>
        </div>

        {/* Signed Confirmation OR OTP e-Sign Box */}
        {clientEvent.contractSigned ? (
          <div className="p-5 rounded-2xl bg-success/8 border border-success/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-success shrink-0 mt-0.5 stroke-[2]" />
              <div>
                <p className="text-sm font-semibold text-light-on-surface">
                  Digital Contract Verified via OTP e-Sign
                </p>
                <p className="text-xs text-light-on-surface-variant mt-0.5">
                  Signed timestamp:{' '}
                  {clientEvent.contractSignedAt
                    ? new Date(clientEvent.contractSignedAt).toLocaleString('en-IN')
                    : 'Verified on file'}{' '}
                  • Total Paid: {formatInr(clientEvent.paidAmount)} of{' '}
                  {formatInr(clientEvent.totalAmount)}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSignAndPayAdvance}
            className="p-5 sm:p-6 rounded-[20px] bg-light-surface-container-low border border-light-outline-variant space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-light-on-surface">
                  OTP e-Sign &amp; Booking Advance
                </h3>
                <p className="text-xs text-light-on-surface-variant">
                  Sign digitally with mobile OTP verification and complete your advance payment.
                </p>
              </div>
              {suggestedAdvance > 0 && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-brand-indigo-tint text-brand-indigo text-xs font-semibold self-start">
                  Advance Due: {formatInr(suggestedAdvance)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1.5">
                  Client Full Name
                </label>
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="e.g., Priya Kulkarni"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1.5">
                  WhatsApp / Mobile Number (+91)
                </label>
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center rounded-xl bg-white border border-light-outline-variant px-3 focus-within:border-brand-indigo">
                    <span className="text-xs font-medium text-light-on-surface-variant pr-2 border-r border-light-outline-variant">
                      +91
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98204 11408"
                      className="w-full py-2.5 pl-2.5 text-sm bg-transparent text-light-on-surface focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="px-3.5 py-2.5 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold hover:bg-brand-indigo hover:text-white transition-colors shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5 stroke-[1.75]" />
                    {otpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </div>
              </div>
            </div>

            {otpSent && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1.5">
                    6-Digit Signing OTP (Simulated Demo: 482910)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="482910"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-light-outline-variant text-sm tracking-[0.28em] font-semibold text-light-on-surface focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-light-outline-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-light-outline text-brand-indigo focus:ring-brand-indigo"
                  />
                  <span className="text-xs text-light-on-surface-variant leading-snug">
                    I agree to the Delivery Timeline, Copyright &amp; Cancellation clauses above.
                  </span>
                </label>
              </div>
            )}

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[11px] text-light-on-surface-variant">
                Uses simulated OTP &amp; Razorpay test mode (`// TODO` for production Aadhaar eSign / SMS).
              </p>
              <button
                type="submit"
                disabled={submitting || !otpSent}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm disabled:opacity-50 cursor-pointer"
              >
                <IndianRupee className="w-4 h-4 stroke-[2]" />
                {submitting
                  ? 'Signing & Recording...'
                  : suggestedAdvance > 0
                    ? `Sign and Pay Advance (${formatInr(suggestedAdvance)})`
                    : 'Sign Contract Digitally'}
              </button>
            </div>
          </form>
        )}
      </MotionCard>
    </div>
  );
};

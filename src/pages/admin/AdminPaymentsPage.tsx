import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  Layers,
  Plus,
  RefreshCcw,
  RotateCcw,
  Save,
  Tag,
} from 'lucide-react';
import {
  MotionCard,
  PageTransition,
  SkeletonCard,
  StatusBadge,
  formatInr,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  DEFAULT_PLATFORM_CONFIG,
  fetchAdminCoupons,
  fetchAdminPayments,
  fetchPlatformConfig,
  saveAdminComplianceLog,
  saveAdminCoupon,
  savePlatformConfig,
  updateAdminPaymentRecord,
} from '../../services/adminWorkspace';
import {
  AdminCouponRecord,
  AdminPaymentRecord,
  AdminPlanConfig,
  PlatformConfigRecord,
} from '../../types';

type PaymentsTab = 'transactions' | 'failed' | 'refunds' | 'coupons' | 'plans';

export const AdminPaymentsPage: React.FC = () => {
  const { profile } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<PaymentsTab>('transactions');
  const [payments, setPayments] = useState<AdminPaymentRecord[]>([]);
  const [coupons, setCoupons] = useState<AdminCouponRecord[]>([]);
  const [config, setConfig] = useState<PlatformConfigRecord>(DEFAULT_PLATFORM_CONFIG);
  const [loading, setLoading] = useState(true);

  // New coupon form
  const [couponCode, setCouponCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(20);
  const [maxUses, setMaxUses] = useState(100);
  const [validUntil, setValidUntil] = useState('2027-03-31');
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [savingPlans, setSavingPlans] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [p, c, cfg] = await Promise.all([
          fetchAdminPayments(),
          fetchAdminCoupons(),
          fetchPlatformConfig(),
        ]);
        if (!active) return;
        setPayments(p);
        setCoupons(c);
        setConfig(cfg);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const visiblePayments = useMemo(() => {
    if (tab === 'failed') return payments.filter((p) => p.status === 'failed');
    if (tab === 'refunds') return payments.filter((p) => p.status === 'refunded');
    return payments;
  }, [payments, tab]);

  const totals = useMemo(() => {
    const captured = payments
      .filter((p) => p.status === 'captured')
      .reduce((s, p) => s + p.amountInr, 0);
    const failedCount = payments.filter((p) => p.status === 'failed').length;
    const refunded = payments
      .filter((p) => p.status === 'refunded')
      .reduce((s, p) => s + p.amountInr, 0);
    return { captured, failedCount, refunded };
  }, [payments]);

  const handleRefund = async (tx: AdminPaymentRecord) => {
    const updated: AdminPaymentRecord = {
      ...tx,
      status: 'refunded',
      failureReason: 'Refund initiated by Super Admin via Razorpay test mode',
    };
    try {
      await updateAdminPaymentRecord(updated);
      setPayments((prev) => prev.map((p) => (p.id === tx.id ? updated : p)));
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: `${tx.studioName} (${tx.id})`,
        subjectContact: tx.email,
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action: `Issued ${formatInr(tx.amountInr)} refund on transaction ${tx.id}`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast(`Refund issued for ${tx.id} (${formatInr(tx.amountInr)}).`, 'info');
    } catch {
      showToast('Failed to issue refund.', 'error');
    }
  };

  const handleMarkCaptured = async (tx: AdminPaymentRecord) => {
    const updated: AdminPaymentRecord = {
      ...tx,
      status: 'captured',
      failureReason: '',
    };
    try {
      await updateAdminPaymentRecord(updated);
      setPayments((prev) => prev.map((p) => (p.id === tx.id ? updated : p)));
      showToast(`Retry payment captured for ${tx.studioName}.`, 'success');
    } catch {
      showToast('Could not update payment status.', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) {
      showToast('Enter a coupon code such as FESTIVE25.', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      const created = await saveAdminCoupon({
        code: couponCode,
        discountPercent,
        maxUses,
        usedCount: 0,
        validUntil,
        active: true,
      });
      setCoupons((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setCouponCode('');
      showToast(`Coupon ${created.code} (${created.discountPercent}% off) created.`, 'success');
    } catch {
      showToast('Failed to create coupon.', 'error');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: AdminCouponRecord) => {
    const next = { ...coupon, active: !coupon.active };
    try {
      await saveAdminCoupon(next);
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? next : c)));
      showToast(
        `${coupon.code} ${next.active ? 'activated' : 'paused'}.`,
        'info'
      );
    } catch {
      showToast('Could not update coupon.', 'error');
    }
  };

  const handlePlanFieldChange = (
    planId: string,
    field: keyof AdminPlanConfig,
    value: string | number | boolean
  ) => {
    setConfig((prev) => ({
      ...prev,
      planCatalog: prev.planCatalog.map((pl) =>
        pl.id === planId ? { ...pl, [field]: value } : pl
      ),
    }));
  };

  const handleSavePlans = async () => {
    setSavingPlans(true);
    try {
      const saved = await savePlatformConfig(config);
      setConfig(saved);
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: 'Platform Pricing Catalog',
        actorEmail: profile?.email || 'sanatkumaringle@gmail.com',
        action: 'Updated subscription plan pricing and limits in platformConfig/global',
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast('Plan pricing & allowances updated.', 'success');
    } catch {
      showToast('Could not save plan configuration.', 'error');
    } finally {
      setSavingPlans(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Payments & Pricing
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Transactions, Refunds, Coupons & Plans
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Monitor Razorpay UPI collections, retry failed mandates, issue refunds, and edit SaaS tiers.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div>
            <span className="text-light-on-surface-variant">Captured: </span>
            <span className="font-semibold text-success tabular-nums">
              {formatInr(totals.captured)}
            </span>
          </div>
          <div>
            <span className="text-light-on-surface-variant">Failed: </span>
            <span className="font-semibold text-light-error tabular-nums">
              {totals.failedCount}
            </span>
          </div>
          <div>
            <span className="text-light-on-surface-variant">Refunded: </span>
            <span className="font-semibold text-light-on-surface tabular-nums">
              {formatInr(totals.refunded)}
            </span>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-white border border-light-outline-variant shadow-editorial-sm">
        {(
          [
            { id: 'transactions', label: 'All Transactions' },
            { id: 'failed', label: `Failed Payments (${totals.failedCount})` },
            { id: 'refunds', label: 'Refunds' },
            { id: 'coupons', label: 'Coupon Creator' },
            { id: 'plans', label: 'Plan Editor' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === item.id
                ? 'bg-brand-indigo-tint text-brand-indigo'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : tab === 'coupons' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <MotionCard className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-brand-indigo">
              <Tag className="w-4 h-4 stroke-[1.75]" />
              <h2 className="font-display text-lg font-semibold text-light-on-surface">
                Create Promo Coupon
              </h2>
            </div>
            <form onSubmit={handleCreateCoupon} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Coupon Code
                </label>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="WEDDING30"
                  maxLength={24}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm font-mono uppercase focus:outline-none focus:border-brand-indigo"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                    Max Uses
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm tabular-nums focus:outline-none focus:border-brand-indigo"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-light-on-surface-variant mb-1">
                  Valid Until
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm focus:outline-none focus:border-brand-indigo"
                />
              </div>
              <button
                type="submit"
                disabled={savingCoupon}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {savingCoupon ? 'Creating…' : 'Create Coupon'}
              </button>
            </form>
          </MotionCard>

          <MotionCard className="lg:col-span-2 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-light-on-surface">
              Active & Past Coupons
            </h2>
            <div className="divide-y divide-light-outline-variant">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-semibold text-brand-indigo">
                        {c.code}
                      </span>
                      <span className="text-xs font-semibold text-success">
                        {c.discountPercent}% OFF
                      </span>
                    </div>
                    <p className="text-xs text-light-on-surface-variant mt-0.5 tabular-nums">
                      {c.usedCount} / {c.maxUses} redeemed · Expires {c.validUntil}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCoupon(c)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                      c.active
                        ? 'bg-success/12 text-success hover:bg-success/20'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border border-light-outline-variant'
                    }`}
                  >
                    {c.active ? 'Active (Click to Pause)' : 'Paused (Click to Enable)'}
                  </button>
                </div>
              ))}
            </div>
          </MotionCard>
        </div>
      ) : tab === 'plans' ? (
        <MotionCard className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-brand-indigo stroke-[1.75]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-light-on-surface">
                  SaaS Subscription Plan Editor
                </h2>
                <p className="text-xs text-light-on-surface-variant">
                  Configure INR pricing and gallery allowances across Free, Pro, Studio, and Per-event passes.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={savingPlans}
              onClick={() => void handleSavePlans()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
            >
              <Save className="w-4 h-4" />
              {savingPlans ? 'Saving…' : 'Save Plan Catalog'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.planCatalog.map((pl) => (
              <div
                key={pl.id}
                className="p-4 rounded-2xl bg-light-surface-container-low border border-light-outline-variant space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={pl.name}
                    onChange={(e) =>
                      handlePlanFieldChange(pl.id, 'name', e.target.value)
                    }
                    className="font-display text-lg font-semibold text-light-on-surface bg-transparent border-b border-transparent focus:border-brand-indigo focus:outline-none w-40"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-light-on-surface cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pl.active}
                      onChange={(e) =>
                        handlePlanFieldChange(pl.id, 'active', e.target.checked)
                      }
                      className="accent-brand-indigo"
                    />
                    Visible
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="block text-light-on-surface-variant mb-1">
                      Price (₹ INR)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={pl.priceInr}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          pl.id,
                          'priceInr',
                          Number(e.target.value)
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant tabular-nums font-semibold"
                    />
                  </div>
                  <div>
                    <span className="block text-light-on-surface-variant mb-1">
                      Billing Cycle
                    </span>
                    <select
                      value={pl.cycle}
                      onChange={(e) =>
                        handlePlanFieldChange(pl.id, 'cycle', e.target.value)
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant"
                    >
                      <option value="month">Monthly</option>
                      <option value="event">Per-event</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="block text-light-on-surface-variant mb-1">
                      Events Limit
                    </span>
                    <input
                      type="text"
                      value={pl.eventsLimitLabel}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          pl.id,
                          'eventsLimitLabel',
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant"
                    />
                  </div>
                  <div>
                    <span className="block text-light-on-surface-variant mb-1">
                      Photos Limit
                    </span>
                    <input
                      type="text"
                      value={pl.photosLimitLabel}
                      onChange={(e) =>
                        handlePlanFieldChange(
                          pl.id,
                          'photosLimitLabel',
                          e.target.value
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-light-outline-variant"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </MotionCard>
      ) : (
        <MotionCard className="overflow-hidden">
          {visiblePayments.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-success mx-auto" />
              <p className="font-display text-lg font-semibold text-light-on-surface">
                No {tab} records found
              </p>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {visiblePayments.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-light-surface-container-low/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        tx.status === 'failed'
                          ? 'bg-blush-rose text-light-error'
                          : tx.status === 'refunded'
                          ? 'bg-brand-gold/15 text-brand-gold'
                          : 'bg-success/12 text-success'
                      }`}
                    >
                      {tx.status === 'failed' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <IndianRupee className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-brand-indigo">
                          {tx.id}
                        </span>
                        <StatusBadge
                          status={
                            tx.status === 'captured'
                              ? 'paid'
                              : tx.status === 'failed'
                              ? 'overdue'
                              : 'draft'
                          }
                        />
                        <span className="text-[11px] uppercase font-semibold text-light-on-surface-variant">
                          {tx.plan}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-light-on-surface mt-0.5">
                        {tx.studioName}
                      </p>
                      <p className="text-xs text-light-on-surface-variant">
                        {tx.email} · {tx.method} · {tx.createdAt}
                      </p>
                      {tx.failureReason && (
                        <p className="text-xs text-light-error mt-1">
                          {tx.failureReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end md:self-center">
                    <span className="font-display text-xl font-semibold text-light-on-surface tabular-nums">
                      {formatInr(tx.amountInr)}
                    </span>
                    {tx.status === 'captured' && (
                      <button
                        type="button"
                        onClick={() => void handleRefund(tx)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-light-outline-variant bg-white text-xs font-semibold text-light-error hover:bg-blush-rose/50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Refund
                      </button>
                    )}
                    {tx.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => void handleMarkCaptured(tx)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-indigo-tint text-brand-indigo text-xs font-semibold hover:bg-brand-indigo/15 cursor-pointer"
                      >
                        <RefreshCcw className="w-3.5 h-3.5" />
                        Retry & Capture
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </MotionCard>
      )}
    </PageTransition>
  );
};

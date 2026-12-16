import React, { useEffect, useState } from 'react';
import {
  FileText,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  MotionCard,
  PageTransition,
  SkeletonCard,
} from '../../components/ui/DesignPrimitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  DEFAULT_PLATFORM_CONFIG,
  fetchAdminGrants,
  fetchPlatformConfig,
  grantAdminByUid,
  revokeAdminByUid,
  saveAdminComplianceLog,
  savePlatformConfig,
} from '../../services/adminWorkspace';
import { AdminGrantRecord, PlatformConfigRecord } from '../../types';

const BOOTSTRAP_ADMIN_EMAIL = 'sanatkumaringle@gmail.com';

const FEATURE_FLAG_META: Array<{
  key: keyof PlatformConfigRecord['featureFlags'];
  label: string;
  description: string;
}> = [
  {
    key: 'aiSelfieSearch',
    label: 'Client-Side AI Selfie Search',
    description: 'Enable face-api.js biometric matching across public /e/:slug guest galleries.',
  },
  {
    key: 'whatsappOtpLive',
    label: 'Live WhatsApp OTP Provider',
    description: 'Route +91 verification codes via live WhatsApp Business gateway when configured.',
  },
  {
    key: 'rawUpsellCheckout',
    label: 'RAW Archive ₹4,999 Upsell',
    description: 'Show one-click RAW unlock upsell card inside client /g/:slug galleries.',
  },
  {
    key: 'publicPortfolios',
    label: 'Public Studio Portfolio Microsites',
    description: 'Allow studios to publish custom showcase pages at /p/:studioSlug.',
  },
  {
    key: 'autoDpdpPurge',
    label: 'Automated 90-Day DPDP Biometric Purge',
    description: 'Schedule automatic erasure of 128-D face vectors after event expiry.',
  },
];

export const AdminSettingsPage: React.FC = () => {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [config, setConfig] = useState<PlatformConfigRecord>(DEFAULT_PLATFORM_CONFIG);
  const [admins, setAdmins] = useState<AdminGrantRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Grant admin form
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [granting, setGranting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [cfg, grants] = await Promise.all([
          fetchPlatformConfig(),
          fetchAdminGrants(),
        ]);
        if (!active) return;
        setConfig(cfg);
        setAdmins(grants);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleFlag = (key: keyof PlatformConfigRecord['featureFlags']) => {
    setConfig((prev) => ({
      ...prev,
      featureFlags: {
        ...prev.featureFlags,
        [key]: !prev.featureFlags[key],
      },
    }));
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const saved = await savePlatformConfig(config);
      setConfig(saved);
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: 'Platform Settings & Templates',
        actorEmail: profile?.email || BOOTSTRAP_ADMIN_EMAIL,
        action: `Updated feature flags, retention (${saved.defaultRetentionDays}d), and compliance templates`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      showToast('Platform settings, flags, and templates saved.', 'success');
    } catch {
      showToast('Could not save platform settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminUid.trim() || !newAdminEmail.trim()) {
      showToast('Provide both Firebase UID and verified Google email.', 'error');
      return;
    }
    setGranting(true);
    try {
      await grantAdminByUid(newAdminUid, newAdminEmail);
      const updated = await fetchAdminGrants();
      setAdmins(updated);
      await saveAdminComplianceLog({
        kind: 'audit',
        eventTitle: 'RBAC Admin Allowlist',
        subjectContact: newAdminEmail.trim(),
        actorEmail: profile?.email || BOOTSTRAP_ADMIN_EMAIL,
        action: `Granted Super Admin role to ${newAdminEmail.trim()}`,
        scheduledDate: new Date().toISOString().slice(0, 10),
        status: 'completed',
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      showToast('Super Admin role granted.', 'success');
    } catch {
      showToast('Could not grant Super Admin access.', 'error');
    } finally {
      setGranting(false);
    }
  };

  const handleRevokeAdmin = async (uid: string, email: string) => {
    if (uid === user?.uid || email === BOOTSTRAP_ADMIN_EMAIL) {
      showToast('Cannot revoke primary active Super Admin.', 'error');
      return;
    }
    try {
      await revokeAdminByUid(uid);
      setAdmins((prev) => prev.filter((a) => a.uid !== uid));
      showToast(`Revoked admin role for ${email || uid}.`, 'info');
    } catch {
      showToast('Failed to revoke admin role.', 'error');
    }
  };

  if (loading) {
    return (
      <PageTransition className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </PageTransition>
    );
  }

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-gold mb-1">
            Platform Settings
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-light-on-surface">
            Roles, Feature Flags & Compliance Templates
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Control Super Admin access, platform feature toggles, GST/retention defaults, and guest messaging copy.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveSettings()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Platform Config'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Feature Flags */}
        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-brand-indigo">
            <Sliders className="w-5 h-5 stroke-[1.75]" />
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Feature Flags
            </h2>
          </div>

          <div className="divide-y divide-light-outline-variant">
            {FEATURE_FLAG_META.map((flag) => {
              const enabled = config.featureFlags[flag.key];
              return (
                <div
                  key={flag.key}
                  className="py-3.5 flex items-start justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-light-on-surface">
                      {flag.label}
                    </p>
                    <p className="text-xs text-light-on-surface-variant mt-0.5">
                      {flag.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => handleToggleFlag(flag.key)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                      enabled ? 'bg-brand-indigo' : 'bg-light-outline-variant'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-light-outline-variant text-xs">
            <div>
              <label className="block font-medium text-light-on-surface-variant mb-1">
                Default GST Rate (%)
              </label>
              <input
                type="number"
                min={0}
                max={40}
                value={config.gstRate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    gstRate: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block font-medium text-light-on-surface-variant mb-1">
                DPDP Face Retention (Days)
              </label>
              <input
                type="number"
                min={7}
                max={3650}
                value={config.defaultRetentionDays}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultRetentionDays: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-semibold tabular-nums"
              />
            </div>
          </div>
        </MotionCard>

        {/* Roles & Super Admin Allowlist */}
        <MotionCard className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-brand-gold">
            <ShieldCheck className="w-5 h-5 stroke-[1.75]" />
            <h2 className="font-display text-xl font-semibold text-light-on-surface">
              Role-Based Access & Super Admins
            </h2>
          </div>

          <div className="p-3.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand-gold">
                Root Super Admin
              </p>
              <p className="text-sm font-semibold text-light-on-surface mt-0.5">
                {BOOTSTRAP_ADMIN_EMAIL}
              </p>
            </div>
            <span className="text-xs font-semibold text-success">Permanent</span>
          </div>

          {admins.length > 0 && (
            <div className="divide-y divide-light-outline-variant">
              {admins.map((a) => (
                <div
                  key={a.uid}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-light-on-surface truncate">
                      {a.email}
                    </p>
                    <p className="text-light-on-surface-variant font-mono truncate">
                      UID: {a.uid} · Granted {a.grantedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRevokeAdmin(a.uid, a.email)}
                    className="p-2 rounded-xl text-light-error hover:bg-blush-rose/60 cursor-pointer shrink-0"
                    aria-label={`Revoke admin ${a.email}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleGrantAdmin}
            className="pt-3 border-t border-light-outline-variant space-y-3 text-xs"
          >
            <p className="font-semibold text-light-on-surface flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-brand-indigo" />
              Grant Super Admin Role (Firestore Allowlist)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                placeholder="Firebase Auth UID"
                className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-mono"
              />
              <input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="teammate@facefolio.in"
                className="px-3 py-2 rounded-xl bg-light-surface-container-low border border-light-outline-variant"
              />
            </div>
            <button
              type="submit"
              disabled={granting}
              className="px-4 py-2 rounded-xl bg-brand-indigo-tint text-brand-indigo font-semibold hover:bg-brand-indigo/15 cursor-pointer disabled:opacity-50"
            >
              {granting ? 'Granting…' : 'Grant Super Admin'}
            </button>
          </form>
        </MotionCard>
      </div>

      {/* Template Editors */}
      <MotionCard className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-brand-indigo">
          <FileText className="w-5 h-5 stroke-[1.75]" />
          <h2 className="font-display text-xl font-semibold text-light-on-surface">
            Global Consent & Messaging Templates
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-light-on-surface mb-1.5">
              Guest Consent Banner Copy
            </label>
            <textarea
              rows={4}
              value={config.templates.guestConsentText}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  templates: {
                    ...prev.templates,
                    guestConsentText: e.target.value,
                  },
                }))
              }
              className="w-full p-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs leading-relaxed focus:outline-none focus:border-brand-indigo"
            />
          </div>

          <div>
            <label className="block font-semibold text-light-on-surface mb-1.5">
              WhatsApp OTP Message Template
            </label>
            <textarea
              rows={4}
              value={config.templates.whatsappOtpTemplate}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  templates: {
                    ...prev.templates,
                    whatsappOtpTemplate: e.target.value,
                  },
                }))
              }
              className="w-full p-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs leading-relaxed focus:outline-none focus:border-brand-indigo"
            />
          </div>

          <div>
            <label className="block font-semibold text-light-on-surface mb-1.5">
              Takedown & Erasure Confirmation
            </label>
            <textarea
              rows={4}
              value={config.templates.takedownConfirmationText}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  templates: {
                    ...prev.templates,
                    takedownConfirmationText: e.target.value,
                  },
                }))
              }
              className="w-full p-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-xs leading-relaxed focus:outline-none focus:border-brand-indigo"
            />
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <Settings className="w-3.5 h-3.5" />
            Last updated: {config.updatedAt}
          </span>
          <span>Changes apply to newly published wedding galleries.</span>
        </div>
      </MotionCard>
    </PageTransition>
  );
};

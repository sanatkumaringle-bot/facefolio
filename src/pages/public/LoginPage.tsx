import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { PageTransition, SafeImage } from '../../components/ui/DesignPrimitives';
import { STITCH_IMAGES } from '../../data/mockData';

type AuthMode = 'signin' | 'signup' | 'forgot';

export const LoginPage: React.FC = () => {
  const {
    user,
    profile,
    authReady,
    signingIn,
    authError,
    clearAuthError,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    resendVerificationEmail,
    signOutUser,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [studioName, setStudioName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const switchMode = (next: AuthMode) => {
    clearAuthError();
    setResetSent(false);
    setMode(next);
  };

  const redirectAfterAuth = (signedProfile: NonNullable<typeof profile>) => {
    if (fromPath && fromPath.startsWith('/admin') && signedProfile.role !== 'admin') {
      navigate('/app', { replace: true });
      return;
    }
    if (fromPath) {
      navigate(fromPath, { replace: true });
      return;
    }
    navigate(signedProfile.role === 'admin' ? '/admin' : '/app', { replace: true });
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!email.trim() || !password) {
      showToast('Enter both your email and password.', 'error');
      return;
    }
    const signedProfile = await signInWithEmail(email, password);
    if (signedProfile) {
      showToast(`Welcome back, ${signedProfile.name}`, 'success');
      redirectAfterAuth(signedProfile);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!name.trim() || !studioName.trim() || !email.trim() || password.length < 6) {
      showToast(
        'Please complete your name, studio name, valid email, and a 6+ character password.',
        'error'
      );
      return;
    }
    const signedProfile = await signUpWithEmail({
      name,
      studioName,
      email,
      password,
    });
    if (signedProfile) {
      showToast(`Studio account created for ${signedProfile.studioName}!`, 'success');
      redirectAfterAuth(signedProfile);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    if (!email.trim()) {
      showToast('Enter your registered studio email.', 'error');
      return;
    }
    const ok = await resetPassword(email);
    if (ok) {
      setResetSent(true);
      showToast('Password reset link sent to your email.', 'success');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Signed out cleanly', 'info');
  };

  const handleResendVerification = async () => {
    const ok = await resendVerificationEmail();
    if (ok) {
      showToast('Verification email sent. Check your inbox.', 'success');
    } else {
      showToast('Unable to send verification email right now.', 'error');
    }
  };

  return (
    <PageTransition className="py-10 sm:py-14 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch bg-white rounded-[24px] border border-light-outline-variant shadow-editorial-md overflow-hidden">
        {/* Editorial Left Portrait */}
        <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-[600px]">
          <SafeImage
            src={STITCH_IMAGES.bridalPortrait}
            alt="Indian bridal portrait captured by Atelier Aarav Photography"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2A2733]/80 via-[#2A2733]/20 to-transparent p-7 flex flex-col justify-end text-white">
            <p className="text-[11px] uppercase tracking-[0.14em] text-white/80 font-medium mb-1">
              FaceFolio Studio Access
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold leading-snug">
              “From Google Drive RAW export to 412 happy guests on WhatsApp in one evening.”
            </p>
            <p className="text-xs text-white/80 mt-2">
              Aarav Mehta • Atelier Aarav Photography, Pune
            </p>
          </div>
        </div>

        {/* Email Auth Form Column */}
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-indigo-tint text-brand-indigo text-xs font-medium">
              <Camera className="w-3.5 h-3.5 stroke-[1.75]" />
              FaceFolio Studio Portal
            </div>

            {!authReady ? (
              <div className="space-y-4 py-4">
                <div className="h-8 w-56 rounded-xl skeleton-shimmer" />
                <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
                <div className="h-12 w-full rounded-2xl skeleton-shimmer" />
              </div>
            ) : user && profile ? (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-light-on-surface">
                    Signed in to FaceFolio
                  </h1>
                  <p className="text-sm text-light-on-surface-variant mt-1.5">
                    Your studio email session is active and synced with Firestore.
                  </p>
                </div>

                <div className="rounded-[20px] bg-light-surface-container-low border border-light-outline-variant p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-light-on-surface truncate">
                        {profile.studioName}
                      </p>
                      <p className="text-xs text-light-on-surface-variant mt-0.5 truncate">
                        {profile.name} • {profile.email}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success/12 text-success text-xs font-semibold capitalize shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[2]" />
                      {profile.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-light-on-surface-variant">
                    <span>
                      Current Plan:{' '}
                      <span className="font-semibold text-light-on-surface capitalize">
                        {profile.plan}
                      </span>
                    </span>
                    {!user.emailVerified && (
                      <button
                        type="button"
                        onClick={() => void handleResendVerification()}
                        className="text-brand-indigo font-semibold hover:underline cursor-pointer"
                      >
                        Verify Email
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <Link
                    to="/app"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 transition-opacity"
                  >
                    <LayoutDashboard className="w-4 h-4 stroke-[1.75]" />
                    Open Photographer Panel
                    <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                  </Link>

                  {profile.role === 'admin' && (
                    <Link
                      to="/admin"
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-brand-gold/15 border border-brand-gold/30 text-light-on-surface text-sm font-semibold hover:bg-brand-gold/25 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-brand-gold stroke-[1.75]" />
                      Open Super Admin Panel
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border border-light-outline-variant text-light-on-surface-variant hover:text-light-error hover:bg-blush-rose/40 text-sm font-medium transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 stroke-[1.75]" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Segmented Switcher */}
                {mode !== 'forgot' && (
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-light-surface-container-low border border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className={`py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        mode === 'signin'
                          ? 'bg-white text-light-on-surface shadow-editorial-sm'
                          : 'text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      Email Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className={`py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        mode === 'signup'
                          ? 'bg-white text-light-on-surface shadow-editorial-sm'
                          : 'text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      Create Studio Account
                    </button>
                  </div>
                )}

                <div>
                  <h1 className="font-display text-3xl font-semibold text-light-on-surface leading-tight">
                    {mode === 'signin'
                      ? 'Welcome back to your studio.'
                      : mode === 'signup'
                      ? 'Start your photography studio.'
                      : 'Reset your password.'}
                  </h1>
                  <p className="text-sm text-light-on-surface-variant mt-1.5 leading-relaxed">
                    {mode === 'signin'
                      ? 'Sign in with your studio email and password to manage events, leads, and client galleries.'
                      : mode === 'signup'
                      ? 'Create your FaceFolio account in seconds. Guests never need an account to find their photos.'
                      : 'Enter your email address and we will send a secure password reset link.'}
                  </p>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-4 rounded-2xl bg-blush-rose border border-light-error/25 text-light-on-error-container text-xs sm:text-sm"
                  >
                    <AlertCircle className="w-4 h-4 text-light-error shrink-0 mt-0.5 stroke-[1.75]" />
                    <span>{authError}</span>
                  </div>
                )}

                {mode === 'signin' && (
                  <form onSubmit={handleSignInSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="signin-email"
                        className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                      >
                        Studio Email
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="signin-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="aarav@atelieraarav.in"
                          className="w-full pl-10 pr-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand-indigo"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="signin-password"
                          className="block text-xs font-medium text-light-on-surface-variant"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-brand-indigo hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="signin-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-11 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-brand-indigo"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                    >
                      {signingIn ? 'Signing In...' : 'Sign In with Email'}
                      <ArrowRight className="w-4 h-4 stroke-[2]" />
                    </button>
                  </form>
                )}

                {mode === 'signup' && (
                  <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="signup-name"
                          className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                        >
                          Your Name
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-name"
                            type="text"
                            required
                            autoComplete="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Aarav Mehta"
                            className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="signup-studio"
                          className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                        >
                          Studio Name
                        </label>
                        <div className="relative">
                          <Building2 className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="signup-studio"
                            type="text"
                            required
                            value={studioName}
                            onChange={(e) => setStudioName(e.target.value)}
                            placeholder="Atelier Aarav"
                            className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="signup-email"
                        className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="signup-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="studio@example.in"
                          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="signup-password"
                        className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                      >
                        Create Password (min. 6 characters)
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="signup-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Choose a strong password"
                          className="w-full pl-10 pr-11 py-2.5 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={signingIn}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-indigo-gradient text-white text-sm font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                    >
                      {signingIn ? 'Creating Account...' : 'Create Free Studio Account'}
                      <ArrowRight className="w-4 h-4 stroke-[2]" />
                    </button>
                  </form>
                )}

                {mode === 'forgot' && (
                  <form onSubmit={handleForgotSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="forgot-email"
                        className="block text-xs font-medium text-light-on-surface-variant mb-1.5"
                      >
                        Registered Studio Email
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="forgot-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="aarav@atelieraarav.in"
                          className="w-full pl-10 pr-4 py-3 rounded-2xl bg-light-surface-container-low border border-light-outline-variant text-sm text-light-on-surface focus:outline-none focus:border-brand-indigo"
                        />
                      </div>
                    </div>

                    {resetSent && (
                      <div className="p-3.5 rounded-2xl bg-success/10 border border-success/20 text-success text-xs font-medium">
                        Password reset instructions have been sent to {email}.
                      </div>
                    )}

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => switchMode('signin')}
                        className="flex-1 py-3 rounded-2xl border border-light-outline-variant text-xs font-semibold text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
                      >
                        Back to Sign In
                      </button>
                      <button
                        type="submit"
                        disabled={signingIn}
                        className="flex-1 py-3 rounded-2xl bg-indigo-gradient text-white text-xs font-semibold shadow-editorial-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
                      >
                        {signingIn ? 'Sending...' : 'Send Reset Link'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="pt-4 border-t border-light-outline-variant text-xs text-light-on-surface-variant space-y-1.5">
                  <p>
                    New studios start on the{' '}
                    <span className="font-semibold text-light-on-surface">Free / Starter</span>{' '}
                    plan with instant access to Google Drive gallery sync.
                  </p>
                  <p>
                    Looking for wedding photos as a guest?{' '}
                    <Link
                      to="/e/sharma-wedding"
                      className="text-brand-indigo font-medium hover:underline"
                    >
                      Open Guest Selfie Demo
                    </Link>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

const BOOTSTRAP_ADMIN_EMAIL = 'sanatkumaringle@gmail.com';

interface SignUpParams {
  name: string;
  studioName: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  signUpWithEmail: (params: SignUpParams) => Promise<UserProfile | null>;
  resetPassword: (email: string) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes or reset your password.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password).';
    case 'auth/network-request-failed':
      return 'Network interrupted during authentication. Check your connection and retry.';
    default: {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('the client is offline') || raw.includes('unavailable')) {
        return 'Signed in, but Cloud Firestore is temporarily unreachable. Please retry in a moment.';
      }
      if (raw.startsWith('{') && raw.includes('"error"')) {
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          if (parsed.error?.includes('offline')) {
            return 'Cloud Firestore could not be reached. Please check your connection and retry.';
          }
          return parsed.error || 'Unable to sync your studio profile with Firestore.';
        } catch {
          // fall through
        }
      }
      return raw || 'Unable to complete email authentication.';
    }
  }
}

function formatCreatedAt(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

async function syncUserProfile(
  firebaseUser: User,
  overrides?: { name?: string; studioName?: string }
): Promise<UserProfile> {
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(db, 'users', firebaseUser.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data();
    const role: UserRole =
      data.role === 'admin' ||
      (firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified)
        ? 'admin'
        : 'photographer';

    return {
      id: String(data.id || firebaseUser.uid),
      name: String(data.name || firebaseUser.displayName || 'Studio Photographer'),
      studioName: String(data.studioName || 'Atelier Studio'),
      email: String(data.email || firebaseUser.email || ''),
      role,
      plan:
        data.plan === 'free' ||
        data.plan === 'pro' ||
        data.plan === 'studio' ||
        data.plan === 'atelier' ||
        data.plan === 'per_event'
          ? data.plan
          : 'starter',
      status:
        data.status === 'suspended' || data.status === 'pending_kyc'
          ? data.status
          : 'active',
      city: data.city ? String(data.city) : undefined,
      createdAt: formatCreatedAt(data.createdAt),
    };
  }

  const displayName = (
    overrides?.name ||
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'Aarav Studio'
  )
    .trim()
    .slice(0, 120);
  const firstName = displayName.split(' ')[0] || 'Atelier';
  const studioName = (
    overrides?.studioName || `${firstName} Photography Studio`
  )
    .trim()
    .slice(0, 160);
  const email = (firebaseUser.email || '').trim().slice(0, 200);
  const role: UserRole =
    email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified
      ? 'admin'
      : 'photographer';

  const newUserPayload = {
    id: firebaseUser.uid,
    name: displayName,
    studioName,
    email,
    role,
    plan: 'starter',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newUserPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    id: firebaseUser.uid,
    name: displayName,
    studioName,
    email,
    role,
    plan: 'starter',
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const refreshProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    try {
      await current.reload();
      const synced = await syncUserProfile(current);
      setProfile(synced);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to load studio profile.');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const synced = await syncUserProfile(firebaseUser);
        setProfile(synced);
        setAuthError(null);
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg.includes('the client is offline') || msg.includes('unavailable')) {
          setAuthError('Signed in, but Cloud Firestore is temporarily unreachable. Please check your connection.');
        } else {
          setAuthError(
            error instanceof Error
              ? 'Signed in, but studio profile sync hit a permission rule check.'
              : 'Failed to load profile.'
          );
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<UserProfile | null> => {
      setSigningIn(true);
      setAuthError(null);
      try {
        const credential = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        const synced = await syncUserProfile(credential.user);
        setUser(credential.user);
        setProfile(synced);
        return synced;
      } catch (error) {
        setAuthError(mapAuthError(error));
        return null;
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  const signUpWithEmail = useCallback(
    async ({ name, studioName, email, password }: SignUpParams): Promise<UserProfile | null> => {
      setSigningIn(true);
      setAuthError(null);
      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(credential.user, { displayName: name.trim() });
        try {
          await sendEmailVerification(credential.user);
        } catch {
          // Non-fatal if verification email rate-limited or not configured
        }
        const synced = await syncUserProfile(credential.user, {
          name: name.trim(),
          studioName: studioName.trim(),
        });
        setUser(credential.user);
        setProfile(synced);
        return synced;
      } catch (error) {
        setAuthError(mapAuthError(error));
        return null;
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  const resetPassword = useCallback(async (email: string): Promise<boolean> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return true;
    } catch (error) {
      setAuthError(mapAuthError(error));
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch {
      return false;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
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
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

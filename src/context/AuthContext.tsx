import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_MANAGER_EMAIL,
  db,
  handleFirestoreError,
  loginWithEmail,
  loginWithGoogle,
  logoutFirebase,
  OperationType,
  registerWithEmail,
  requestPasswordReset,
  testFirestoreConnection,
} from '../lib/firebase';
import type { UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isManager: boolean;
  authReady: boolean;
  firestoreOnline: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInGoogle: () => Promise<boolean>;
  signInEmail: (email: string, password: string) => Promise<boolean>;
  signUpEmail: (name: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  updateUserProfile: (updates: {
    name?: string;
    phone?: string;
    photoUrl?: string;
    savedAddresses?: string[];
    notificationsEnabled?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatAuthMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In below or enable Email/Password under Authentication > Sign-in method.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  return raw.replace('Firebase: ', '');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    testFirestoreConnection().then(setFirestoreOnline);
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubAdmin: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      if (unsubAdmin) {
        unsubAdmin();
        unsubAdmin = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setIsAdminDoc(false);
        setAuthReady(true);
        return;
      }

      const isBootstrappedManager =
        user.emailVerified &&
        user.email?.toLowerCase() === BOOTSTRAPPED_MANAGER_EMAIL.toLowerCase();

      const userRef = doc(db, 'users', user.uid);
      if (user.emailVerified) {
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            const newProfile = {
              uid: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Guest Diner',
              email: user.email || '',
              phone: '',
              photoUrl: user.photoURL || '',
              role: isBootstrappedManager ? 'manager' : 'customer',
              savedAddresses: [],
              notificationsEnabled: true,
              disabled: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(userRef, newProfile);
          }
        } catch (error) {
          console.error('Profile initialization error:', error);
        }
      }

      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          } else {
            setProfile({
              uid: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Guest',
              email: user.email || '',
              photoUrl: user.photoURL || '',
              role: isBootstrappedManager ? 'manager' : 'customer',
              savedAddresses: [],
              notificationsEnabled: true,
              disabled: false,
              createdAt: null,
              updatedAt: null,
            });
          }
          setAuthReady(true);
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        },
      );

      unsubAdmin = onSnapshot(
        doc(db, 'admins', user.uid),
        (snap) => {
          setIsAdminDoc(snap.exists());
        },
        () => {
          setIsAdminDoc(false);
        },
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubAdmin) unsubAdmin();
    };
  }, []);

  const isManager = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_MANAGER_EMAIL.toLowerCase() ||
        isAdminDoc ||
        profile?.role === 'manager'),
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await loginWithGoogle();
      return true;
    } catch (err) {
      setAuthError(formatAuthMessage(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await loginWithEmail(email.trim(), password);
      return true;
    } catch (err) {
      setAuthError(formatAuthMessage(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUpEmail = useCallback(async (name: string, email: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await registerWithEmail(name.trim(), email.trim(), password);
      return true;
    } catch (err) {
      setAuthError(formatAuthMessage(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await requestPasswordReset(email.trim());
      return true;
    } catch (err) {
      setAuthError(formatAuthMessage(err));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await logoutFirebase();
  }, []);

  const updateUserProfile = useCallback(
    async (updates: {
      name?: string;
      phone?: string;
      photoUrl?: string;
      savedAddresses?: string[];
      notificationsEnabled?: boolean;
    }) => {
      if (!firebaseUser) return;
      const path = `users/${firebaseUser.uid}`;
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [firebaseUser],
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        isManager,
        authReady,
        firestoreOnline,
        authBusy,
        authError,
        clearAuthError,
        signInGoogle,
        signInEmail,
        signUpEmail,
        resetPassword,
        signOut,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

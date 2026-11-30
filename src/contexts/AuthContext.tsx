import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  ensureMasterAdminDoc,
  googleProvider,
} from '../lib/firebase';

export interface StaffProfile {
  authorized: boolean;
  email: string;
  name: string;
  role: 'master' | 'technician';
  isMaster: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  staffProfile: StaffProfile | null;
  isCheckingStaff: boolean;
  staffError: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendResetPassword: (email: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  refreshStaffProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffProfile, setStaffProfile] = useState<StaffProfile | null>(null);
  const [isCheckingStaff, setIsCheckingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);

  const verifyStaffAccess = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setStaffProfile(null);
      setStaffError(null);
      setIsCheckingStaff(false);
      return;
    }

    setIsCheckingStaff(true);
    setStaffError(null);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setStaffProfile({
          authorized: false,
          email: firebaseUser.email || '',
          name: firebaseUser.displayName || '',
          role: 'technician',
          isMaster: false,
        });
        setStaffError(json.error || 'Conta sem permissão de acesso.');
        return;
      }

      setStaffProfile(json as StaffProfile);
      if (firebaseUser.emailVerified) {
        void ensureMasterAdminDoc(firebaseUser).catch(() => {
          // Non-blocking sync when rules/console verification completes
        });
      }
    } catch {
      setStaffError('Erro ao validar credenciais no servidor.');
      setStaffProfile(null);
    } finally {
      setIsCheckingStaff(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      void verifyStaffAccess(firebaseUser);
    });
    return () => unsub();
  }, [verifyStaffAccess]);

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signInWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const sendResetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const sendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setStaffProfile(null);
    setStaffError(null);
  };

  const getIdToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const refreshStaffProfile = async () => {
    await verifyStaffAccess(auth.currentUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        staffProfile,
        isCheckingStaff,
        staffError,
        signInWithEmail,
        signInWithGoogle,
        sendResetPassword,
        sendVerification,
        logout,
        getIdToken,
        refreshStaffProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

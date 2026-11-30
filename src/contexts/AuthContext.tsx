import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  supabase,
  signInWithPassword as supabaseSignInWithPassword,
  signInWithGoogle as supabaseSignInWithGoogle,
  resetPasswordForEmail as supabaseResetPassword,
  resendSignUpEmail as supabaseResendSignUp,
  signOut as supabaseSignOut,
  getSession,
} from '../lib/supabase';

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

  const verifyStaffAccess = useCallback(async (
    supabaseUser: User | null,
    accessToken?: string
  ) => {
    if (!supabaseUser) {
      setStaffProfile(null);
      setStaffError(null);
      setIsCheckingStaff(false);
      return;
    }

    setIsCheckingStaff(true);
    setStaffError(null);
    try {
      const token = accessToken || (await getSession())?.access_token;
      if (!token) {
        setStaffProfile({
          authorized: false,
          email: supabaseUser.email || '',
          name: supabaseUser.user_metadata?.full_name || supabaseUser.email || '',
          role: 'technician',
          isMaster: false,
        });
        setStaffError('Sessão expirada. Faça login novamente.');
        return;
      }

      const res = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setStaffProfile({
          authorized: false,
          email: supabaseUser.email || '',
          name: supabaseUser.user_metadata?.full_name || supabaseUser.email || '',
          role: 'technician',
          isMaster: false,
        });
        setStaffError(json.error || 'Conta sem permissão de acesso.');
        return;
      }

      setStaffProfile(json as StaffProfile);
    } catch {
      setStaffError('Erro ao validar credenciais no servidor.');
      setStaffProfile(null);
    } finally {
      setIsCheckingStaff(false);
    }
  }, []);

  useEffect(() => {
    // Initial session check
    getSession().then((session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
      if (session?.user) {
        void verifyStaffAccess(session.user, session.access_token);
      }
    });

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
      if (session?.user) {
        void verifyStaffAccess(session.user, session.access_token);
      } else {
        setStaffProfile(null);
        setStaffError(null);
        setIsCheckingStaff(false);
      }
    });

    return () => subscription.unsubscribe();
  }, [verifyStaffAccess]);

  const signInWithEmail = async (email: string, password: string) => {
    await supabaseSignInWithPassword(email.trim(), password);
  };

  const signInWithGoogle = async () => {
    await supabaseSignInWithGoogle();
  };

  const sendResetPassword = async (email: string) => {
    await supabaseResetPassword(email.trim());
  };

  const sendVerification = async () => {
    if (user?.email) {
      await supabaseResendSignUp(user.email);
    }
  };

  const logout = async () => {
    await supabaseSignOut();
    setStaffProfile(null);
    setStaffError(null);
  };

  const getIdToken = async () => {
    const session = await getSession();
    return session?.access_token ?? null;
  };

  const refreshStaffProfile = async () => {
    await verifyStaffAccess(user);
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
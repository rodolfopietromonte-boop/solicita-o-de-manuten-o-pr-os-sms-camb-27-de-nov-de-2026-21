import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

// Env vars are injected by Vite: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.error(
    '[Supabase] Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY não configuradas. ' +
      'A autenticação não funcionará até preencher o arquivo .env.'
  );
}

// Fallback to placeholder so the app doesn't crash at import if not configured yet.
// Auth calls will fail with a clear error until the env vars are set.
export const supabase: SupabaseClient = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key'
);

export const MASTER_ADMIN_EMAIL = 'manutencaosaude@cambe.pr.gov.br';

function assertConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Supabase não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no arquivo .env e reinicie o servidor.'
    );
  }
}

/**
 * Sign in with email and password.
 * Throws on failure (Supabase will reject invalid credentials).
 */
export async function signInWithPassword(
  email: string,
  password: string
): Promise<User> {
  assertConfigured();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const msg =
      error.message ||
      'Credenciais inválidas. Verifique e-mail e senha.';
    throw new Error(msg);
  }

  if (!data.user) {
    throw new Error('Nenhum usuário retornado pelo login.');
  }

  return data.user;
}

/**
 * Sign in with Google via OAuth.
 * Initiates a redirect to Google; the session is established on return.
 */
export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      // Redirect back to the same origin after auth
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    const msg = error.message || 'Falha ao iniciar login com Google.';
    throw new Error(msg);
  }
}

/**
 * Reset password for a given email.
 * Sends a reset link to the supplied email address.
 */
export async function resetPasswordForEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // Redirect to the app after the user resets their password
    redirectTo: window.location.origin + '/auth/callback',
  });

  if (error) {
    const msg = error.message || 'Não foi possível enviar o e-mail de redefinição.';
    throw new Error(msg);
  }
}

/**
 * Resend email confirmation (signup resend) for a given user email.
 * Works for unconfirmed users; if the user already has a confirmed session,
 * this may have no effect or send a confirmation email.
 */
export async function resendSignUpEmail(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });

  if (error) {
    const msg = error.message || 'Não foi possível reenviar o e-mail de confirmação.';
    throw new Error(msg);
  }
}

/**
 * Sign out the current user.
 */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();

  if (error) {
    const msg = error.message || 'Não foi possível fazer logout.';
    throw new Error(msg);
  }
}

/**
 * Get the current session (access token included).
 * Returns the session object or null if no user is signed in.
 */
export async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error('Erro ao obter sessão Supabase:', error);
    return null;
  }

  return data.session;
}

/**
 * Check whether the current user has a confirmed e-mail.
 * Returns true if the user's e-mail is verified / confirmed.
 */
export function isEmailConfirmed(user: User | null): boolean {
  if (!user) return false;
  // Supabase stores the confirmation timestamp in email_confirmed_at
  return Boolean(user.email_confirmed_at);
}
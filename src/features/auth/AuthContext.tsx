import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AuthContext,
  type SignUpInput,
  type SignUpResult,
} from '@/features/auth/auth-context';
import { getSupabaseClient, isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { AccountRole, DoctorVerification, Profile } from '@/types/database';

/**
 * Manages Supabase Auth session, user profile, and doctor verification status.
 * Keeps onAuthStateChange synchronous to avoid supabase-js v2 auth lock deadlocks.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authInitialized, setAuthInitialized] = useState<boolean>(!isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [latestVerification, setLatestVerification] = useState<DoctorVerification | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);

  const loadProfileAndVerification = useCallback(async (userId: string) => {
    const client = getSupabaseClient();
    setProfileLoading(true);
    setProfileError(null);

    try {
      const { data: profileData, error: profileErr } = await client
        .from('profiles')
        .select(
          `
          *,
          specialty:specialties(id, name, slug, category, accent_color),
          facility:facilities(id, name, facility_type, city, province, is_sample_data)
        `,
        )
        .eq('id', userId)
        .maybeSingle();

      if (profileErr) {
        throw profileErr;
      }

      setProfile((profileData as Profile | null) ?? null);

      const { data: verifData, error: verifErr } = await client
        .from('doctor_verifications')
        .select('*')
        .eq('doctor_id', userId)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (verifErr) {
        throw verifErr;
      }

      setLatestVerification((verifData as DoctorVerification | null) ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memuat profil pengguna.';
      setProfileError(message);
      setProfile(null);
      setLatestVerification(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthInitialized(true);
      return;
    }

    let mounted = true;

    void supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!mounted) return;
        setSession(initialSession);
        setAuthInitialized(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthInitialized(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthInitialized(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    if (!authInitialized) return;

    if (!userId) {
      setProfile(null);
      setLatestVerification(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    void loadProfileAndVerification(userId);
  }, [authInitialized, userId, loadProfileAndVerification]);

  const refreshAuthState = useCallback(async () => {
    if (!supabase) return;
    const {
      data: { session: currentSession },
    } = await supabase.auth.getSession();
    setSession(currentSession);
    if (currentSession?.user?.id) {
      await loadProfileAndVerification(currentSession.user.id);
    }
  }, [loadProfileAndVerification]);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw error;
    }

    if (data.session) {
      setSession(data.session);
    }
  }, []);

  const signUp = useCallback(async (input: SignUpInput): Promise<SignUpResult> => {
    const client = getSupabaseClient();
    const safeRole: Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'> =
      input.role === 'SPECIALIST' ? 'SPECIALIST' : 'GENERAL_PRACTITIONER';

    const { data, error } = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: {
          full_name: input.fullName.trim(),
          title_prefix: input.titlePrefix.trim() || 'dr.',
          title_suffix: input.titleSuffix?.trim() || null,
          role: safeRole,
          specialty_id: input.specialtyId || null,
          primary_facility_id: input.primaryFacilityId || null,
        },
      },
    });

    if (error) {
      throw error;
    }

    const hasActiveSession = Boolean(data.session);
    if (data.session) {
      setSession(data.session);
    }

    return {
      user: data.user,
      session: data.session,
      requiresEmailConfirmation: !hasActiveSession,
    };
  }, []);

  const resendConfirmationEmail = useCallback(async (email: string) => {
    const client = getSupabaseClient();
    const { error } = await client.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (error) {
      throw error;
    }
  }, []);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    const { error } = await client.auth.signOut();
    if (error) {
      throw error;
    }
    setSession(null);
    setProfile(null);
    setLatestVerification(null);
    setProfileError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        latestVerification,
        profileError,
        loading: !authInitialized || profileLoading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        resendConfirmationEmail,
        signOut,
        refreshAuthState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

import { createContext, useContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { AccountRole, DoctorVerification, Profile } from '@/types/database';

export interface SignUpInput {
  email: string;
  password: string;
  fullName: string;
  titlePrefix: string;
  titleSuffix?: string;
  role: Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'>;
  specialtyId: string;
  primaryFacilityId: string;
}

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  requiresEmailConfirmation: boolean;
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  latestVerification: DoctorVerification | null;
  profileError: string | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  resendConfirmationEmail: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAuthState: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipanggil di dalam AuthProvider.');
  }
  return ctx;
}

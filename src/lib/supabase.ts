import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

let client: SupabaseClient | null = null;

if (isSupabaseConfigured && supabaseUrl && supabaseAnonKey) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Returns the browser Supabase client using only public anon credentials.
 * Throws a clear Indonesian error if VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    throw new Error(
      'Konfigurasi Supabase belum tersedia. Salin VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY ke file .env atau .env.local.',
    );
  }
  return client;
}

export const supabase = client;

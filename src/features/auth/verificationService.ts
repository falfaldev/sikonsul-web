import { getSupabaseClient } from '@/lib/supabase';
import type {
  AuditLog,
  DoctorVerification,
  Facility,
  Profile,
  Specialty,
  VerificationStatus,
} from '@/types/database';

const ALLOWED_DOC_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Translates common Supabase Auth / PostgREST errors into clear Indonesian messages.
 */
export function formatAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email Anda belum dikonfirmasi. Silakan cek kotak masuk email atau kirim ulang tautan verifikasi.';
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.';
  }
  if (lower.includes('password should be at least')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (lower.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat sebelum mencoba lagi.';
  }
  return message || 'Terjadi kendala saat memproses permintaan Anda.';
}

export function isEmailNotConfirmedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return message.toLowerCase().includes('email not confirmed');
}

export function validateVerificationFile(file: File | null, label: string): string | null {
  if (!file) {
    return `File ${label} wajib diunggah.`;
  }
  if (!ALLOWED_DOC_TYPES.has(file.type)) {
    return `Format file ${label} harus PDF, JPG, atau PNG.`;
  }
  if (file.size > MAX_DOC_BYTES) {
    return `Ukuran file ${label} maksimal 5 MB.`;
  }
  return null;
}

export async function fetchReferenceData(): Promise<{
  specialties: Specialty[];
  facilities: Facility[];
}> {
  const client = getSupabaseClient();

  const [specRes, facRes] = await Promise.all([
    client
      .from('specialties')
      .select('*')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('facilities')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true }),
  ]);

  if (specRes.error) throw specRes.error;
  if (facRes.error) throw facRes.error;

  return {
    specialties: (specRes.data ?? []) as Specialty[],
    facilities: (facRes.data ?? []) as Facility[],
  };
}

function buildSafeStoragePath(userId: string, prefix: 'str' | 'sip', file: File): string {
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf';
  const unique = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}`;
  return `${userId}/${prefix}-${unique}.${ext}`;
}

export async function uploadAndSubmitVerification(params: {
  userId: string;
  strNumber: string;
  sipNumber: string;
  strFile: File;
  sipFile: File;
  additionalNotes?: string;
}): Promise<string> {
  const client = getSupabaseClient();

  const strErr = validateVerificationFile(params.strFile, 'STR');
  if (strErr) throw new Error(strErr);
  const sipErr = validateVerificationFile(params.sipFile, 'SIP');
  if (sipErr) throw new Error(sipErr);

  const strPath = buildSafeStoragePath(params.userId, 'str', params.strFile);
  const sipPath = buildSafeStoragePath(params.userId, 'sip', params.sipFile);

  const [strUpload, sipUpload] = await Promise.all([
    client.storage
      .from('verification-docs')
      .upload(strPath, params.strFile, { upsert: false, contentType: params.strFile.type }),
    client.storage
      .from('verification-docs')
      .upload(sipPath, params.sipFile, { upsert: false, contentType: params.sipFile.type }),
  ]);

  if (strUpload.error) throw strUpload.error;
  if (sipUpload.error) {
    // Clean up orphaned STR file if SIP fails
    await client.storage.from('verification-docs').remove([strPath]);
    throw sipUpload.error;
  }

  const { data, error } = await client.rpc('submit_doctor_verification', {
    p_str_number: params.strNumber,
    p_sip_number: params.sipNumber,
    p_str_doc_path: strPath,
    p_sip_doc_path: sipPath,
    p_additional_notes: params.additionalNotes || null,
  });

  if (error) {
    await client.storage.from('verification-docs').remove([strPath, sipPath]);
    throw error;
  }

  return String(data);
}

export async function fetchVerificationQueue(): Promise<DoctorVerification[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('doctor_verifications')
    .select(
      `
      *,
      doctor:profiles!doctor_verifications_doctor_id_fkey(
        id,
        full_name,
        title_prefix,
        title_suffix,
        role,
        specialty:specialties(id, name, slug, category, accent_color),
        facility:facilities(id, name, facility_type, city, province, is_sample_data)
      )
    `,
    )
    .order('submitted_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as DoctorVerification[];
}

export async function fetchPendingProfiles(): Promise<Profile[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('profiles')
    .select(
      `
      *,
      specialty:specialties(id, name, slug, category, accent_color),
      facility:facilities(id, name, facility_type, city, province, is_sample_data)
    `,
    )
    .in('role', ['GENERAL_PRACTITIONER', 'SPECIALIST'])
    .eq('verification_status', 'PENDING')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function createVerificationDocSignedUrl(path: string): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from('verification-docs')
    .createSignedUrl(path, 120);

  if (error) throw error;
  if (!data?.signedUrl) {
    throw new Error('Gagal membuat tautan akses dokumen.');
  }
  return data.signedUrl;
}

export async function reviewDoctorVerification(params: {
  verificationId: string;
  decision: Extract<VerificationStatus, 'APPROVED' | 'REJECTED'>;
  reviewNotes?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('review_doctor_verification', {
    p_verification_id: params.verificationId,
    p_decision: params.decision,
    p_review_notes: params.reviewNotes?.trim() || null,
  });

  if (error) throw error;
}

export async function fetchRecentAuditLogs(): Promise<AuditLog[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) throw error;
  return (data ?? []) as AuditLog[];
}

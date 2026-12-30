import { getSupabaseClient } from '@/lib/supabase';
import { validateVerificationFile } from '@/features/auth/verificationService';
import type {
  AccountRole,
  CredentialChangeRequest,
  DoctorFacility,
  Facility,
  Specialty,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export async function fetchDoctorFacilities(doctorId: string): Promise<DoctorFacility[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('doctor_facilities')
    .select(
      `
      *,
      facility:facilities(*)
    `,
    )
    .eq('doctor_id', doctorId)
    .order('is_primary', { ascending: false })
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as DoctorFacility[];
}

export async function fetchActiveFacilitiesAndSpecialties(): Promise<{
  facilities: Facility[];
  specialties: Specialty[];
}> {
  const client = getSupabaseClient();
  const [facRes, specRes] = await Promise.all([
    client.from('facilities').select('*').eq('is_active', true).order('name', { ascending: true }),
    client
      .from('specialties')
      .select('*')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
  ]);

  if (facRes.error) throw facRes.error;
  if (specRes.error) throw specRes.error;

  return {
    facilities: (facRes.data ?? []) as Facility[],
    specialties: (specRes.data ?? []) as Specialty[],
  };
}

export async function updateOwnProfessionalProfile(params: {
  userId: string;
  bio: string;
  professionalPhone: string;
  educationSummary: string;
  practiceYears: number | null;
  isAvailableForConsult: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('profiles')
    .update({
      bio: params.bio.trim() || null,
      professional_phone: params.professionalPhone.trim() || null,
      education_summary: params.educationSummary.trim() || null,
      practice_years: params.practiceYears,
      is_available_for_consult: params.isAvailableForConsult,
    })
    .eq('id', params.userId);

  if (error) throw error;
}

export async function uploadDoctorAvatar(userId: string, file: File): Promise<string> {
  if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
    throw new Error('Format foto profil harus JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Ukuran foto profil maksimal 2 MB.');
  }

  const client = getSupabaseClient();
  const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadErr } = await client.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type });

  if (uploadErr) throw uploadErr;

  const {
    data: { publicUrl },
  } = client.storage.from('avatars').getPublicUrl(filePath);

  const { error: updateErr } = await client
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', userId);

  if (updateErr) throw updateErr;

  return publicUrl;
}

export async function addDoctorFacility(params: {
  facilityId: string;
  isPrimary: boolean;
  departmentOrUnit?: string;
  scheduleNote?: string;
}): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('add_doctor_facility', {
    p_facility_id: params.facilityId,
    p_is_primary: params.isPrimary,
    p_department_or_unit: params.departmentOrUnit?.trim() || null,
    p_schedule_note: params.scheduleNote?.trim() || null,
  });

  if (error) throw error;
  return String(data);
}

export async function setPrimaryDoctorFacility(doctorFacilityId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('set_primary_doctor_facility', {
    p_doctor_facility_id: doctorFacilityId,
  });

  if (error) throw error;
}

export async function updateDoctorFacilityNotes(params: {
  doctorFacilityId: string;
  departmentOrUnit: string;
  scheduleNote: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('doctor_facilities')
    .update({
      department_or_unit: params.departmentOrUnit.trim() || null,
      schedule_note: params.scheduleNote.trim() || null,
    })
    .eq('id', params.doctorFacilityId);

  if (error) throw error;
}

export async function removeSecondaryDoctorFacility(doctorFacilityId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('doctor_facilities')
    .delete()
    .eq('id', doctorFacilityId);

  if (error) throw error;
}

export async function fetchOwnCredentialChangeRequests(
  doctorId: string,
): Promise<CredentialChangeRequest[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('credential_change_requests')
    .select(
      `
      *,
      requested_specialty:specialties(id, name, category, accent_color)
    `,
    )
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as CredentialChangeRequest[];
}

export async function submitCredentialChangeRequest(params: {
  userId: string;
  requestedRole: Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'> | null;
  requestedSpecialtyId: string | null;
  requestedTitleSuffix: string;
  strNumber: string;
  sipNumber: string;
  supportingFile: File | null;
  reason: string;
}): Promise<string> {
  const fileErr = validateVerificationFile(params.supportingFile, 'pendukung STR/SIP');
  if (fileErr) throw new Error(fileErr);
  if (!params.supportingFile) throw new Error('File pendukung wajib diunggah.');

  const client = getSupabaseClient();
  const ext =
    params.supportingFile.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf';
  const docPath = `${params.userId}/cred-change-${Date.now()}.${ext}`;

  const { error: uploadErr } = await client.storage
    .from('verification-docs')
    .upload(docPath, params.supportingFile, {
      upsert: false,
      contentType: params.supportingFile.type,
    });

  if (uploadErr) throw uploadErr;

  const { data, error } = await client.rpc('submit_credential_change_request', {
    p_requested_role: params.requestedRole,
    p_requested_specialty_id: params.requestedSpecialtyId,
    p_requested_title_suffix: params.requestedTitleSuffix.trim() || null,
    p_str_number: params.strNumber.trim(),
    p_sip_number: params.sipNumber.trim(),
    p_supporting_doc_path: docPath,
    p_reason: params.reason.trim(),
  });

  if (error) {
    await client.storage.from('verification-docs').remove([docPath]);
    throw error;
  }

  return String(data);
}

export async function fetchVerifiedDoctorProfile(
  doctorId: string,
): Promise<{
  doctor: VerifiedDoctorDirectoryItem | null;
  facilities: DoctorFacility[];
}> {
  const client = getSupabaseClient();
  const [dirRes, facRes] = await Promise.all([
    client
      .from('verified_doctor_directory')
      .select('*')
      .eq('id', doctorId)
      .maybeSingle(),
    fetchDoctorFacilities(doctorId),
  ]);

  if (dirRes.error) throw dirRes.error;

  return {
    doctor: (dirRes.data as VerifiedDoctorDirectoryItem | null) ?? null,
    facilities: facRes,
  };
}

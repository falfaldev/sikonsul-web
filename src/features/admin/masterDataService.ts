import { getSupabaseClient } from '@/lib/supabase';
import type {
  AccentColor,
  CredentialChangeRequest,
  Facility,
  FacilityType,
  Specialty,
  SpecialtyCategory,
  VerificationStatus,
} from '@/types/database';

export interface FacilityWithCount extends Facility {
  doctorCount: number;
}

export interface SpecialtyWithCount extends Specialty {
  doctorCount: number;
  parentName?: string | null;
}

export async function fetchAdminMasterData(): Promise<{
  facilities: FacilityWithCount[];
  specialties: SpecialtyWithCount[];
}> {
  const client = getSupabaseClient();

  const [facRes, specRes, profRes, docFacRes] = await Promise.all([
    client.from('facilities').select('*').order('name', { ascending: true }),
    client
      .from('specialties')
      .select('*')
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('profiles')
      .select('id, specialty_id, primary_facility_id')
      .in('role', ['GENERAL_PRACTITIONER', 'SPECIALIST']),
    client.from('doctor_facilities').select('doctor_id, facility_id'),
  ]);

  if (facRes.error) throw facRes.error;
  if (specRes.error) throw specRes.error;
  if (profRes.error) throw profRes.error;
  if (docFacRes.error) throw docFacRes.error;

  const facilityDoctorSets = new Map<string, Set<string>>();
  const specialtyCounts = new Map<string, number>();

  for (const p of profRes.data ?? []) {
    if (p.specialty_id) {
      specialtyCounts.set(p.specialty_id, (specialtyCounts.get(p.specialty_id) ?? 0) + 1);
    }
    if (p.primary_facility_id) {
      const set = facilityDoctorSets.get(p.primary_facility_id) ?? new Set<string>();
      set.add(p.id);
      facilityDoctorSets.set(p.primary_facility_id, set);
    }
  }

  for (const df of docFacRes.data ?? []) {
    const set = facilityDoctorSets.get(df.facility_id) ?? new Set<string>();
    set.add(df.doctor_id);
    facilityDoctorSets.set(df.facility_id, set);
  }

  const rawSpecialties = (specRes.data ?? []) as Specialty[];
  const specNameMap = new Map(rawSpecialties.map((s) => [s.id, s.name]));

  const facilities: FacilityWithCount[] = ((facRes.data ?? []) as Facility[]).map((f) => ({
    ...f,
    doctorCount: facilityDoctorSets.get(f.id)?.size ?? 0,
  }));

  const specialties: SpecialtyWithCount[] = rawSpecialties.map((s) => ({
    ...s,
    doctorCount: specialtyCounts.get(s.id) ?? 0,
    parentName: s.parent_specialty_id ? (specNameMap.get(s.parent_specialty_id) ?? null) : null,
  }));

  return { facilities, specialties };
}

export async function createFacility(params: {
  name: string;
  facility_type: FacilityType;
  city: string;
  province: string;
  address: string;
  is_sample_data: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('facilities').insert({
    name: params.name.trim(),
    facility_type: params.facility_type,
    city: params.city.trim(),
    province: params.province.trim(),
    address: params.address.trim() || null,
    is_sample_data: params.is_sample_data,
    is_active: true,
  });

  if (error) throw error;
}

export async function updateFacility(
  id: string,
  params: {
    name: string;
    facility_type: FacilityType;
    city: string;
    province: string;
    address: string;
    is_sample_data: boolean;
    is_active: boolean;
  },
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('facilities')
    .update({
      name: params.name.trim(),
      facility_type: params.facility_type,
      city: params.city.trim(),
      province: params.province.trim(),
      address: params.address.trim() || null,
      is_sample_data: params.is_sample_data,
      is_active: params.is_active,
    })
    .eq('id', id);

  if (error) throw error;
}

export async function toggleFacilityActive(id: string, isActive: boolean): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('facilities').update({ is_active: isActive }).eq('id', id);
  if (error) throw error;
}

export async function deleteFacility(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('facilities').delete().eq('id', id);
  if (error) throw error;
}

function slugifySpecialty(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export async function createSpecialty(params: {
  name: string;
  category: SpecialtyCategory;
  parent_specialty_id: string | null;
  accent_color: AccentColor;
}): Promise<void> {
  const client = getSupabaseClient();
  const slug = slugifySpecialty(params.name);
  if (!slug) throw new Error('Nama spesialisasi tidak valid.');

  const { error } = await client.from('specialties').insert({
    name: params.name.trim(),
    slug,
    category: params.category,
    parent_specialty_id: params.category === 'SUBSPECIALIST' ? params.parent_specialty_id : null,
    accent_color: params.accent_color,
    is_active: true,
  });

  if (error) throw error;
}

export async function updateSpecialty(
  id: string,
  params: {
    name: string;
    category: SpecialtyCategory;
    parent_specialty_id: string | null;
    accent_color: AccentColor;
    is_active: boolean;
  },
): Promise<void> {
  const client = getSupabaseClient();
  const slug = slugifySpecialty(params.name);
  if (!slug) throw new Error('Nama spesialisasi tidak valid.');

  const { error } = await client
    .from('specialties')
    .update({
      name: params.name.trim(),
      slug,
      category: params.category,
      parent_specialty_id: params.category === 'SUBSPECIALIST' ? params.parent_specialty_id : null,
      accent_color: params.accent_color,
      is_active: params.is_active,
    })
    .eq('id', id);

  if (error) throw error;
}

export async function toggleSpecialtyActive(id: string, isActive: boolean): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('specialties')
    .update({ is_active: isActive })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteSpecialty(id: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('specialties').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchAdminCredentialChangeRequests(): Promise<CredentialChangeRequest[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('credential_change_requests')
    .select(
      `
      *,
      requested_specialty:specialties(id, name, category, accent_color),
      doctor:profiles!credential_change_requests_doctor_id_fkey(
        id,
        full_name,
        title_prefix,
        title_suffix,
        role,
        specialty:specialties(id, name, slug, category, accent_color)
      )
    `,
    )
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as CredentialChangeRequest[];
}

export async function reviewCredentialChangeRequest(params: {
  requestId: string;
  decision: Extract<VerificationStatus, 'APPROVED' | 'REJECTED'>;
  reviewNotes?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('review_credential_change_request', {
    p_request_id: params.requestId,
    p_decision: params.decision,
    p_review_notes: params.reviewNotes?.trim() || null,
  });

  if (error) throw error;
}

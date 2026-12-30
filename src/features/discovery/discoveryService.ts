import { getSupabaseClient } from '@/lib/supabase';
import type {
  DoctorConnection,
  Specialty,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

export async function fetchDiscoveryDirectory(currentUserId: string): Promise<{
  doctors: VerifiedDoctorDirectoryItem[];
  specialties: Specialty[];
  connections: DoctorConnection[];
  doctorFacilityNamesByDoctorId: Record<string, string[]>;
}> {
  const client = getSupabaseClient();

  const [dirRes, specRes, connRes, docFacRes] = await Promise.all([
    client
      .from('verified_doctor_directory')
      .select('*')
      .neq('id', currentUserId)
      .order('is_available_for_consult', { ascending: false })
      .order('full_name', { ascending: true }),
    client
      .from('specialties')
      .select('*')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    client
      .from('doctor_connections')
      .select('*')
      .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`)
      .order('updated_at', { ascending: false }),
    client
      .from('doctor_facilities')
      .select('doctor_id, facility:facilities(name, city)'),
  ]);

  if (dirRes.error) throw dirRes.error;
  if (specRes.error) throw specRes.error;
  if (connRes.error) throw connRes.error;
  if (docFacRes.error) throw docFacRes.error;

  const facMap: Record<string, string[]> = {};
  for (const row of docFacRes.data ?? []) {
    const fac = row.facility as unknown as { name?: string; city?: string } | null;
    if (fac?.name) {
      const list = facMap[row.doctor_id] ?? [];
      list.push(fac.city ? `${fac.name} (${fac.city})` : fac.name);
      facMap[row.doctor_id] = list;
    }
  }

  return {
    doctors: (dirRes.data ?? []) as VerifiedDoctorDirectoryItem[],
    specialties: (specRes.data ?? []) as Specialty[],
    connections: (connRes.data ?? []) as DoctorConnection[],
    doctorFacilityNamesByDoctorId: facMap,
  };
}

export async function sendConnectionRequest(
  requesterId: string,
  addresseeId: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('doctor_connections').insert({
    requester_id: requesterId,
    addressee_id: addresseeId,
    status: 'PENDING',
  });
  if (error) throw error;
}

export async function respondToConnectionRequest(
  connectionId: string,
  decision: 'ACCEPTED' | 'REJECTED',
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('doctor_connections')
    .update({ status: decision })
    .eq('id', connectionId);
  if (error) throw error;
}

export async function removeOrCancelConnection(connectionId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('doctor_connections')
    .delete()
    .eq('id', connectionId);
  if (error) throw error;
}

import { getSupabaseClient } from '@/lib/supabase';
import type {
  ConsultationAttachment,
  ConsultationCase,
  ConsultationEvent,
  ConsultationMessage,
  ConsultationParticipant,
  ConsultationRecommendation,
  SyntheticVitals,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export async function fetchConsultationsList(page = 0, pageSize = 20): Promise<ConsultationCase[]> {
  const client = getSupabaseClient();
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const { data, error } = await client
    .from('consultations')
    .select(
      `
      *,
      initiator:profiles!consultations_initiator_id_fkey(
        id, full_name, title_prefix, title_suffix, role, avatar_url
      ),
      participants:consultation_participants(
        *,
        doctor:profiles!consultation_participants_doctor_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      )
    `,
    )
    .order('updated_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return (data ?? []) as ConsultationCase[];
}

export async function fetchConsultationDetail(caseId: string): Promise<{
  consultation: ConsultationCase | null;
  participants: ConsultationParticipant[];
  recommendations: ConsultationRecommendation[];
  events: ConsultationEvent[];
}> {
  const client = getSupabaseClient();

  const [caseRes, partRes, recRes, evtRes] = await Promise.all([
    client
      .from('consultations')
      .select(
        `
        *,
        initiator:profiles!consultations_initiator_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      `,
      )
      .eq('id', caseId)
      .maybeSingle(),
    client
      .from('consultation_participants')
      .select(
        `
        *,
        doctor:profiles!consultation_participants_doctor_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      `,
      )
      .eq('consultation_id', caseId)
      .order('created_at', { ascending: true }),
    client
      .from('consultation_recommendations')
      .select(
        `
        *,
        author:profiles!consultation_recommendations_author_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      `,
      )
      .eq('consultation_id', caseId)
      .order('created_at', { ascending: true }),
    client
      .from('consultation_events')
      .select(
        `
        *,
        actor:profiles!consultation_events_actor_id_fkey(
          id, full_name, title_prefix, title_suffix
        )
      `,
      )
      .eq('consultation_id', caseId)
      .order('created_at', { ascending: true }),
  ]);

  if (caseRes.error) throw caseRes.error;
  if (partRes.error) throw partRes.error;
  // Note: recommendations may return empty when room is not yet active; only throw unexpected errors
  if (recRes.error) throw recRes.error;
  if (evtRes.error) throw evtRes.error;

  return {
    consultation: (caseRes.data as ConsultationCase | null) ?? null,
    participants: (partRes.data ?? []) as ConsultationParticipant[],
    recommendations: (recRes.data ?? []) as ConsultationRecommendation[],
    events: (evtRes.data ?? []) as ConsultationEvent[],
  };
}

export async function fetchVerifiedRecipientCandidates(
  currentUserId: string,
): Promise<VerifiedDoctorDirectoryItem[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('verified_doctor_directory')
    .select('*')
    .neq('id', currentUserId)
    .order('is_available_for_consult', { ascending: false })
    .order('full_name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as VerifiedDoctorDirectoryItem[];
}

export async function createConsultationCase(params: {
  title: string;
  clinicalSummary: string;
  consultationQuestion: string;
  syntheticVitals: SyntheticVitals;
  recipientIds: string[];
  submitNow: boolean;
}): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('create_consultation_case', {
    p_title: params.title,
    p_clinical_summary: params.clinicalSummary,
    p_consultation_question: params.consultationQuestion,
    p_synthetic_vitals: params.syntheticVitals,
    p_recipient_ids: params.recipientIds,
    p_submit_now: params.submitNow,
  });
  if (error) throw error;
  return String(data);
}

export async function updateAndResubmitConsultation(params: {
  consultationId: string;
  title: string;
  clinicalSummary: string;
  consultationQuestion: string;
  syntheticVitals: SyntheticVitals;
  submitNow: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('update_and_submit_consultation', {
    p_consultation_id: params.consultationId,
    p_title: params.title,
    p_clinical_summary: params.clinicalSummary,
    p_consultation_question: params.consultationQuestion,
    p_synthetic_vitals: params.syntheticVitals,
    p_submit_now: params.submitNow,
  });
  if (error) throw error;
}

export async function respondToConsultationRequest(params: {
  consultationId: string;
  decision: 'ACCEPTED' | 'REJECTED' | 'RETURNED';
  reason?: string;
}): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('respond_to_consultation_request', {
    p_consultation_id: params.consultationId,
    p_decision: params.decision,
    p_reason: params.reason?.trim() || null,
  });
  if (error) throw error;
}

export async function startConsultationDiscussion(consultationId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('start_consultation_discussion', {
    p_consultation_id: consultationId,
  });
  if (error) throw error;
}

export async function addConsultationRecommendation(params: {
  consultationId: string;
  recommendationText: string;
  supersedesId?: string | null;
  markContributionDone?: boolean;
}): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('add_consultation_recommendation', {
    p_consultation_id: params.consultationId,
    p_recommendation_text: params.recommendationText,
    p_supersedes_id: params.supersedesId ?? null,
    p_mark_contribution_done: params.markContributionDone ?? false,
  });
  if (error) throw error;
  return String(data);
}

export async function markContributionCompleted(
  consultationId: string,
  completed: boolean,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('mark_contribution_completed', {
    p_consultation_id: consultationId,
    p_completed: completed,
  });
  if (error) throw error;
}

export async function withdrawPendingParticipant(
  consultationId: string,
  doctorId: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('withdraw_pending_participant', {
    p_consultation_id: consultationId,
    p_doctor_id: doctorId,
  });
  if (error) throw error;
}

export async function completeConsultationCase(consultationId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('complete_consultation_case', {
    p_consultation_id: consultationId,
  });
  if (error) throw error;
}

export async function cancelConsultationCase(
  consultationId: string,
  reason?: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('cancel_consultation_case', {
    p_consultation_id: consultationId,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
}

export async function inviteConsultationSpecialist(
  consultationId: string,
  doctorId: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('invite_consultation_specialist', {
    p_consultation_id: consultationId,
    p_doctor_id: doctorId,
  });
  if (error) throw error;
}

export async function fetchConsultationMessages(
  consultationId: string,
): Promise<ConsultationMessage[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('consultation_messages')
    .select(
      `
      *,
      sender:profiles!consultation_messages_sender_id_fkey(
        id, full_name, title_prefix, title_suffix, role, avatar_url
      )
    `,
    )
    .eq('consultation_id', consultationId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as ConsultationMessage[];
}

export async function sendConsultationMessage(
  consultationId: string,
  content: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('send_consultation_message', {
    p_consultation_id: consultationId,
    p_content: content,
  });
  if (error) throw error;
}

export async function fetchConsultationAttachments(
  consultationId: string,
): Promise<ConsultationAttachment[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('consultation_attachments')
    .select(
      `
      *,
      uploader:profiles!consultation_attachments_uploaded_by_fkey(
        id, full_name, title_prefix, title_suffix
      )
    `,
    )
    .eq('consultation_id', consultationId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ConsultationAttachment[];
}

export async function uploadConsultationAttachment(params: {
  consultationId: string;
  userId: string;
  file: File;
  description?: string;
}): Promise<void> {
  if (!ALLOWED_ATTACHMENT_TYPES.has(params.file.type)) {
    throw new Error('Format lampiran harus PDF, JPG, PNG, atau WebP.');
  }
  if (params.file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error('Ukuran lampiran maksimal 10 MB.');
  }

  const client = getSupabaseClient();
  const ext =
    params.file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf';
  const unique =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}`;
  const filePath = `${params.consultationId}/${params.userId}/${unique}.${ext}`;

  const { error: uploadErr } = await client.storage
    .from('case-attachments')
    .upload(filePath, params.file, { upsert: false, contentType: params.file.type });

  if (uploadErr) throw uploadErr;

  const { error: insertErr } = await client.from('consultation_attachments').insert({
    consultation_id: params.consultationId,
    uploaded_by: params.userId,
    file_name: params.file.name,
    file_path: filePath,
    mime_type: params.file.type,
    file_size: params.file.size,
    description: params.description?.trim() || null,
  });

  if (insertErr) {
    await client.storage.from('case-attachments').remove([filePath]);
    throw insertErr;
  }
}

export async function createCaseAttachmentSignedUrl(filePath: string): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from('case-attachments')
    .createSignedUrl(filePath, 120);

  if (error) throw error;
  if (!data?.signedUrl) {
    throw new Error('Gagal membuat tautan unduh aman.');
  }
  return data.signedUrl;
}

export async function deleteConsultationAttachment(
  attachmentId: string,
  filePath: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('consultation_attachments')
    .delete()
    .eq('id', attachmentId);
  if (error) throw error;
  await client.storage.from('case-attachments').remove([filePath]);
}

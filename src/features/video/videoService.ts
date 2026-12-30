import { getSupabaseClient } from '@/lib/supabase';
import type { MeetingStatus, VideoMeeting } from '@/types/database';

export async function fetchJitsiBaseUrl(): Promise<string> {
  const client = getSupabaseClient();
  const { data } = await client
    .from('platform_settings')
    .select('value')
    .eq('key', 'jitsi_base_url')
    .maybeSingle();

  const raw = typeof data?.value === 'string' ? data.value : 'https://meet.jit.si';
  return raw.replace(/\/+$/, '');
}

export async function fetchVideoMeetings(consultationId?: string): Promise<VideoMeeting[]> {
  const client = getSupabaseClient();
  let query = client
    .from('video_meetings')
    .select(
      `
      *,
      host:profiles!video_meetings_host_id_fkey(
        id, full_name, title_prefix, title_suffix, role, avatar_url
      ),
      participants:video_meeting_participants(
        doctor_id,
        doctor:profiles!video_meeting_participants_doctor_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      )
    `,
    )
    .order('scheduled_at', { ascending: true });

  if (consultationId) {
    query = query.eq('consultation_id', consultationId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as VideoMeeting[];
}

export async function scheduleVideoMeeting(params: {
  title: string;
  scheduledAtIso: string;
  durationMinutes: number;
  consultationId?: string | null;
  participantIds?: string[];
  notes?: string;
}): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('schedule_video_meeting', {
    p_title: params.title,
    p_scheduled_at: params.scheduledAtIso,
    p_duration_minutes: params.durationMinutes,
    p_consultation_id: params.consultationId ?? null,
    p_participant_ids: params.participantIds ?? [],
    p_notes: params.notes?.trim() || null,
  });

  if (error) throw error;
  return String(data);
}

export async function updateVideoMeetingStatus(
  meetingId: string,
  status: MeetingStatus,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('update_video_meeting_status', {
    p_meeting_id: meetingId,
    p_status: status,
  });
  if (error) throw error;
}

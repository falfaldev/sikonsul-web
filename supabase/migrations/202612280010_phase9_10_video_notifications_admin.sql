-- ============================================================================
-- SiKonsul Phase 9 & 10: Video Meetings, Scheduling, Platform Settings & Admin Monitoring
-- ============================================================================

-- 1. Meeting status enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'meeting_status') THEN
    CREATE TYPE public.meeting_status AS ENUM (
      'SCHEDULED',
      'ACTIVE',
      'ENDED',
      'CANCELLED'
    );
  END IF;
END
$$;

-- 2. Video meetings table (Jitsi Meet rooms; linked optionally to a consultation)
CREATE TABLE IF NOT EXISTS public.video_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid REFERENCES public.consultations(id) ON DELETE CASCADE,
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) > 0 AND char_length(title) <= 200),
  scheduled_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30 CHECK (duration_minutes >= 10 AND duration_minutes <= 240),
  room_slug text NOT NULL UNIQUE,
  provider text NOT NULL DEFAULT 'JITSI',
  status public.meeting_status NOT NULL DEFAULT 'SCHEDULED',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS video_meetings_scheduled_idx
  ON public.video_meetings (scheduled_at ASC, status);
CREATE INDEX IF NOT EXISTS video_meetings_consultation_idx
  ON public.video_meetings (consultation_id);

DROP TRIGGER IF EXISTS trg_video_meetings_updated_at ON public.video_meetings;
CREATE TRIGGER trg_video_meetings_updated_at
  BEFORE UPDATE ON public.video_meetings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.video_meeting_participants (
  meeting_id uuid NOT NULL REFERENCES public.video_meetings(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (meeting_id, doctor_id)
);

CREATE INDEX IF NOT EXISTS video_meeting_participants_doctor_idx
  ON public.video_meeting_participants (doctor_id);

-- Helper checking if current verified doctor belongs to the video meeting
CREATE OR REPLACE FUNCTION public.is_video_meeting_participant(p_meeting_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_verified_doctor() AND EXISTS (
    SELECT 1
    FROM public.video_meetings vm
    WHERE vm.id = p_meeting_id
      AND (
        EXISTS (
          SELECT 1 FROM public.video_meeting_participants vmp
          WHERE vmp.meeting_id = vm.id AND vmp.doctor_id = auth.uid()
        )
        OR (
          vm.consultation_id IS NOT NULL
          AND public.is_active_consultation_room_member(vm.consultation_id)
        )
      )
  );
$$;

-- Schedule a video meeting (standalone or tied to an active consultation)
CREATE OR REPLACE FUNCTION public.schedule_video_meeting(
  p_title text,
  p_scheduled_at timestamptz,
  p_duration_minutes integer DEFAULT 30,
  p_consultation_id uuid DEFAULT NULL,
  p_participant_ids uuid[] DEFAULT ARRAY[]::uuid[],
  p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_meeting_id uuid;
  v_room_slug text;
  v_all_participants uuid[];
  v_pid uuid;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat menjadwalkan pertemuan video';
  END IF;

  IF nullif(trim(p_title), '') IS NULL THEN
    RAISE EXCEPTION 'Judul pertemuan wajib diisi';
  END IF;

  IF p_scheduled_at IS NULL THEN
    RAISE EXCEPTION 'Waktu jadwal pertemuan wajib diisi';
  END IF;

  IF p_consultation_id IS NOT NULL THEN
    IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
      RAISE EXCEPTION 'Anda bukan partisipan aktif pada konsultasi terkait';
    END IF;

    SELECT coalesce(array_agg(DISTINCT doctor_id), ARRAY[]::uuid[])
    INTO v_all_participants
    FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id
      AND participation_status = 'ACCEPTED';
  ELSE
    SELECT coalesce(array_agg(DISTINCT pid), ARRAY[]::uuid[])
    INTO v_all_participants
    FROM unnest(coalesce(p_participant_ids, ARRAY[]::uuid[]) || ARRAY[v_uid]) AS pid
    WHERE pid IS NOT NULL;

    IF EXISTS (
      SELECT 1
      FROM unnest(v_all_participants) AS pid
      LEFT JOIN public.profiles p ON p.id = pid
      WHERE p.id IS NULL
         OR p.verification_status <> 'APPROVED'
         OR p.role NOT IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
    ) THEN
      RAISE EXCEPTION 'Seluruh peserta pertemuan harus dokter terverifikasi';
    END IF;
  END IF;

  v_room_slug := 'sikonsul-' || replace(gen_random_uuid()::text, '-', '');

  INSERT INTO public.video_meetings (
    consultation_id,
    host_id,
    title,
    scheduled_at,
    duration_minutes,
    room_slug,
    provider,
    status,
    notes
  )
  VALUES (
    p_consultation_id,
    v_uid,
    trim(p_title),
    p_scheduled_at,
    coalesce(p_duration_minutes, 30),
    v_room_slug,
    'JITSI',
    'SCHEDULED',
    nullif(trim(coalesce(p_notes, '')), '')
  )
  RETURNING id INTO v_meeting_id;

  FOREACH v_pid IN ARRAY v_all_participants LOOP
    INSERT INTO public.video_meeting_participants (meeting_id, doctor_id)
    VALUES (v_meeting_id, v_pid)
    ON CONFLICT DO NOTHING;

    IF v_pid <> v_uid THEN
      PERFORM public._notify_doctor(
        v_pid,
        'VIDEO_MEETING_SCHEDULED',
        'Jadwal Video Konferensi Baru',
        'Anda diundang ke pertemuan video: ' || trim(p_title),
        CASE WHEN p_consultation_id IS NOT NULL THEN 'consultations' ELSE 'video_meetings' END,
        coalesce(p_consultation_id, v_meeting_id)
      );
    END IF;
  END LOOP;

  IF p_consultation_id IS NOT NULL THEN
    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, note
    )
    VALUES (
      p_consultation_id,
      v_uid,
      'VIDEO_MEETING_SCHEDULED',
      'Konferensi video dijadwalkan: ' || trim(p_title)
    );
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'VIDEO_MEETING_SCHEDULED',
    'video_meetings',
    v_meeting_id,
    jsonb_build_object('consultation_id', p_consultation_id, 'participant_count', array_length(v_all_participants, 1))
  );

  RETURN v_meeting_id;
END;
$$;

-- Update meeting lifecycle status
CREATE OR REPLACE FUNCTION public.update_video_meeting_status(
  p_meeting_id uuid,
  p_status public.meeting_status
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_meeting public.video_meetings%ROWTYPE;
BEGIN
  IF NOT public.is_video_meeting_participant(p_meeting_id) THEN
    RAISE EXCEPTION 'Anda bukan peserta pertemuan ini';
  END IF;

  SELECT * INTO v_meeting FROM public.video_meetings WHERE id = p_meeting_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pertemuan tidak ditemukan';
  END IF;

  IF p_status = 'CANCELLED' AND v_meeting.host_id <> v_uid THEN
    RAISE EXCEPTION 'Hanya penyelenggara pertemuan yang dapat membatalkan jadwal';
  END IF;

  UPDATE public.video_meetings
  SET status = p_status
  WHERE id = p_meeting_id;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'VIDEO_MEETING_STATUS_CHANGED',
    'video_meetings',
    p_meeting_id,
    jsonb_build_object('from', v_meeting.status, 'to', p_status)
  );
END;
$$;

-- ============================================================================
-- 3. Phase 10: Platform Settings, Notifications Helper & Admin Metrics RPC
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('jitsi_base_url', '"https://meet.jit.si"'::jsonb, 'URL dasar server Jitsi Meet untuk ruang konferensi video'),
  ('require_str_sip_verification', 'true'::jsonb, 'Wajib verifikasi STR & SIP oleh Admin sebelum akses penuh dokter'),
  ('allow_gp_consultations', 'true'::jsonb, 'Izinkan Dokter Umum mengirim dan menerima permintaan konsultasi'),
  ('max_attachment_mb', '10'::jsonb, 'Batas ukuran maksimum lampiran kasus klinis (MB)')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.update_platform_setting(
  p_key text,
  p_value jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat mengubah pengaturan platform';
  END IF;

  UPDATE public.platform_settings
  SET value = p_value, updated_by = v_admin_id, updated_at = now()
  WHERE key = p_key;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kunci pengaturan tidak ditemukan';
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_admin_id,
    'PLATFORM_SETTING_UPDATED',
    'platform_settings',
    NULL,
    jsonb_build_object('key', p_key)
  );
END;
$$;

-- Mark all notifications read for current user
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.notifications
  SET is_read = true
  WHERE recipient_id = auth.uid() AND is_read = false;
END;
$$;

-- Aggregate non-clinical platform metrics for Admin dashboard (ZERO patient/clinical content)
CREATE OR REPLACE FUNCTION public.get_admin_platform_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat mengakses metrik monitoring platform';
  END IF;

  SELECT jsonb_build_object(
    'approved_doctors', (SELECT count(*) FROM public.profiles WHERE role IN ('GENERAL_PRACTITIONER', 'SPECIALIST') AND verification_status = 'APPROVED'),
    'approved_gp', (SELECT count(*) FROM public.profiles WHERE role = 'GENERAL_PRACTITIONER' AND verification_status = 'APPROVED'),
    'approved_specialists', (SELECT count(*) FROM public.profiles WHERE role = 'SPECIALIST' AND verification_status = 'APPROVED'),
    'pending_verifications', (SELECT count(*) FROM public.doctor_verifications WHERE status = 'PENDING'),
    'pending_credential_changes', (SELECT count(*) FROM public.credential_change_requests WHERE status = 'PENDING'),
    'active_facilities', (SELECT count(*) FROM public.facilities WHERE is_active = true),
    'active_specialties', (SELECT count(*) FROM public.specialties WHERE is_active = true),
    'total_public_posts', (SELECT count(*) FROM public.posts),
    'total_consultations', (SELECT count(*) FROM public.consultations),
    'completed_consultations', (SELECT count(*) FROM public.consultations WHERE status = 'COMPLETED'),
    'total_video_meetings', (SELECT count(*) FROM public.video_meetings)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- ============================================================================
-- 4. RLS & Grants
-- ============================================================================

ALTER TABLE public.video_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_meeting_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "video_meetings_select_participants" ON public.video_meetings;
CREATE POLICY "video_meetings_select_participants"
  ON public.video_meetings
  FOR SELECT
  TO authenticated
  USING (public.is_video_meeting_participant(id));

DROP POLICY IF EXISTS "video_meeting_participants_select" ON public.video_meeting_participants;
CREATE POLICY "video_meeting_participants_select"
  ON public.video_meeting_participants
  FOR SELECT
  TO authenticated
  USING (public.is_video_meeting_participant(meeting_id));

DROP POLICY IF EXISTS "platform_settings_select_authenticated" ON public.platform_settings;
CREATE POLICY "platform_settings_select_authenticated"
  ON public.platform_settings
  FOR SELECT
  TO authenticated
  USING (true);

REVOKE ALL ON public.video_meetings FROM anon;
GRANT SELECT ON public.video_meetings TO authenticated;

REVOKE ALL ON public.video_meeting_participants FROM anon;
GRANT SELECT ON public.video_meeting_participants TO authenticated;

REVOKE ALL ON public.platform_settings FROM anon;
GRANT SELECT ON public.platform_settings TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_video_meeting_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.schedule_video_meeting(text, timestamptz, integer, uuid, uuid[], text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_video_meeting_status(uuid, public.meeting_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_platform_setting(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_platform_metrics() TO authenticated;

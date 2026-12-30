-- ============================================================================
-- SiKonsul Phase 7 & 8: Private Case Chat, Clinical Attachments,
-- Direct Doctor Messaging & Multidisciplinary Specialist Invitations
-- ============================================================================

-- ============================================================================
-- 1. Phase 7A: Private Consultation Case Chat & Attachments
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.consultation_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  content text NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_messages_case_created_idx
  ON public.consultation_messages (consultation_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.consultation_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  file_name text NOT NULL CHECK (char_length(trim(file_name)) > 0),
  file_path text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_attachments_case_idx
  ON public.consultation_attachments (consultation_id, created_at DESC);

-- Send consultation chat message via validated RPC (auto-transitions ACCEPTED -> IN_PROGRESS)
CREATE OR REPLACE FUNCTION public.send_consultation_message(
  p_consultation_id uuid,
  p_content text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_msg_id uuid;
  v_other record;
BEGIN
  IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
    RAISE EXCEPTION 'Ruang konsultasi belum aktif atau Anda bukan partisipan yang disetujui';
  END IF;

  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF v_case.status NOT IN ('ACCEPTED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Pesan hanya dapat dikirim pada konsultasi berstatus ACCEPTED atau IN_PROGRESS';
  END IF;

  IF nullif(trim(p_content), '') IS NULL THEN
    RAISE EXCEPTION 'Isi pesan tidak boleh kosong';
  END IF;

  INSERT INTO public.consultation_messages (consultation_id, sender_id, content)
  VALUES (p_consultation_id, v_uid, trim(p_content))
  RETURNING id INTO v_msg_id;

  IF v_case.status = 'ACCEPTED' THEN
    UPDATE public.consultations
    SET status = 'IN_PROGRESS', started_at = coalesce(started_at, now())
    WHERE id = p_consultation_id;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id, v_uid, 'DISCUSSION_STARTED', 'ACCEPTED', 'IN_PROGRESS', 'Diskusi ruang kasus dimulai'
    );
  END IF;

  FOR v_other IN
    SELECT doctor_id FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id
      AND doctor_id <> v_uid
      AND participation_status = 'ACCEPTED'
  LOOP
    PERFORM public._notify_doctor(
      v_other.doctor_id,
      'CONSULTATION_MESSAGE',
      'Pesan Kasus Baru (' || v_case.case_code || ')',
      'Ada pesan diskusi baru pada kasus: ' || v_case.title,
      'consultations',
      p_consultation_id
    );
  END LOOP;

  RETURN v_msg_id;
END;
$$;

-- ============================================================================
-- 2. Phase 7B: Direct Doctor-to-Doctor Private Messaging (/messages)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.direct_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair_key text NOT NULL UNIQUE,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.direct_conversation_members (
  conversation_id uuid NOT NULL REFERENCES public.direct_conversations(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, doctor_id)
);

CREATE INDEX IF NOT EXISTS direct_conversation_members_doctor_idx
  ON public.direct_conversation_members (doctor_id);

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.direct_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  content text NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS direct_messages_conv_created_idx
  ON public.direct_messages (conversation_id, created_at ASC);

CREATE OR REPLACE FUNCTION public.is_direct_conversation_member(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_verified_doctor() AND EXISTS (
    SELECT 1
    FROM public.direct_conversation_members m
    WHERE m.conversation_id = p_conversation_id
      AND m.doctor_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(p_peer_doctor_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_pair_key text;
  v_conv_id uuid;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat menggunakan pesan privat';
  END IF;

  IF p_peer_doctor_id IS NULL OR p_peer_doctor_id = v_uid THEN
    RAISE EXCEPTION 'Dokter tujuan tidak valid';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_peer_doctor_id
      AND verification_status = 'APPROVED'
      AND role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
  ) THEN
    RAISE EXCEPTION 'Dokter tujuan belum terverifikasi';
  END IF;

  v_pair_key := least(v_uid, p_peer_doctor_id)::text || ':' || greatest(v_uid, p_peer_doctor_id)::text;

  SELECT id INTO v_conv_id
  FROM public.direct_conversations
  WHERE pair_key = v_pair_key;

  IF NOT FOUND THEN
    INSERT INTO public.direct_conversations (pair_key)
    VALUES (v_pair_key)
    ON CONFLICT (pair_key) DO UPDATE SET pair_key = EXCLUDED.pair_key
    RETURNING id INTO v_conv_id;

    INSERT INTO public.direct_conversation_members (conversation_id, doctor_id)
    VALUES (v_conv_id, v_uid), (v_conv_id, p_peer_doctor_id)
    ON CONFLICT (conversation_id, doctor_id) DO NOTHING;
  END IF;

  RETURN v_conv_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_direct_message(
  p_conversation_id uuid,
  p_content text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_msg_id uuid;
  v_peer record;
BEGIN
  IF NOT public.is_direct_conversation_member(p_conversation_id) THEN
    RAISE EXCEPTION 'Anda bukan anggota percakapan ini';
  END IF;

  IF nullif(trim(p_content), '') IS NULL THEN
    RAISE EXCEPTION 'Isi pesan tidak boleh kosong';
  END IF;

  INSERT INTO public.direct_messages (conversation_id, sender_id, content)
  VALUES (p_conversation_id, v_uid, trim(p_content))
  RETURNING id INTO v_msg_id;

  UPDATE public.direct_conversations
  SET last_message_at = now()
  WHERE id = p_conversation_id;

  UPDATE public.direct_conversation_members
  SET last_read_at = now()
  WHERE conversation_id = p_conversation_id AND doctor_id = v_uid;

  FOR v_peer IN
    SELECT doctor_id FROM public.direct_conversation_members
    WHERE conversation_id = p_conversation_id AND doctor_id <> v_uid
  LOOP
    PERFORM public._notify_doctor(
      v_peer.doctor_id,
      'DIRECT_MESSAGE',
      'Pesan Privat Baru',
      'Anda menerima pesan baru dari rekan sejawat.',
      'direct_conversations',
      p_conversation_id
    );
  END LOOP;

  RETURN v_msg_id;
END;
$$;

-- ============================================================================
-- 3. Phase 8: Multidisciplinary Consultation Invitations
-- ============================================================================

CREATE OR REPLACE FUNCTION public.invite_consultation_specialist(
  p_consultation_id uuid,
  p_doctor_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_existing public.consultation_participants%ROWTYPE;
  v_part_id uuid;
BEGIN
  IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
    RAISE EXCEPTION 'Hanya partisipan aktif konsultasi yang dapat mengundang sejawat lain';
  END IF;

  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF v_case.status NOT IN ('ACCEPTED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Sejawat hanya dapat diundang saat konsultasi berstatus ACCEPTED atau IN_PROGRESS';
  END IF;

  IF p_doctor_id IS NULL OR p_doctor_id = v_uid THEN
    RAISE EXCEPTION 'Dokter yang diundang tidak valid';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_doctor_id
      AND verification_status = 'APPROVED'
      AND role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
  ) THEN
    RAISE EXCEPTION 'Dokter yang diundang harus berstatus terverifikasi';
  END IF;

  SELECT * INTO v_existing
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id AND doctor_id = p_doctor_id;

  IF FOUND THEN
    IF v_existing.participation_status IN ('PENDING', 'ACCEPTED') THEN
      RAISE EXCEPTION 'Dokter tersebut sudah terdaftar sebagai partisipan pada kasus ini';
    END IF;

    UPDATE public.consultation_participants
    SET
      participant_role = 'INVITED_SPECIALIST',
      participation_status = 'PENDING',
      contribution_completed = false,
      invited_by = v_uid,
      response_note = NULL,
      responded_at = NULL
    WHERE id = v_existing.id
    RETURNING id INTO v_part_id;
  ELSE
    INSERT INTO public.consultation_participants (
      consultation_id,
      doctor_id,
      participant_role,
      participation_status,
      invited_by
    )
    VALUES (
      p_consultation_id,
      p_doctor_id,
      'INVITED_SPECIALIST',
      'PENDING',
      v_uid
    )
    RETURNING id INTO v_part_id;
  END IF;

  UPDATE public.consultations
  SET is_multidisciplinary = true
  WHERE id = p_consultation_id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, note
  )
  VALUES (
    p_consultation_id,
    v_uid,
    'SPECIALIST_INVITED',
    'Mengundang rekan sejawat ke diskusi multidisiplin'
  );

  PERFORM public._notify_doctor(
    p_doctor_id,
    'MULTIDISCIPLINARY_INVITE',
    'Undangan Konsultasi Multidisiplin (' || v_case.case_code || ')',
    'Anda diundang bergabung dalam diskusi multidisiplin: ' || v_case.title,
    'consultations',
    p_consultation_id
  );

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'SPECIALIST_INVITED',
    'consultations',
    p_consultation_id,
    jsonb_build_object('case_code', v_case.case_code, 'invited_doctor_id', p_doctor_id)
  );

  RETURN v_part_id;
END;
$$;

-- ============================================================================
-- 4. Strict RLS, Grants & Private Storage Bucket (case-attachments)
-- ============================================================================

ALTER TABLE public.consultation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

-- Consultation Messages: strictly active consultation room members (No Admin, No Rejected/Pending)
DROP POLICY IF EXISTS "consultation_messages_select" ON public.consultation_messages;
CREATE POLICY "consultation_messages_select"
  ON public.consultation_messages
  FOR SELECT
  TO authenticated
  USING (public.is_active_consultation_room_member(consultation_id));

-- Consultation Attachments: strictly active consultation room members
DROP POLICY IF EXISTS "consultation_attachments_select" ON public.consultation_attachments;
CREATE POLICY "consultation_attachments_select"
  ON public.consultation_attachments
  FOR SELECT
  TO authenticated
  USING (public.is_active_consultation_room_member(consultation_id));

DROP POLICY IF EXISTS "consultation_attachments_insert" ON public.consultation_attachments;
CREATE POLICY "consultation_attachments_insert"
  ON public.consultation_attachments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND public.is_active_consultation_room_member(consultation_id)
    AND (string_to_array(file_path, '/'))[1] = consultation_id::text
    AND EXISTS (
      SELECT 1 FROM public.consultations c
      WHERE c.id = consultation_id AND c.status IN ('ACCEPTED', 'IN_PROGRESS')
    )
  );

DROP POLICY IF EXISTS "consultation_attachments_delete_own" ON public.consultation_attachments;
CREATE POLICY "consultation_attachments_delete_own"
  ON public.consultation_attachments
  FOR DELETE
  TO authenticated
  USING (
    uploaded_by = auth.uid()
    AND public.is_active_consultation_room_member(consultation_id)
    AND EXISTS (
      SELECT 1 FROM public.consultations c
      WHERE c.id = consultation_id AND c.status IN ('ACCEPTED', 'IN_PROGRESS')
    )
  );

-- Direct Conversations & Messages: strictly members
DROP POLICY IF EXISTS "direct_conversations_select" ON public.direct_conversations;
CREATE POLICY "direct_conversations_select"
  ON public.direct_conversations
  FOR SELECT
  TO authenticated
  USING (public.is_direct_conversation_member(id));

DROP POLICY IF EXISTS "direct_conversation_members_select" ON public.direct_conversation_members;
CREATE POLICY "direct_conversation_members_select"
  ON public.direct_conversation_members
  FOR SELECT
  TO authenticated
  USING (public.is_direct_conversation_member(conversation_id));

DROP POLICY IF EXISTS "direct_conversation_members_update_own" ON public.direct_conversation_members;
CREATE POLICY "direct_conversation_members_update_own"
  ON public.direct_conversation_members
  FOR UPDATE
  TO authenticated
  USING (doctor_id = auth.uid() AND public.is_verified_doctor())
  WITH CHECK (doctor_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "direct_messages_select" ON public.direct_messages;
CREATE POLICY "direct_messages_select"
  ON public.direct_messages
  FOR SELECT
  TO authenticated
  USING (public.is_direct_conversation_member(conversation_id));

-- Grants
REVOKE ALL ON public.consultation_messages FROM anon;
GRANT SELECT ON public.consultation_messages TO authenticated;

REVOKE ALL ON public.consultation_attachments FROM anon;
GRANT SELECT, INSERT, DELETE ON public.consultation_attachments TO authenticated;

REVOKE ALL ON public.direct_conversations FROM anon;
GRANT SELECT ON public.direct_conversations TO authenticated;

REVOKE ALL ON public.direct_conversation_members FROM anon;
GRANT SELECT, UPDATE ON public.direct_conversation_members TO authenticated;

REVOKE ALL ON public.direct_messages FROM anon;
GRANT SELECT ON public.direct_messages TO authenticated;

GRANT EXECUTE ON FUNCTION public.send_consultation_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_direct_conversation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_direct_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_consultation_specialist(uuid, uuid) TO authenticated;

-- Private Storage Bucket: case-attachments (10 MB, PDF/JPG/PNG/WebP)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'case-attachments',
  'case-attachments',
  false,
  10485760, -- 10 MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "case_attachments_select_room" ON storage.objects;
CREATE POLICY "case_attachments_select_room"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'case-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND public.is_active_consultation_room_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "case_attachments_insert_room" ON storage.objects;
CREATE POLICY "case_attachments_insert_room"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'case-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.is_active_consultation_room_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS "case_attachments_delete_own_room" ON storage.objects;
CREATE POLICY "case_attachments_delete_own_room"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'case-attachments'
    AND (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.is_active_consultation_room_member(((storage.foldername(name))[1])::uuid)
  );

-- Enable Supabase Realtime for live chats, consultations, and notifications
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.consultation_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

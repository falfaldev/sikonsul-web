-- ============================================================================
-- SiKonsul Phase 6: Private Clinical Consultations, Case Workflow & Notifications
-- Strictly isolated from public social spaces.
-- Admin has ZERO access to clinical case contents, messages, or recommendations.
-- ============================================================================

-- 1. Enums
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'consultation_status') THEN
    CREATE TYPE public.consultation_status AS ENUM (
      'DRAFT',
      'SUBMITTED',
      'ACCEPTED',
      'IN_PROGRESS',
      'COMPLETED',
      'REJECTED',
      'CANCELLED',
      'RETURNED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'participant_role') THEN
    CREATE TYPE public.participant_role AS ENUM (
      'INITIATOR',
      'PRIMARY_RECIPIENT',
      'INVITED_SPECIALIST'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'participant_status') THEN
    CREATE TYPE public.participant_status AS ENUM (
      'PENDING',
      'ACCEPTED',
      'REJECTED',
      'WITHDRAWN'
    );
  END IF;
END
$$;

-- Sequence for human-readable case codes (SK-YYYY-NNNN)
CREATE SEQUENCE IF NOT EXISTS public.consultation_case_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_case_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_seq bigint;
BEGIN
  v_seq := nextval('public.consultation_case_seq');
  RETURN 'SK-' || to_char(now(), 'YYYY') || '-' || lpad(v_seq::text, 4, '0');
END;
$$;

-- 2. Consultations table
CREATE TABLE IF NOT EXISTS public.consultations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_code text NOT NULL UNIQUE DEFAULT public.generate_case_code(),
  initiator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (char_length(trim(title)) > 0 AND char_length(title) <= 240),
  clinical_summary text NOT NULL CHECK (char_length(trim(clinical_summary)) > 0),
  consultation_question text NOT NULL CHECK (char_length(trim(consultation_question)) > 0),
  synthetic_vitals jsonb NOT NULL DEFAULT '{}'::jsonb,
  status public.consultation_status NOT NULL DEFAULT 'DRAFT',
  return_reason text,
  cancel_reason text,
  is_multidisciplinary boolean NOT NULL DEFAULT false,
  submitted_at timestamptz,
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultations_initiator_status_idx
  ON public.consultations (initiator_id, status, updated_at DESC);

DROP TRIGGER IF EXISTS trg_consultations_updated_at ON public.consultations;
CREATE TRIGGER trg_consultations_updated_at
  BEFORE UPDATE ON public.consultations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Consultation participants
CREATE TABLE IF NOT EXISTS public.consultation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  participant_role public.participant_role NOT NULL,
  participation_status public.participant_status NOT NULL DEFAULT 'PENDING',
  contribution_completed boolean NOT NULL DEFAULT false,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  response_note text,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (consultation_id, doctor_id)
);

CREATE INDEX IF NOT EXISTS consultation_participants_doctor_idx
  ON public.consultation_participants (doctor_id, participation_status);
CREATE INDEX IF NOT EXISTS consultation_participants_case_idx
  ON public.consultation_participants (consultation_id, participation_status);

DROP TRIGGER IF EXISTS trg_consultation_participants_updated_at ON public.consultation_participants;
CREATE TRIGGER trg_consultation_participants_updated_at
  BEFORE UPDATE ON public.consultation_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Consultation recommendations (STRICTLY APPEND-ONLY; previous opinions cannot be overwritten)
CREATE TABLE IF NOT EXISTS public.consultation_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  specialty_label text NOT NULL,
  recommendation_text text NOT NULL CHECK (char_length(trim(recommendation_text)) > 0),
  supersedes_id uuid REFERENCES public.consultation_recommendations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_recommendations_case_idx
  ON public.consultation_recommendations (consultation_id, created_at ASC);

-- 5. Consultation events timeline (APPEND-ONLY)
CREATE TABLE IF NOT EXISTS public.consultation_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id uuid NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  from_status public.consultation_status,
  to_status public.consultation_status,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_events_case_idx
  ON public.consultation_events (consultation_id, created_at ASC);

-- 6. Notifications table (supports consultation alerts & Phase 10 notification center)
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  entity_type text,
  entity_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_recipient_idx
  ON public.notifications (recipient_id, is_read, created_at DESC);

-- ============================================================================
-- 7. Security-Definer Access Helpers (Avoid RLS Recursion; Block Admin & Rejected)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.can_view_consultation(p_consultation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_verified_doctor() AND EXISTS (
    SELECT 1
    FROM public.consultation_participants cp
    WHERE cp.consultation_id = p_consultation_id
      AND cp.doctor_id = auth.uid()
      AND cp.participation_status IN ('PENDING', 'ACCEPTED')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_consultation_room_member(p_consultation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_verified_doctor()
    AND EXISTS (
      SELECT 1
      FROM public.consultations c
      JOIN public.consultation_participants cp ON cp.consultation_id = c.id
      WHERE c.id = p_consultation_id
        AND c.status IN ('ACCEPTED', 'IN_PROGRESS', 'COMPLETED')
        AND cp.doctor_id = auth.uid()
        AND cp.participation_status = 'ACCEPTED'
    );
$$;

-- Helper for inserting notifications safely inside RPCs
CREATE OR REPLACE FUNCTION public._notify_doctor(
  p_recipient_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_entity_type text,
  p_entity_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_recipient_id IS NOT NULL THEN
    INSERT INTO public.notifications (recipient_id, type, title, body, entity_type, entity_id)
    VALUES (p_recipient_id, p_type, p_title, p_body, p_entity_type, p_entity_id);
  END IF;
END;
$$;

-- ============================================================================
-- 8. Validated Consultation State Machine RPCs
-- ============================================================================

-- 8a. Create consultation (DRAFT or SUBMITTED) with 1 or more verified doctors (GP or Specialist)
CREATE OR REPLACE FUNCTION public.create_consultation_case(
  p_title text,
  p_clinical_summary text,
  p_consultation_question text,
  p_synthetic_vitals jsonb DEFAULT '{}'::jsonb,
  p_recipient_ids uuid[] DEFAULT ARRAY[]::uuid[],
  p_submit_now boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case_id uuid;
  v_case_code text;
  v_status public.consultation_status;
  v_unique_recipients uuid[];
  v_rec_id uuid;
  v_idx integer := 0;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat membuat konsultasi klinis';
  END IF;

  IF nullif(trim(p_title), '') IS NULL
     OR nullif(trim(p_clinical_summary), '') IS NULL
     OR nullif(trim(p_consultation_question), '') IS NULL THEN
    RAISE EXCEPTION 'Judul kasus, ringkasan klinis, dan pertanyaan konsultasi wajib diisi';
  END IF;

  SELECT coalesce(array_agg(DISTINCT r), ARRAY[]::uuid[])
  INTO v_unique_recipients
  FROM unnest(coalesce(p_recipient_ids, ARRAY[]::uuid[])) AS r
  WHERE r IS NOT NULL AND r <> v_uid;

  IF coalesce(array_length(v_unique_recipients, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Pilih minimal satu dokter penerima yang terverifikasi';
  END IF;

  -- Verify every selected recipient is an APPROVED doctor (GP or Specialist)
  IF EXISTS (
    SELECT 1
    FROM unnest(v_unique_recipients) AS rid
    LEFT JOIN public.profiles p ON p.id = rid
    WHERE p.id IS NULL
       OR p.verification_status <> 'APPROVED'
       OR p.role NOT IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
  ) THEN
    RAISE EXCEPTION 'Semua dokter penerima harus berstatus terverifikasi (Dokter Umum atau Spesialis)';
  END IF;

  v_status := CASE WHEN p_submit_now THEN 'SUBMITTED'::public.consultation_status ELSE 'DRAFT'::public.consultation_status END;

  INSERT INTO public.consultations (
    initiator_id,
    title,
    clinical_summary,
    consultation_question,
    synthetic_vitals,
    status,
    is_multidisciplinary,
    submitted_at
  )
  VALUES (
    v_uid,
    trim(p_title),
    trim(p_clinical_summary),
    trim(p_consultation_question),
    coalesce(p_synthetic_vitals, '{}'::jsonb),
    v_status,
    array_length(v_unique_recipients, 1) > 1,
    CASE WHEN p_submit_now THEN now() ELSE NULL END
  )
  RETURNING id, case_code INTO v_case_id, v_case_code;

  -- Add initiator as ACCEPTED participant
  INSERT INTO public.consultation_participants (
    consultation_id, doctor_id, participant_role, participation_status, invited_by, responded_at
  )
  VALUES (
    v_case_id, v_uid, 'INITIATOR', 'ACCEPTED', v_uid, now()
  );

  -- Add recipients as PENDING
  FOREACH v_rec_id IN ARRAY v_unique_recipients LOOP
    v_idx := v_idx + 1;
    INSERT INTO public.consultation_participants (
      consultation_id, doctor_id, participant_role, participation_status, invited_by
    )
    VALUES (
      v_case_id,
      v_rec_id,
      CASE WHEN v_idx = 1 THEN 'PRIMARY_RECIPIENT'::public.participant_role ELSE 'INVITED_SPECIALIST'::public.participant_role END,
      'PENDING',
      v_uid
    );

    IF p_submit_now THEN
      PERFORM public._notify_doctor(
        v_rec_id,
        'CONSULTATION_SUBMITTED',
        'Permintaan Konsultasi Baru (' || v_case_code || ')',
        'Anda menerima permintaan konsultasi: ' || trim(p_title),
        'consultations',
        v_case_id
      );
    END IF;
  END LOOP;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, from_status, to_status, note
  )
  VALUES (
    v_case_id,
    v_uid,
    CASE WHEN p_submit_now THEN 'CONSULTATION_SUBMITTED' ELSE 'CONSULTATION_DRAFT_CREATED' END,
    NULL,
    v_status,
    CASE WHEN p_submit_now THEN 'Pengajuan konsultasi dikirim ke sejawat' ELSE 'Draft konsultasi dibuat' END
  );

  -- Non-clinical metadata audit log
  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    CASE WHEN p_submit_now THEN 'CONSULTATION_SUBMITTED' ELSE 'CONSULTATION_CREATED' END,
    'consultations',
    v_case_id,
    jsonb_build_object('case_code', v_case_code, 'recipient_count', array_length(v_unique_recipients, 1))
  );

  RETURN v_case_id;
END;
$$;

-- 8b. Update DRAFT or RETURNED consultation and optionally (re)submit
CREATE OR REPLACE FUNCTION public.update_and_submit_consultation(
  p_consultation_id uuid,
  p_title text,
  p_clinical_summary text,
  p_consultation_question text,
  p_synthetic_vitals jsonb DEFAULT '{}'::jsonb,
  p_submit_now boolean DEFAULT true
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_next_status public.consultation_status;
  v_rec record;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Akses ditolak';
  END IF;

  SELECT * INTO v_case
  FROM public.consultations
  WHERE id = p_consultation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kasus konsultasi tidak ditemukan';
  END IF;

  IF v_case.initiator_id <> v_uid THEN
    RAISE EXCEPTION 'Hanya dokter pengirim yang dapat memperbarui pengajuan ini';
  END IF;

  IF v_case.status NOT IN ('DRAFT', 'RETURNED') THEN
    RAISE EXCEPTION 'Hanya kasus berstatus DRAFT atau RETURNED yang dapat diedit dan dikirim ulang';
  END IF;

  IF nullif(trim(p_title), '') IS NULL
     OR nullif(trim(p_clinical_summary), '') IS NULL
     OR nullif(trim(p_consultation_question), '') IS NULL THEN
    RAISE EXCEPTION 'Judul, ringkasan klinis, dan pertanyaan wajib diisi';
  END IF;

  v_next_status := CASE WHEN p_submit_now THEN 'SUBMITTED'::public.consultation_status ELSE v_case.status END;

  UPDATE public.consultations
  SET
    title = trim(p_title),
    clinical_summary = trim(p_clinical_summary),
    consultation_question = trim(p_consultation_question),
    synthetic_vitals = coalesce(p_synthetic_vitals, '{}'::jsonb),
    status = v_next_status,
    return_reason = CASE WHEN p_submit_now THEN NULL ELSE return_reason END,
    submitted_at = CASE WHEN p_submit_now THEN now() ELSE submitted_at END
  WHERE id = p_consultation_id;

  IF p_submit_now THEN
    FOR v_rec IN
      SELECT doctor_id FROM public.consultation_participants
      WHERE consultation_id = p_consultation_id
        AND doctor_id <> v_uid
        AND participation_status IN ('PENDING', 'ACCEPTED')
    LOOP
      PERFORM public._notify_doctor(
        v_rec.doctor_id,
        'CONSULTATION_RESUBMITTED',
        CASE WHEN v_case.status = 'RETURNED' THEN 'Konsultasi Dikirim Ulang (' || v_case.case_code || ')' ELSE 'Permintaan Konsultasi (' || v_case.case_code || ')' END,
        'Pengirim telah memperbarui dan mengirim pengajuan: ' || trim(p_title),
        'consultations',
        p_consultation_id
      );
    END LOOP;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id,
      v_uid,
      CASE WHEN v_case.status = 'RETURNED' THEN 'CONSULTATION_RESUBMITTED' ELSE 'CONSULTATION_SUBMITTED' END,
      v_case.status,
      'SUBMITTED',
      CASE WHEN v_case.status = 'RETURNED' THEN 'Pengirim melengkapi informasi kasus dan mengirim ulang' ELSE 'Pengajuan konsultasi dikirim' END
    );

    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (
      v_uid,
      'CONSULTATION_SUBMITTED',
      'consultations',
      p_consultation_id,
      jsonb_build_object('case_code', v_case.case_code, 'from_status', v_case.status)
    );
  END IF;
END;
$$;

-- 8c. Recipient responds: ACCEPTED, REJECTED, or RETURNED
CREATE OR REPLACE FUNCTION public.respond_to_consultation_request(
  p_consultation_id uuid,
  p_decision text,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_part public.consultation_participants%ROWTYPE;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_decision text := upper(trim(coalesce(p_decision, '')));
  v_remaining_open integer;
  v_accepted_count integer;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat merespons permintaan konsultasi';
  END IF;

  IF v_decision NOT IN ('ACCEPTED', 'REJECTED', 'RETURNED') THEN
    RAISE EXCEPTION 'Keputusan harus ACCEPTED, REJECTED, atau RETURNED';
  END IF;

  SELECT * INTO v_case
  FROM public.consultations
  WHERE id = p_consultation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kasus konsultasi tidak ditemukan';
  END IF;

  IF v_case.status IN ('COMPLETED', 'CANCELLED', 'REJECTED', 'DRAFT') THEN
    RAISE EXCEPTION 'Permintaan konsultasi tidak dapat direspons pada status saat ini (%)', v_case.status;
  END IF;

  SELECT * INTO v_part
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id
    AND doctor_id = v_uid
  FOR UPDATE;

  IF NOT FOUND OR v_part.participant_role = 'INITIATOR' THEN
    RAISE EXCEPTION 'Anda bukan dokter penerima pada konsultasi ini';
  END IF;

  IF v_part.participation_status <> 'PENDING' THEN
    RAISE EXCEPTION 'Anda sudah memberikan respons sebelumnya (%)', v_part.participation_status;
  END IF;

  IF v_decision = 'ACCEPTED' THEN
    UPDATE public.consultation_participants
    SET
      participation_status = 'ACCEPTED',
      responded_at = now(),
      response_note = v_reason
    WHERE id = v_part.id;

    IF v_case.status = 'SUBMITTED' OR v_case.status = 'RETURNED' THEN
      UPDATE public.consultations
      SET status = 'ACCEPTED', accepted_at = coalesce(accepted_at, now())
      WHERE id = p_consultation_id;
    END IF;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id,
      v_uid,
      'PARTICIPANT_ACCEPTED',
      v_case.status,
      CASE WHEN v_case.status IN ('SUBMITTED', 'RETURNED') THEN 'ACCEPTED'::public.consultation_status ELSE v_case.status END,
      coalesce(v_reason, 'Dokter penerima menyetujui permintaan konsultasi')
    );

    PERFORM public._notify_doctor(
      v_case.initiator_id,
      'CONSULTATION_ACCEPTED',
      'Konsultasi Diterima (' || v_case.case_code || ')',
      'Rekan sejawat telah menerima permintaan konsultasi: ' || v_case.title,
      'consultations',
      p_consultation_id
    );

    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (v_uid, 'CONSULTATION_ACCEPTED', 'consultations', p_consultation_id, jsonb_build_object('case_code', v_case.case_code));

  ELSIF v_decision = 'REJECTED' THEN
    UPDATE public.consultation_participants
    SET
      participation_status = 'REJECTED',
      responded_at = now(),
      response_note = v_reason
    WHERE id = v_part.id;

    SELECT
      count(*) FILTER (WHERE participant_role <> 'INITIATOR' AND participation_status = 'PENDING'),
      count(*) FILTER (WHERE participant_role <> 'INITIATOR' AND participation_status = 'ACCEPTED')
    INTO v_remaining_open, v_accepted_count
    FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id;

    IF v_remaining_open = 0 AND v_accepted_count = 0 THEN
      UPDATE public.consultations
      SET status = 'REJECTED'
      WHERE id = p_consultation_id;
    END IF;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id,
      v_uid,
      'PARTICIPANT_REJECTED',
      v_case.status,
      CASE WHEN v_remaining_open = 0 AND v_accepted_count = 0 THEN 'REJECTED'::public.consultation_status ELSE v_case.status END,
      coalesce(v_reason, 'Dokter penerima menolak permintaan konsultasi')
    );

    PERFORM public._notify_doctor(
      v_case.initiator_id,
      'CONSULTATION_REJECTED',
      'Konsultasi Ditolak (' || v_case.case_code || ')',
      'Salah satu dokter penerima menolak permintaan konsultasi: ' || v_case.title,
      'consultations',
      p_consultation_id
    );

    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (v_uid, 'CONSULTATION_REJECTED', 'consultations', p_consultation_id, jsonb_build_object('case_code', v_case.case_code));

  ELSIF v_decision = 'RETURNED' THEN
    IF v_reason IS NULL THEN
      RAISE EXCEPTION 'Alasan pengembalian wajib diisi saat mengembalikan pengajuan konsultasi';
    END IF;

    IF v_case.status <> 'SUBMITTED' THEN
      RAISE EXCEPTION 'Pengajuan hanya dapat dikembalikan (RETURNED) saat berstatus SUBMITTED';
    END IF;

    UPDATE public.consultations
    SET status = 'RETURNED', return_reason = v_reason
    WHERE id = p_consultation_id;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id,
      v_uid,
      'CONSULTATION_RETURNED',
      v_case.status,
      'RETURNED',
      v_reason
    );

    PERFORM public._notify_doctor(
      v_case.initiator_id,
      'CONSULTATION_RETURNED',
      'Konsultasi Perlu Dilengkapi (' || v_case.case_code || ')',
      'Dokter penerima meminta kelengkapan data kasus: ' || v_reason,
      'consultations',
      p_consultation_id
    );

    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (v_uid, 'CONSULTATION_RETURNED', 'consultations', p_consultation_id, jsonb_build_object('case_code', v_case.case_code));
  END IF;
END;
$$;

-- 8d. Transition ACCEPTED -> IN_PROGRESS
CREATE OR REPLACE FUNCTION public.start_consultation_discussion(p_consultation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
BEGIN
  IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
    RAISE EXCEPTION 'Ruang konsultasi belum aktif atau Anda bukan partisipan yang disetujui';
  END IF;

  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF v_case.status <> 'ACCEPTED' THEN
    RAISE EXCEPTION 'Diskusi hanya dapat dimulai dari status ACCEPTED';
  END IF;

  UPDATE public.consultations
  SET status = 'IN_PROGRESS', started_at = coalesce(started_at, now())
  WHERE id = p_consultation_id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, from_status, to_status, note
  )
  VALUES (
    p_consultation_id, v_uid, 'DISCUSSION_STARTED', 'ACCEPTED', 'IN_PROGRESS', 'Diskusi klinis dimulai'
  );
END;
$$;

-- 8e. Add immutable clinical recommendation (auto-transitions ACCEPTED -> IN_PROGRESS)
CREATE OR REPLACE FUNCTION public.add_consultation_recommendation(
  p_consultation_id uuid,
  p_recommendation_text text,
  p_supersedes_id uuid DEFAULT NULL,
  p_mark_contribution_done boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_part public.consultation_participants%ROWTYPE;
  v_specialty_label text;
  v_rec_id uuid;
  v_other record;
BEGIN
  IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses menulis rekomendasi pada konsultasi ini';
  END IF;

  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF v_case.status NOT IN ('ACCEPTED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Rekomendasi hanya dapat ditambahkan saat konsultasi aktif (ACCEPTED atau IN_PROGRESS)';
  END IF;

  IF nullif(trim(p_recommendation_text), '') IS NULL THEN
    RAISE EXCEPTION 'Isi rekomendasi klinis tidak boleh kosong';
  END IF;

  IF p_supersedes_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.consultation_recommendations
    WHERE id = p_supersedes_id AND consultation_id = p_consultation_id
  ) THEN
    RAISE EXCEPTION 'Rekomendasi rujukan tidak ditemukan pada kasus ini';
  END IF;

  SELECT coalesce(s.name, CASE WHEN p.role = 'GENERAL_PRACTITIONER' THEN 'Dokter Umum' ELSE 'Spesialis' END)
  INTO v_specialty_label
  FROM public.profiles p
  LEFT JOIN public.specialties s ON s.id = p.specialty_id
  WHERE p.id = v_uid;

  INSERT INTO public.consultation_recommendations (
    consultation_id, author_id, specialty_label, recommendation_text, supersedes_id
  )
  VALUES (
    p_consultation_id, v_uid, v_specialty_label, trim(p_recommendation_text), p_supersedes_id
  )
  RETURNING id INTO v_rec_id;

  IF v_case.status = 'ACCEPTED' THEN
    UPDATE public.consultations
    SET status = 'IN_PROGRESS', started_at = coalesce(started_at, now())
    WHERE id = p_consultation_id;

    INSERT INTO public.consultation_events (
      consultation_id, actor_id, event_type, from_status, to_status, note
    )
    VALUES (
      p_consultation_id, v_uid, 'DISCUSSION_STARTED', 'ACCEPTED', 'IN_PROGRESS', 'Sesi konsultasi masuk tahap IN_PROGRESS'
    );
  END IF;

  SELECT * INTO v_part
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id AND doctor_id = v_uid;

  IF p_mark_contribution_done AND v_part.participant_role <> 'INITIATOR' THEN
    UPDATE public.consultation_participants
    SET contribution_completed = true
    WHERE id = v_part.id;
  END IF;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, from_status, to_status, note
  )
  VALUES (
    p_consultation_id,
    v_uid,
    'RECOMMENDATION_ADDED',
    v_case.status,
    'IN_PROGRESS',
    'Rekomendasi klinis didokumentasikan (' || v_specialty_label || ')'
  );

  FOR v_other IN
    SELECT doctor_id FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id
      AND doctor_id <> v_uid
      AND participation_status = 'ACCEPTED'
  LOOP
    PERFORM public._notify_doctor(
      v_other.doctor_id,
      'RECOMMENDATION_ADDED',
      'Rekomendasi Baru (' || v_case.case_code || ')',
      'Rekomendasi klinis baru ditambahkan pada kasus: ' || v_case.title,
      'consultations',
      p_consultation_id
    );
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'RECOMMENDATION_DOCUMENTED',
    'consultation_recommendations',
    v_rec_id,
    jsonb_build_object('consultation_id', p_consultation_id, 'case_code', v_case.case_code)
  );

  RETURN v_rec_id;
END;
$$;

-- 8f. Recipient marks their contribution as completed (for multidisciplinary closing readiness)
CREATE OR REPLACE FUNCTION public.mark_contribution_completed(
  p_consultation_id uuid,
  p_completed boolean DEFAULT true
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_part public.consultation_participants%ROWTYPE;
BEGIN
  IF NOT public.is_active_consultation_room_member(p_consultation_id) THEN
    RAISE EXCEPTION 'Akses ditolak';
  END IF;

  SELECT * INTO v_part
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id AND doctor_id = v_uid
  FOR UPDATE;

  IF NOT FOUND OR v_part.participant_role = 'INITIATOR' THEN
    RAISE EXCEPTION 'Hanya dokter penerima yang dapat menandai penyelesaian kontribusinya';
  END IF;

  UPDATE public.consultation_participants
  SET contribution_completed = coalesce(p_completed, true)
  WHERE id = v_part.id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, note
  )
  VALUES (
    p_consultation_id,
    v_uid,
    CASE WHEN p_completed THEN 'CONTRIBUTION_COMPLETED' ELSE 'CONTRIBUTION_REOPENED' END,
    CASE WHEN p_completed THEN 'Dokter penerima menandai kontribusinya selesai' ELSE 'Dokter penerima membuka kembali kontribusinya' END
  );
END;
$$;

-- 8g. Initiator withdraws an unresponsive PENDING recipient
CREATE OR REPLACE FUNCTION public.withdraw_pending_participant(
  p_consultation_id uuid,
  p_doctor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_part public.consultation_participants%ROWTYPE;
BEGIN
  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF NOT FOUND OR v_case.initiator_id <> v_uid THEN
    RAISE EXCEPTION 'Hanya dokter pengirim yang dapat menarik undangan partisipan';
  END IF;

  SELECT * INTO v_part
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id AND doctor_id = p_doctor_id
  FOR UPDATE;

  IF NOT FOUND OR v_part.participation_status <> 'PENDING' THEN
    RAISE EXCEPTION 'Hanya partisipan berstatus PENDING yang dapat ditarik (WITHDRAWN)';
  END IF;

  UPDATE public.consultation_participants
  SET participation_status = 'WITHDRAWN', responded_at = now()
  WHERE id = v_part.id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, note
  )
  VALUES (
    p_consultation_id, v_uid, 'PARTICIPANT_WITHDRAWN', 'Undangan partisipan ditarik (WITHDRAWN) oleh pengirim'
  );
END;
$$;

-- 8h. Initiator completes the consultation after requirements are met
CREATE OR REPLACE FUNCTION public.complete_consultation_case(p_consultation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_rec_count integer;
  v_pending_count integer;
  v_incomplete_accepted integer;
  v_part record;
BEGIN
  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kasus konsultasi tidak ditemukan';
  END IF;

  IF v_case.initiator_id <> v_uid THEN
    RAISE EXCEPTION 'Hanya dokter pengirim (penanggung jawab kasus) yang dapat menyelesaikan konsultasi';
  END IF;

  IF v_case.status NOT IN ('ACCEPTED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Konsultasi hanya dapat diselesaikan dari status ACCEPTED atau IN_PROGRESS';
  END IF;

  SELECT count(*) INTO v_rec_count
  FROM public.consultation_recommendations
  WHERE consultation_id = p_consultation_id;

  IF v_rec_count = 0 THEN
    RAISE EXCEPTION 'Konsultasi wajib memiliki minimal satu rekomendasi klinis terdokumentasi sebelum diselesaikan';
  END IF;

  SELECT count(*) INTO v_pending_count
  FROM public.consultation_participants
  WHERE consultation_id = p_consultation_id
    AND participant_role <> 'INITIATOR'
    AND participation_status = 'PENDING';

  IF v_pending_count > 0 THEN
    RAISE EXCEPTION 'Masih ada dokter penerima berstatus PENDING. Tetapkan statusnya (atau tarik undangan) sebelum menutup kasus.';
  END IF;

  -- Every active ACCEPTED recipient must either mark contribution_completed OR have documented a recommendation
  SELECT count(*) INTO v_incomplete_accepted
  FROM public.consultation_participants cp
  WHERE cp.consultation_id = p_consultation_id
    AND cp.participant_role <> 'INITIATOR'
    AND cp.participation_status = 'ACCEPTED'
    AND cp.contribution_completed = false
    AND NOT EXISTS (
      SELECT 1 FROM public.consultation_recommendations cr
      WHERE cr.consultation_id = p_consultation_id AND cr.author_id = cp.doctor_id
    );

  IF v_incomplete_accepted > 0 THEN
    RAISE EXCEPTION 'Semua dokter penerima yang aktif (ACCEPTED) harus mendokumentasikan rekomendasi atau menandai kontribusi selesai terlebih dahulu';
  END IF;

  UPDATE public.consultations
  SET
    status = 'COMPLETED',
    completed_at = now()
  WHERE id = p_consultation_id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, from_status, to_status, note
  )
  VALUES (
    p_consultation_id, v_uid, 'CONSULTATION_COMPLETED', v_case.status, 'COMPLETED', 'Kasus konsultasi diselesaikan oleh pengirim'
  );

  FOR v_part IN
    SELECT doctor_id FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id
      AND doctor_id <> v_uid
      AND participation_status = 'ACCEPTED'
  LOOP
    PERFORM public._notify_doctor(
      v_part.doctor_id,
      'CONSULTATION_COMPLETED',
      'Konsultasi Selesai (' || v_case.case_code || ')',
      'Kasus telah ditutup oleh dokter pengirim: ' || v_case.title,
      'consultations',
      p_consultation_id
    );
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid, 'CONSULTATION_COMPLETED', 'consultations', p_consultation_id, jsonb_build_object('case_code', v_case.case_code)
  );
END;
$$;

-- 8i. Initiator cancels consultation
CREATE OR REPLACE FUNCTION public.cancel_consultation_case(
  p_consultation_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_case public.consultations%ROWTYPE;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_part record;
BEGIN
  SELECT * INTO v_case FROM public.consultations WHERE id = p_consultation_id FOR UPDATE;
  IF NOT FOUND OR v_case.initiator_id <> v_uid THEN
    RAISE EXCEPTION 'Hanya dokter pengirim yang dapat membatalkan konsultasi ini';
  END IF;

  IF v_case.status NOT IN ('DRAFT', 'SUBMITTED', 'RETURNED', 'ACCEPTED') THEN
    RAISE EXCEPTION 'Konsultasi pada status % tidak dapat dibatalkan', v_case.status;
  END IF;

  UPDATE public.consultations
  SET status = 'CANCELLED', cancel_reason = v_reason
  WHERE id = p_consultation_id;

  INSERT INTO public.consultation_events (
    consultation_id, actor_id, event_type, from_status, to_status, note
  )
  VALUES (
    p_consultation_id,
    v_uid,
    'CONSULTATION_CANCELLED',
    v_case.status,
    'CANCELLED',
    coalesce(v_reason, 'Konsultasi dibatalkan oleh pengirim')
  );

  FOR v_part IN
    SELECT doctor_id FROM public.consultation_participants
    WHERE consultation_id = p_consultation_id
      AND doctor_id <> v_uid
      AND participation_status IN ('PENDING', 'ACCEPTED')
  LOOP
    PERFORM public._notify_doctor(
      v_part.doctor_id,
      'CONSULTATION_CANCELLED',
      'Konsultasi Dibatalkan (' || v_case.case_code || ')',
      'Dokter pengirim membatalkan pengajuan konsultasi: ' || v_case.title,
      'consultations',
      p_consultation_id
    );
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid, 'CONSULTATION_CANCELLED', 'consultations', p_consultation_id, jsonb_build_object('case_code', v_case.case_code)
  );
END;
$$;

-- ============================================================================
-- 9. Strict Clinical RLS Policies & Grants (Admin Explicitly Excluded)
-- ============================================================================

ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Consultations: only active/pending participants (NOT Admin, NOT rejected/withdrawn)
DROP POLICY IF EXISTS "consultations_select_participants" ON public.consultations;
CREATE POLICY "consultations_select_participants"
  ON public.consultations
  FOR SELECT
  TO authenticated
  USING (public.can_view_consultation(id));

-- Direct client INSERT/UPDATE/DELETE blocked; enforced through SECURITY DEFINER RPCs

-- Participants: readable by participants who can view the case
DROP POLICY IF EXISTS "consultation_participants_select" ON public.consultation_participants;
CREATE POLICY "consultation_participants_select"
  ON public.consultation_participants
  FOR SELECT
  TO authenticated
  USING (public.can_view_consultation(consultation_id));

-- Recommendations: readable ONLY when consultation room is active and user is ACCEPTED/INITIATOR
DROP POLICY IF EXISTS "consultation_recommendations_select" ON public.consultation_recommendations;
CREATE POLICY "consultation_recommendations_select"
  ON public.consultation_recommendations
  FOR SELECT
  TO authenticated
  USING (public.is_active_consultation_room_member(consultation_id));

-- Events: readable by participants who can view the case
DROP POLICY IF EXISTS "consultation_events_select" ON public.consultation_events;
CREATE POLICY "consultation_events_select"
  ON public.consultation_events
  FOR SELECT
  TO authenticated
  USING (public.can_view_consultation(consultation_id));

-- Notifications: strictly private to recipient
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (recipient_id = auth.uid())
  WITH CHECK (recipient_id = auth.uid());

-- Grants (Zero anon access, zero direct mutation on clinical tables)
REVOKE ALL ON public.consultations FROM anon;
GRANT SELECT ON public.consultations TO authenticated;

REVOKE ALL ON public.consultation_participants FROM anon;
GRANT SELECT ON public.consultation_participants TO authenticated;

REVOKE ALL ON public.consultation_recommendations FROM anon;
GRANT SELECT ON public.consultation_recommendations TO authenticated;

REVOKE ALL ON public.consultation_events FROM anon;
GRANT SELECT ON public.consultation_events TO authenticated;

REVOKE ALL ON public.notifications FROM anon;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;

GRANT EXECUTE ON FUNCTION public.can_view_consultation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_consultation_room_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_consultation_case(text, text, text, jsonb, uuid[], boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_and_submit_consultation(uuid, text, text, text, jsonb, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_consultation_request(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_consultation_discussion(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_consultation_recommendation(uuid, text, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_contribution_completed(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.withdraw_pending_participant(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_consultation_case(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_consultation_case(uuid, text) TO authenticated;

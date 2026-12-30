-- ============================================================================
-- SiKonsul Phase 3: Doctor Profiles, Multi-Facilities, Credential Changes & Master Data Guards
-- ============================================================================

-- 1. Extend profiles with safe editable professional fields (never private STR/SIP)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS professional_phone text,
  ADD COLUMN IF NOT EXISTS education_summary text,
  ADD COLUMN IF NOT EXISTS practice_years integer CHECK (practice_years IS NULL OR (practice_years >= 0 AND practice_years <= 80)),
  ADD COLUMN IF NOT EXISTS is_available_for_consult boolean NOT NULL DEFAULT true;

-- 2. Many-to-many doctor <-> facilities relation
CREATE TABLE IF NOT EXISTS public.doctor_facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  facility_id uuid NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  is_primary boolean NOT NULL DEFAULT false,
  department_or_unit text,
  schedule_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, facility_id)
);

-- Enforce at most one primary facility per doctor at database level
CREATE UNIQUE INDEX IF NOT EXISTS doctor_facilities_one_primary_uidx
  ON public.doctor_facilities (doctor_id)
  WHERE is_primary = true;

CREATE INDEX IF NOT EXISTS doctor_facilities_doctor_idx
  ON public.doctor_facilities (doctor_id);
CREATE INDEX IF NOT EXISTS doctor_facilities_facility_idx
  ON public.doctor_facilities (facility_id);

DROP TRIGGER IF EXISTS trg_doctor_facilities_updated_at ON public.doctor_facilities;
CREATE TRIGGER trg_doctor_facilities_updated_at
  BEFORE UPDATE ON public.doctor_facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Backfill existing profiles.primary_facility_id into doctor_facilities
INSERT INTO public.doctor_facilities (doctor_id, facility_id, is_primary)
SELECT id, primary_facility_id, true
FROM public.profiles
WHERE primary_facility_id IS NOT NULL
ON CONFLICT (doctor_id, facility_id) DO UPDATE
  SET is_primary = true;

-- Keep handle_new_user() in sync so newly registered doctors get an initial primary row in doctor_facilities
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_role text;
  v_safe_role public.account_role := 'GENERAL_PRACTITIONER';
  v_full_name text;
  v_title_prefix text;
  v_title_suffix text;
  v_specialty_id uuid;
  v_facility_id uuid;
BEGIN
  v_raw_role := upper(coalesce(NEW.raw_user_meta_data ->> 'role', 'GENERAL_PRACTITIONER'));
  IF v_raw_role IN ('GENERAL_PRACTITIONER', 'SPECIALIST') THEN
    v_safe_role := v_raw_role::public.account_role;
  ELSE
    v_safe_role := 'GENERAL_PRACTITIONER';
  END IF;

  v_full_name := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := split_part(coalesce(NEW.email, 'Dokter SiKonsul'), '@', 1);
  END IF;

  v_title_prefix := coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'title_prefix'), ''), 'dr.');
  v_title_suffix := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'title_suffix', '')), '');

  BEGIN
    v_specialty_id := nullif(NEW.raw_user_meta_data ->> 'specialty_id', '')::uuid;
    IF v_specialty_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.specialties WHERE id = v_specialty_id AND is_active = true
    ) THEN
      v_specialty_id := NULL;
    END IF;
  EXCEPTION WHEN invalid_text_representation THEN
    v_specialty_id := NULL;
  END;

  BEGIN
    v_facility_id := nullif(NEW.raw_user_meta_data ->> 'primary_facility_id', '')::uuid;
    IF v_facility_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.facilities WHERE id = v_facility_id AND is_active = true
    ) THEN
      v_facility_id := NULL;
    END IF;
  EXCEPTION WHEN invalid_text_representation THEN
    v_facility_id := NULL;
  END;

  INSERT INTO public.profiles (
    id,
    full_name,
    title_prefix,
    title_suffix,
    role,
    verification_status,
    specialty_id,
    primary_facility_id
  )
  VALUES (
    NEW.id,
    v_full_name,
    v_title_prefix,
    v_title_suffix,
    v_safe_role,
    'PENDING',
    v_specialty_id,
    v_facility_id
  )
  ON CONFLICT (id) DO NOTHING;

  IF v_facility_id IS NOT NULL THEN
    INSERT INTO public.doctor_facilities (doctor_id, facility_id, is_primary)
    VALUES (NEW.id, v_facility_id, true)
    ON CONFLICT (doctor_id, facility_id) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    NEW.id,
    'DOCTOR_REGISTERED',
    'profiles',
    NEW.id,
    jsonb_build_object('role', v_safe_role, 'verification_status', 'PENDING')
  );

  RETURN NEW;
END;
$$;

-- 3. Credential Change Requests (for verified doctors wanting to update specialty/subspecialty/title/role upgrade)
CREATE TABLE IF NOT EXISTS public.credential_change_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_role public.account_role
    CHECK (requested_role IS NULL OR requested_role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')),
  requested_specialty_id uuid REFERENCES public.specialties(id) ON DELETE RESTRICT,
  requested_title_suffix text,
  str_number text NOT NULL,
  sip_number text NOT NULL,
  supporting_doc_path text NOT NULL,
  reason text NOT NULL,
  status public.verification_status NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS credential_change_requests_doctor_idx
  ON public.credential_change_requests (doctor_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_credential_change_requests_updated_at ON public.credential_change_requests;
CREATE TRIGGER trg_credential_change_requests_updated_at
  BEFORE UPDATE ON public.credential_change_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Strengthen profile column guard:
--    * role, verification_status, verified_at, verified_by are always Admin-only.
--    * Once APPROVED, specialty_id and title_suffix cannot be changed directly by doctor
--      (must go through credential_change_requests & Admin approval).
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Tidak diizinkan: peran dokter hanya dapat diubah oleh Admin';
    END IF;
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Tidak diizinkan: status verifikasi hanya dapat diubah oleh Admin';
    END IF;
    IF NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.verified_by IS DISTINCT FROM OLD.verified_by THEN
      RAISE EXCEPTION 'Tidak diizinkan: metadata verifikasi hanya dapat diubah oleh Admin';
    END IF;
    IF OLD.verification_status = 'APPROVED' THEN
      IF NEW.specialty_id IS DISTINCT FROM OLD.specialty_id
        OR NEW.title_suffix IS DISTINCT FROM OLD.title_suffix
        OR NEW.full_name IS DISTINCT FROM OLD.full_name
        OR NEW.title_prefix IS DISTINCT FROM OLD.title_prefix THEN
        RAISE EXCEPTION 'Perubahan data kredensial atau spesialisasi setelah verifikasi harus diajukan untuk persetujuan Admin';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Audit trigger for important profile updates
CREATE OR REPLACE FUNCTION public.audit_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_changes jsonb := '{}'::jsonb;
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    v_changes := v_changes || jsonb_build_object('role', jsonb_build_object('from', OLD.role, 'to', NEW.role));
  END IF;
  IF NEW.specialty_id IS DISTINCT FROM OLD.specialty_id THEN
    v_changes := v_changes || jsonb_build_object('specialty_id', jsonb_build_object('from', OLD.specialty_id, 'to', NEW.specialty_id));
  END IF;
  IF NEW.primary_facility_id IS DISTINCT FROM OLD.primary_facility_id THEN
    v_changes := v_changes || jsonb_build_object('primary_facility_id', jsonb_build_object('from', OLD.primary_facility_id, 'to', NEW.primary_facility_id));
  END IF;
  IF NEW.is_available_for_consult IS DISTINCT FROM OLD.is_available_for_consult THEN
    v_changes := v_changes || jsonb_build_object('is_available_for_consult', jsonb_build_object('from', OLD.is_available_for_consult, 'to', NEW.is_available_for_consult));
  END IF;
  IF NEW.professional_phone IS DISTINCT FROM OLD.professional_phone THEN
    v_changes := v_changes || jsonb_build_object('professional_phone_updated', true);
  END IF;

  IF v_changes <> '{}'::jsonb THEN
    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (
      coalesce(auth.uid(), NEW.id),
      'PROFILE_UPDATED',
      'profiles',
      NEW.id,
      v_changes
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_profile_changes ON public.profiles;
CREATE TRIGGER trg_audit_profile_changes
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_profile_changes();

-- 6. Prevent deleting a doctor's primary facility row directly; must switch primary first
CREATE OR REPLACE FUNCTION public.guard_doctor_facility_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_primary THEN
    -- Allow cascade if the profile itself is being deleted
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = OLD.doctor_id) THEN
      RAISE EXCEPTION 'Fasilitas utama tidak dapat dihapus. Jadikan fasilitas lain sebagai fasilitas utama terlebih dahulu.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_doctor_facility_delete ON public.doctor_facilities;
CREATE TRIGGER trg_guard_doctor_facility_delete
  BEFORE DELETE ON public.doctor_facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_doctor_facility_delete();

-- Ensure primary facility transitions go through atomic RPCs so profiles.primary_facility_id stays synced
CREATE OR REPLACE FUNCTION public.guard_doctor_facility_primary_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NEW.is_primary IS DISTINCT FROM OLD.is_primary
     AND current_setting('sikonsul.bypass_primary_guard', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Gunakan fungsi set_primary_doctor_facility untuk mengubah fasilitas utama.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_doctor_facility_primary_update ON public.doctor_facilities;
CREATE TRIGGER trg_guard_doctor_facility_primary_update
  BEFORE UPDATE ON public.doctor_facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_doctor_facility_primary_update();

-- 7. Prevent deleting facilities or specialties still referenced by doctors or requests
CREATE OR REPLACE FUNCTION public.guard_facility_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE primary_facility_id = OLD.id)
     OR EXISTS (SELECT 1 FROM public.doctor_facilities WHERE facility_id = OLD.id) THEN
    RAISE EXCEPTION 'Fasilitas tidak dapat dihapus karena masih digunakan oleh dokter. Nonaktifkan fasilitas sebagai gantinya.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_facility_delete ON public.facilities;
CREATE TRIGGER trg_guard_facility_delete
  BEFORE DELETE ON public.facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_facility_delete();

CREATE OR REPLACE FUNCTION public.guard_specialty_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE specialty_id = OLD.id)
     OR EXISTS (SELECT 1 FROM public.specialties WHERE parent_specialty_id = OLD.id)
     OR EXISTS (SELECT 1 FROM public.credential_change_requests WHERE requested_specialty_id = OLD.id) THEN
    RAISE EXCEPTION 'Spesialisasi tidak dapat dihapus karena masih digunakan. Nonaktifkan spesialisasi sebagai gantinya.';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_specialty_delete ON public.specialties;
CREATE TRIGGER trg_guard_specialty_delete
  BEFORE DELETE ON public.specialties
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_specialty_delete();

-- Audit master data changes by Admin
CREATE OR REPLACE FUNCTION public.audit_master_data_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
    VALUES (
      auth.uid(),
      TG_OP || '_' || upper(TG_TABLE_NAME),
      TG_TABLE_NAME,
      coalesce(NEW.id, OLD.id),
      jsonb_build_object(
        'name', coalesce(NEW.name, OLD.name),
        'is_active', CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE NEW.is_active END
      )
    );
  END IF;
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_facilities_changes ON public.facilities;
CREATE TRIGGER trg_audit_facilities_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_master_data_changes();

DROP TRIGGER IF EXISTS trg_audit_specialties_changes ON public.specialties;
CREATE TRIGGER trg_audit_specialties_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.specialties
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_master_data_changes();

-- 8. Atomic RPCs for Doctor Multi-Facility Management & Credential Change Requests
CREATE OR REPLACE FUNCTION public.add_doctor_facility(
  p_facility_id uuid,
  p_is_primary boolean DEFAULT false,
  p_department_or_unit text DEFAULT NULL,
  p_schedule_note text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_has_primary boolean;
  v_make_primary boolean;
  v_row_id uuid;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat mengelola fasilitas praktik';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.facilities WHERE id = p_facility_id AND is_active = true) THEN
    RAISE EXCEPTION 'Fasilitas kesehatan tidak ditemukan atau tidak aktif';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.doctor_facilities WHERE doctor_id = v_uid AND is_primary = true
  ) INTO v_has_primary;

  v_make_primary := coalesce(p_is_primary, false) OR NOT v_has_primary;

  IF v_make_primary THEN
    PERFORM set_config('sikonsul.bypass_primary_guard', 'on', true);
    UPDATE public.doctor_facilities
    SET is_primary = false
    WHERE doctor_id = v_uid AND is_primary = true;
  END IF;

  PERFORM set_config('sikonsul.bypass_primary_guard', 'on', true);
  INSERT INTO public.doctor_facilities (
    doctor_id,
    facility_id,
    is_primary,
    department_or_unit,
    schedule_note
  )
  VALUES (
    v_uid,
    p_facility_id,
    v_make_primary,
    nullif(trim(coalesce(p_department_or_unit, '')), ''),
    nullif(trim(coalesce(p_schedule_note, '')), '')
  )
  ON CONFLICT (doctor_id, facility_id) DO UPDATE SET
    is_primary = EXCLUDED.is_primary OR public.doctor_facilities.is_primary,
    department_or_unit = EXCLUDED.department_or_unit,
    schedule_note = EXCLUDED.schedule_note
  RETURNING id INTO v_row_id;

  IF v_make_primary THEN
    UPDATE public.profiles
    SET primary_facility_id = p_facility_id
    WHERE id = v_uid;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'DOCTOR_FACILITY_ADDED',
    'doctor_facilities',
    v_row_id,
    jsonb_build_object('facility_id', p_facility_id, 'is_primary', v_make_primary)
  );

  RETURN v_row_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_primary_doctor_facility(
  p_doctor_facility_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_target public.doctor_facilities%ROWTYPE;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat menentukan fasilitas utama';
  END IF;

  SELECT * INTO v_target
  FROM public.doctor_facilities
  WHERE id = p_doctor_facility_id AND doctor_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fasilitas praktik tidak ditemukan';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.facilities WHERE id = v_target.facility_id AND is_active = true) THEN
    RAISE EXCEPTION 'Fasilitas yang dipilih sedang tidak aktif';
  END IF;

  PERFORM set_config('sikonsul.bypass_primary_guard', 'on', true);

  UPDATE public.doctor_facilities
  SET is_primary = false
  WHERE doctor_id = v_uid AND is_primary = true AND id <> p_doctor_facility_id;

  UPDATE public.doctor_facilities
  SET is_primary = true
  WHERE id = p_doctor_facility_id;

  UPDATE public.profiles
  SET primary_facility_id = v_target.facility_id
  WHERE id = v_uid;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'PRIMARY_FACILITY_CHANGED',
    'doctor_facilities',
    p_doctor_facility_id,
    jsonb_build_object('facility_id', v_target.facility_id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_credential_change_request(
  p_requested_role public.account_role,
  p_requested_specialty_id uuid,
  p_requested_title_suffix text,
  p_str_number text,
  p_sip_number text,
  p_supporting_doc_path text,
  p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req_id uuid;
BEGIN
  IF NOT public.is_verified_doctor() THEN
    RAISE EXCEPTION 'Hanya dokter terverifikasi yang dapat mengajukan perubahan kredensial';
  END IF;

  IF p_requested_role IS NOT NULL AND p_requested_role NOT IN ('GENERAL_PRACTITIONER', 'SPECIALIST') THEN
    RAISE EXCEPTION 'Peran yang diajukan tidak valid';
  END IF;

  IF p_requested_specialty_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.specialties WHERE id = p_requested_specialty_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Spesialisasi tidak ditemukan atau tidak aktif';
  END IF;

  IF nullif(trim(p_str_number), '') IS NULL
     OR nullif(trim(p_sip_number), '') IS NULL
     OR nullif(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'Nomor STR, Nomor SIP, dan alasan pengajuan wajib diisi';
  END IF;

  IF left(p_supporting_doc_path, 37) <> (v_uid::text || '/') THEN
    RAISE EXCEPTION 'Path dokumen pendukung tidak valid';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.credential_change_requests
    WHERE doctor_id = v_uid AND status = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'Anda masih memiliki pengajuan perubahan kredensial yang sedang diperiksa Admin';
  END IF;

  INSERT INTO public.credential_change_requests (
    doctor_id,
    requested_role,
    requested_specialty_id,
    requested_title_suffix,
    str_number,
    sip_number,
    supporting_doc_path,
    reason,
    status
  )
  VALUES (
    v_uid,
    p_requested_role,
    p_requested_specialty_id,
    nullif(trim(coalesce(p_requested_title_suffix, '')), ''),
    trim(p_str_number),
    trim(p_sip_number),
    p_supporting_doc_path,
    trim(p_reason),
    'PENDING'
  )
  RETURNING id INTO v_req_id;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'CREDENTIAL_CHANGE_SUBMITTED',
    'credential_change_requests',
    v_req_id,
    jsonb_build_object('requested_role', p_requested_role, 'requested_specialty_id', p_requested_specialty_id)
  );

  RETURN v_req_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_credential_change_request(
  p_request_id uuid,
  p_decision public.verification_status,
  p_review_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid := auth.uid();
  v_req public.credential_change_requests%ROWTYPE;
  v_notes text := nullif(trim(coalesce(p_review_notes, '')), '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat meninjau perubahan kredensial';
  END IF;

  IF p_decision NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'Keputusan harus APPROVED atau REJECTED';
  END IF;

  IF p_decision = 'REJECTED' AND v_notes IS NULL THEN
    RAISE EXCEPTION 'Catatan penolakan wajib diisi';
  END IF;

  SELECT * INTO v_req
  FROM public.credential_change_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan perubahan kredensial tidak ditemukan';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Pengajuan ini sudah ditinjau sebelumnya';
  END IF;

  UPDATE public.credential_change_requests
  SET
    status = p_decision,
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = v_notes
  WHERE id = p_request_id;

  IF p_decision = 'APPROVED' THEN
    UPDATE public.profiles
    SET
      role = coalesce(v_req.requested_role, role),
      specialty_id = coalesce(v_req.requested_specialty_id, specialty_id),
      title_suffix = CASE
        WHEN v_req.requested_title_suffix IS NOT NULL THEN v_req.requested_title_suffix
        ELSE title_suffix
      END
    WHERE id = v_req.doctor_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_admin_id,
    CASE WHEN p_decision = 'APPROVED' THEN 'CREDENTIAL_CHANGE_APPROVED' ELSE 'CREDENTIAL_CHANGE_REJECTED' END,
    'credential_change_requests',
    p_request_id,
    jsonb_build_object('doctor_id', v_req.doctor_id, 'decision', p_decision)
  );
END;
$$;

-- 9. Update safe directory view to include practice experience & consultation availability
DROP VIEW IF EXISTS public.verified_doctor_directory;
CREATE VIEW public.verified_doctor_directory
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.full_name,
  p.title_prefix,
  p.title_suffix,
  p.role,
  p.verification_status,
  p.specialty_id,
  s.name AS specialty_name,
  s.category AS specialty_category,
  s.accent_color AS specialty_accent,
  p.primary_facility_id,
  f.name AS facility_name,
  f.facility_type,
  f.city AS facility_city,
  f.province AS facility_province,
  f.is_sample_data AS facility_is_sample_data,
  p.bio,
  p.education_summary,
  p.practice_years,
  p.professional_phone,
  p.is_available_for_consult,
  p.avatar_url,
  p.verified_at
FROM public.profiles p
LEFT JOIN public.specialties s ON s.id = p.specialty_id
LEFT JOIN public.facilities f ON f.id = p.primary_facility_id
WHERE p.verification_status = 'APPROVED'
  AND p.role IN ('GENERAL_PRACTITIONER', 'SPECIALIST');

-- ============================================================================
-- 10. RLS, Grants & Avatar Storage Bucket
-- ============================================================================

ALTER TABLE public.doctor_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_change_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "doctor_facilities_select_policy" ON public.doctor_facilities;
CREATE POLICY "doctor_facilities_select_policy"
  ON public.doctor_facilities
  FOR SELECT
  TO authenticated
  USING (
    doctor_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_verified_doctor()
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = doctor_facilities.doctor_id
          AND p.verification_status = 'APPROVED'
          AND p.role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
      )
    )
  );

DROP POLICY IF EXISTS "doctor_facilities_insert_own" ON public.doctor_facilities;
CREATE POLICY "doctor_facilities_insert_own"
  ON public.doctor_facilities
  FOR INSERT
  TO authenticated
  WITH CHECK (doctor_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "doctor_facilities_update_own" ON public.doctor_facilities;
CREATE POLICY "doctor_facilities_update_own"
  ON public.doctor_facilities
  FOR UPDATE
  TO authenticated
  USING (doctor_id = auth.uid() AND public.is_verified_doctor())
  WITH CHECK (doctor_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "doctor_facilities_delete_own" ON public.doctor_facilities;
CREATE POLICY "doctor_facilities_delete_own"
  ON public.doctor_facilities
  FOR DELETE
  TO authenticated
  USING (doctor_id = auth.uid() AND public.is_verified_doctor() AND is_primary = false);

DROP POLICY IF EXISTS "credential_change_select_own_or_admin" ON public.credential_change_requests;
CREATE POLICY "credential_change_select_own_or_admin"
  ON public.credential_change_requests
  FOR SELECT
  TO authenticated
  USING (doctor_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "credential_change_insert_own" ON public.credential_change_requests;
CREATE POLICY "credential_change_insert_own"
  ON public.credential_change_requests
  FOR INSERT
  TO authenticated
  WITH CHECK (
    doctor_id = auth.uid()
    AND public.is_verified_doctor()
    AND status = 'PENDING'
    AND left(supporting_doc_path, 37) = (auth.uid()::text || '/')
  );

DROP POLICY IF EXISTS "credential_change_update_admin_only" ON public.credential_change_requests;
CREATE POLICY "credential_change_update_admin_only"
  ON public.credential_change_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Grants
REVOKE ALL ON public.doctor_facilities FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doctor_facilities TO authenticated;

REVOKE ALL ON public.credential_change_requests FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.credential_change_requests TO authenticated;

REVOKE ALL ON public.verified_doctor_directory FROM anon;
GRANT SELECT ON public.verified_doctor_directory TO authenticated;

GRANT EXECUTE ON FUNCTION public.add_doctor_facility(uuid, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_primary_doctor_facility(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_credential_change_request(public.account_role, uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_credential_change_request(uuid, public.verification_status, text) TO authenticated;

-- Avatars public bucket (2 MB, image only, writes restricted to own folder for verified doctors)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152, -- 2 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_insert_own" ON storage.objects;
CREATE POLICY "avatars_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_verified_doctor()
  );

DROP POLICY IF EXISTS "avatars_update_own" ON storage.objects;
CREATE POLICY "avatars_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_verified_doctor()
  );

DROP POLICY IF EXISTS "avatars_delete_own" ON storage.objects;
CREATE POLICY "avatars_delete_own"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

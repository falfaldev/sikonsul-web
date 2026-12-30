-- ============================================================================
-- SiKonsul Phase 2: Row Level Security (RLS), Auth Triggers & Verification RPCs
-- ============================================================================

-- 1. Enable RLS on all exposed tables
ALTER TABLE public.specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 2. Security-definer role & status helper functions
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.account_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'ADMIN'
      AND verification_status = 'APPROVED'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_verified_doctor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
      AND verification_status = 'APPROVED'
  );
$$;

-- 3. Auth signup trigger: automatically provisions profile with PENDING status
--    and strictly blocks self-assignment of ADMIN role.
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
    -- Never allow ADMIN (or invalid values) via public signup metadata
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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. Guard trigger preventing non-admin users from altering role or verification_status
CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow server-side SQL migrations/superuser sessions (auth.uid() IS NULL) and approved Admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Unauthorized: role cannot be modified by user';
    END IF;
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Unauthorized: verification_status can only be changed by Admin';
    END IF;
    IF NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.verified_by IS DISTINCT FROM OLD.verified_by THEN
      RAISE EXCEPTION 'Unauthorized: verification metadata can only be changed by Admin';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- 5. Doctor submits (or resubmits) STR & SIP verification documents
CREATE OR REPLACE FUNCTION public.submit_doctor_verification(
  p_str_number text,
  p_sip_number text,
  p_str_doc_path text,
  p_sip_doc_path text,
  p_additional_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_verification_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF v_profile.role = 'ADMIN' THEN
    RAISE EXCEPTION 'Admin accounts do not submit doctor verifications';
  END IF;

  IF v_profile.verification_status = 'APPROVED' THEN
    RAISE EXCEPTION 'Account is already verified';
  END IF;

  IF v_profile.verification_status = 'SUSPENDED' THEN
    RAISE EXCEPTION 'Suspended account cannot submit verification';
  END IF;

  IF nullif(trim(p_str_number), '') IS NULL OR nullif(trim(p_sip_number), '') IS NULL THEN
    RAISE EXCEPTION 'STR and SIP numbers are required';
  END IF;

  IF left(p_str_doc_path, 37) <> (v_uid::text || '/')
     OR left(p_sip_doc_path, 37) <> (v_uid::text || '/') THEN
    RAISE EXCEPTION 'Invalid document path ownership';
  END IF;

  -- Mark previous PENDING submissions as superseded only if needed, or prevent duplicate active pending
  IF EXISTS (
    SELECT 1 FROM public.doctor_verifications
    WHERE doctor_id = v_uid AND status = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'A verification submission is already pending review';
  END IF;

  INSERT INTO public.doctor_verifications (
    doctor_id,
    str_number,
    sip_number,
    str_doc_path,
    sip_doc_path,
    additional_notes,
    status
  )
  VALUES (
    v_uid,
    trim(p_str_number),
    trim(p_sip_number),
    p_str_doc_path,
    p_sip_doc_path,
    nullif(trim(coalesce(p_additional_notes, '')), ''),
    'PENDING'
  )
  RETURNING id INTO v_verification_id;

  UPDATE public.profiles
  SET verification_status = 'PENDING'
  WHERE id = v_uid;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_uid,
    'VERIFICATION_SUBMITTED',
    'doctor_verifications',
    v_verification_id,
    jsonb_build_object('doctor_id', v_uid)
  );

  RETURN v_verification_id;
END;
$$;

-- 6. Admin reviews a doctor verification request atomically
CREATE OR REPLACE FUNCTION public.review_doctor_verification(
  p_verification_id uuid,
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
  v_verif public.doctor_verifications%ROWTYPE;
  v_notes text := nullif(trim(coalesce(p_review_notes, '')), '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only approved Admin can review verifications';
  END IF;

  IF p_decision NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'Decision must be APPROVED or REJECTED';
  END IF;

  IF p_decision = 'REJECTED' AND v_notes IS NULL THEN
    RAISE EXCEPTION 'Rejection reason is required';
  END IF;

  SELECT * INTO v_verif
  FROM public.doctor_verifications
  WHERE id = p_verification_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verification record not found';
  END IF;

  IF v_verif.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only PENDING verifications can be reviewed';
  END IF;

  UPDATE public.doctor_verifications
  SET
    status = p_decision,
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    review_notes = v_notes
  WHERE id = p_verification_id;

  UPDATE public.profiles
  SET
    verification_status = p_decision,
    verified_at = CASE WHEN p_decision = 'APPROVED' THEN now() ELSE NULL END,
    verified_by = CASE WHEN p_decision = 'APPROVED' THEN v_admin_id ELSE NULL END
  WHERE id = v_verif.doctor_id;

  INSERT INTO public.audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (
    v_admin_id,
    CASE WHEN p_decision = 'APPROVED' THEN 'DOCTOR_APPROVED' ELSE 'DOCTOR_REJECTED' END,
    'doctor_verifications',
    p_verification_id,
    jsonb_build_object(
      'doctor_id', v_verif.doctor_id,
      'decision', p_decision,
      'has_notes', v_notes IS NOT NULL
    )
  );
END;
$$;

-- ============================================================================
-- 7. Table RLS Policies
-- ============================================================================

-- Specialties: active rows readable during registration (anon) & by authenticated users; Admin full access
DROP POLICY IF EXISTS "specialties_select_active_or_admin" ON public.specialties;
CREATE POLICY "specialties_select_active_or_admin"
  ON public.specialties
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "specialties_admin_insert" ON public.specialties;
CREATE POLICY "specialties_admin_insert"
  ON public.specialties
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "specialties_admin_update" ON public.specialties;
CREATE POLICY "specialties_admin_update"
  ON public.specialties
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "specialties_admin_delete" ON public.specialties;
CREATE POLICY "specialties_admin_delete"
  ON public.specialties
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Facilities: active rows readable during registration (anon) & by authenticated users; Admin full access
DROP POLICY IF EXISTS "facilities_select_active_or_admin" ON public.facilities;
CREATE POLICY "facilities_select_active_or_admin"
  ON public.facilities
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "facilities_admin_insert" ON public.facilities;
CREATE POLICY "facilities_admin_insert"
  ON public.facilities
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "facilities_admin_update" ON public.facilities;
CREATE POLICY "facilities_admin_update"
  ON public.facilities
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "facilities_admin_delete" ON public.facilities;
CREATE POLICY "facilities_admin_delete"
  ON public.facilities
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Profiles:
--   * Self can read own profile
--   * Admin can read all profiles
--   * Verified doctors (GP & Specialist) can read APPROVED doctor profiles
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR public.is_admin()
    OR (
      public.is_verified_doctor()
      AND verification_status = 'APPROVED'
      AND role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
    )
  );

-- Direct client INSERT into profiles is blocked (handled via handle_new_user trigger)
-- Self or Admin can UPDATE (sensitive columns guarded by trg_guard_profile_sensitive_columns)
DROP POLICY IF EXISTS "profiles_update_policy" ON public.profiles;
CREATE POLICY "profiles_update_policy"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- Doctor Verifications:
DROP POLICY IF EXISTS "verifications_select_own_or_admin" ON public.doctor_verifications;
CREATE POLICY "verifications_select_own_or_admin"
  ON public.doctor_verifications
  FOR SELECT
  TO authenticated
  USING (doctor_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "verifications_insert_own" ON public.doctor_verifications;
CREATE POLICY "verifications_insert_own"
  ON public.doctor_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    doctor_id = auth.uid()
    AND status = 'PENDING'
    AND left(str_doc_path, 37) = (auth.uid()::text || '/')
    AND left(sip_doc_path, 37) = (auth.uid()::text || '/')
  );

DROP POLICY IF EXISTS "verifications_update_admin_only" ON public.doctor_verifications;
CREATE POLICY "verifications_update_admin_only"
  ON public.doctor_verifications
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Audit Logs: Admin read-only (inserts happen via SECURITY DEFINER functions/triggers)
DROP POLICY IF EXISTS "audit_logs_select_admin_only" ON public.audit_logs;
CREATE POLICY "audit_logs_select_admin_only"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ============================================================================
-- 8. Private Storage Bucket & Policies for STR / SIP Verification Documents
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'verification-docs',
  'verification-docs',
  false,
  5242880, -- 5 MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "verification_docs_select_own_or_admin" ON storage.objects;
CREATE POLICY "verification_docs_select_own_or_admin"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

DROP POLICY IF EXISTS "verification_docs_insert_own" ON storage.objects;
CREATE POLICY "verification_docs_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'verification-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "verification_docs_update_own" ON storage.objects;
CREATE POLICY "verification_docs_update_own"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "verification_docs_delete_own_or_admin" ON storage.objects;
CREATE POLICY "verification_docs_delete_own_or_admin"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'verification-docs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );

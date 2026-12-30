-- ============================================================================
-- SiKonsul Phase 2: Core Identity, Specialties, Facilities & Verification Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enum types
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_role') THEN
    CREATE TYPE public.account_role AS ENUM (
      'ADMIN',
      'GENERAL_PRACTITIONER',
      'SPECIALIST'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_status') THEN
    CREATE TYPE public.verification_status AS ENUM (
      'PENDING',
      'APPROVED',
      'REJECTED',
      'SUSPENDED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'specialty_category') THEN
    CREATE TYPE public.specialty_category AS ENUM (
      'GENERAL',
      'SPECIALIST',
      'SUBSPECIALIST'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'facility_type') THEN
    CREATE TYPE public.facility_type AS ENUM (
      'RSUP',
      'RSUD',
      'RS_SWASTA',
      'KLINIK',
      'PUSKESMAS',
      'PRAKTIK_MANDIRI'
    );
  END IF;
END
$$;

-- 2. Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 3. Specialties (supports General, Specialist, and Subspecialist hierarchy)
CREATE TABLE IF NOT EXISTS public.specialties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  category public.specialty_category NOT NULL DEFAULT 'SPECIALIST',
  parent_specialty_id uuid REFERENCES public.specialties(id) ON DELETE SET NULL,
  accent_color text NOT NULL DEFAULT 'primary'
    CHECK (accent_color IN ('primary', 'mint', 'lavender', 'coral', 'neutral')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS specialties_category_idx ON public.specialties (category, is_active);
CREATE INDEX IF NOT EXISTS specialties_parent_idx ON public.specialties (parent_specialty_id);

DROP TRIGGER IF EXISTS trg_specialties_updated_at ON public.specialties;
CREATE TRIGGER trg_specialties_updated_at
  BEFORE UPDATE ON public.specialties
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Facilities (hospitals, clinics, puskesmas; marks dummy test rows explicitly)
CREATE TABLE IF NOT EXISTS public.facilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  facility_type public.facility_type NOT NULL,
  city text NOT NULL,
  province text NOT NULL,
  address text,
  is_sample_data boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS facilities_name_city_uidx
  ON public.facilities (lower(name), lower(city));
CREATE INDEX IF NOT EXISTS facilities_city_type_idx
  ON public.facilities (facility_type, city, is_active);

DROP TRIGGER IF EXISTS trg_facilities_updated_at ON public.facilities;
CREATE TRIGGER trg_facilities_updated_at
  BEFORE UPDATE ON public.facilities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Profiles (1:1 with auth.users; never stores passwords or private credential numbers)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  title_prefix text NOT NULL DEFAULT 'dr.',
  title_suffix text,
  role public.account_role NOT NULL DEFAULT 'GENERAL_PRACTITIONER',
  verification_status public.verification_status NOT NULL DEFAULT 'PENDING',
  specialty_id uuid REFERENCES public.specialties(id) ON DELETE SET NULL,
  primary_facility_id uuid REFERENCES public.facilities(id) ON DELETE SET NULL,
  bio text,
  avatar_url text,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profiles_role_status_idx
  ON public.profiles (role, verification_status);
CREATE INDEX IF NOT EXISTS profiles_specialty_idx
  ON public.profiles (specialty_id);
CREATE INDEX IF NOT EXISTS profiles_facility_idx
  ON public.profiles (primary_facility_id);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Doctor Verifications (audit-friendly credential submissions & review history)
CREATE TABLE IF NOT EXISTS public.doctor_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  str_number text NOT NULL,
  sip_number text NOT NULL,
  str_doc_path text NOT NULL,
  sip_doc_path text NOT NULL,
  additional_notes text,
  status public.verification_status NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS doctor_verifications_doctor_status_idx
  ON public.doctor_verifications (doctor_id, status, submitted_at DESC);

DROP TRIGGER IF EXISTS trg_doctor_verifications_updated_at ON public.doctor_verifications;
CREATE TRIGGER trg_doctor_verifications_updated_at
  BEFORE UPDATE ON public.doctor_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. Audit Logs (append-only security trail)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_actor_created_idx
  ON public.audit_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_resource_idx
  ON public.audit_logs (resource_type, resource_id, created_at DESC);

-- 8. Safe Doctor Directory View (excludes sensitive STR/SIP numbers and rejection notes)
CREATE OR REPLACE VIEW public.verified_doctor_directory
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
  p.avatar_url,
  p.verified_at
FROM public.profiles p
LEFT JOIN public.specialties s ON s.id = p.specialty_id
LEFT JOIN public.facilities f ON f.id = p.primary_facility_id
WHERE p.verification_status = 'APPROVED'
  AND p.role IN ('GENERAL_PRACTITIONER', 'SPECIALIST');

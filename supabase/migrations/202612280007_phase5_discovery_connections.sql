-- ============================================================================
-- SiKonsul Phase 5: Doctor Discovery & Two-Way Doctor Connections
-- ============================================================================

-- 1. Connection status enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'connection_status') THEN
    CREATE TYPE public.connection_status AS ENUM (
      'PENDING',
      'ACCEPTED',
      'REJECTED'
    );
  END IF;
END
$$;

-- 2. Two-way doctor connections table
CREATE TABLE IF NOT EXISTS public.doctor_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.connection_status NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id)
);

-- Prevent duplicate connections in either direction (A->B or B->A)
CREATE UNIQUE INDEX IF NOT EXISTS doctor_connections_pair_uidx
  ON public.doctor_connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

CREATE INDEX IF NOT EXISTS doctor_connections_requester_idx
  ON public.doctor_connections (requester_id, status);
CREATE INDEX IF NOT EXISTS doctor_connections_addressee_idx
  ON public.doctor_connections (addressee_id, status);

DROP TRIGGER IF EXISTS trg_doctor_connections_updated_at ON public.doctor_connections;
CREATE TRIGGER trg_doctor_connections_updated_at
  BEFORE UPDATE ON public.doctor_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Guard connection transitions: only PENDING -> ACCEPTED / REJECTED allowed on UPDATE
CREATE OR REPLACE FUNCTION public.guard_connection_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.requester_id IS DISTINCT FROM OLD.requester_id
     OR NEW.addressee_id IS DISTINCT FROM OLD.addressee_id THEN
    RAISE EXCEPTION 'Pengirim dan penerima koneksi tidak dapat diubah.';
  END IF;

  IF OLD.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Hanya permintaan koneksi berstatus PENDING yang dapat ditinjau.';
  END IF;

  IF NEW.status NOT IN ('ACCEPTED', 'REJECTED') THEN
    RAISE EXCEPTION 'Status keputusan koneksi harus ACCEPTED atau REJECTED.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_connection_update ON public.doctor_connections;
CREATE TRIGGER trg_guard_connection_update
  BEFORE UPDATE ON public.doctor_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_connection_update();

-- 4. RLS & Grants
ALTER TABLE public.doctor_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "doctor_connections_select_own" ON public.doctor_connections;
CREATE POLICY "doctor_connections_select_own"
  ON public.doctor_connections
  FOR SELECT
  TO authenticated
  USING (
    public.is_verified_doctor()
    AND (requester_id = auth.uid() OR addressee_id = auth.uid())
  );

DROP POLICY IF EXISTS "doctor_connections_insert_own" ON public.doctor_connections;
CREATE POLICY "doctor_connections_insert_own"
  ON public.doctor_connections
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_verified_doctor()
    AND requester_id = auth.uid()
    AND status = 'PENDING'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = addressee_id
        AND p.verification_status = 'APPROVED'
        AND p.role IN ('GENERAL_PRACTITIONER', 'SPECIALIST')
    )
  );

DROP POLICY IF EXISTS "doctor_connections_update_addressee" ON public.doctor_connections;
CREATE POLICY "doctor_connections_update_addressee"
  ON public.doctor_connections
  FOR UPDATE
  TO authenticated
  USING (
    public.is_verified_doctor()
    AND addressee_id = auth.uid()
    AND status = 'PENDING'
  )
  WITH CHECK (
    public.is_verified_doctor()
    AND addressee_id = auth.uid()
    AND status IN ('ACCEPTED', 'REJECTED')
  );

DROP POLICY IF EXISTS "doctor_connections_delete_own" ON public.doctor_connections;
CREATE POLICY "doctor_connections_delete_own"
  ON public.doctor_connections
  FOR DELETE
  TO authenticated
  USING (
    public.is_verified_doctor()
    AND (
      (requester_id = auth.uid() AND status = 'PENDING')
      OR ((requester_id = auth.uid() OR addressee_id = auth.uid()) AND status = 'ACCEPTED')
    )
  );

REVOKE ALL ON public.doctor_connections FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doctor_connections TO authenticated;

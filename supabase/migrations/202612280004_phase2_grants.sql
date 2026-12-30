-- ============================================================================
-- SiKonsul Phase 2: Explicit Table, View & Function Grants for anon/authenticated
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 1. Reference tables (readable during registration & inside app; writes gated by Admin RLS)
GRANT SELECT ON public.specialties TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.specialties TO authenticated;

GRANT SELECT ON public.facilities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.facilities TO authenticated;

-- 2. Profiles (no anon access, no direct client INSERT/DELETE)
REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;

-- 3. Doctor Verifications (no anon access, no DELETE)
REVOKE ALL ON public.doctor_verifications FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.doctor_verifications TO authenticated;

-- 4. Audit Logs (Admin SELECT only via RLS; writes only via SECURITY DEFINER triggers/RPCs)
REVOKE ALL ON public.audit_logs FROM anon;
GRANT SELECT ON public.audit_logs TO authenticated;

-- 5. Verified Doctor Directory View
REVOKE ALL ON public.verified_doctor_directory FROM anon;
GRANT SELECT ON public.verified_doctor_directory TO authenticated;

-- 6. RPC & Helper Function Execute Permissions
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_verified_doctor() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_doctor_verification(text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_doctor_verification(uuid, public.verification_status, text) TO authenticated;

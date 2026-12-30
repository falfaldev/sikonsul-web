import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingState } from '@/components/shared/StateFeedback';
import { useAuth } from '@/features/auth/auth-context';

function FullPageLoader() {
  return (
    <div className="min-h-screen bg-surface-secondary flex items-center justify-center p-gutter-md">
      <div className="w-full max-w-md">
        <LoadingState message="Memeriksa sesi dan status verifikasi..." />
      </div>
    </div>
  );
}

/**
 * Requires an active Supabase session; otherwise redirects to /login.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

/**
 * Restricts clinical & networking routes to APPROVED doctors (both GP and Specialist).
 * SUSPENDED accounts are redirected to the verification status page like PENDING/REJECTED.
 */
export function RequireVerifiedDoctor({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!profile) {
    return <Navigate to="/verification-status" replace />;
  }

  if (profile.role === 'ADMIN') {
    return <Navigate to="/admin/verifications" replace />;
  }

  // PENDING, REJECTED, and SUSPENDED all go to verification-status for clear messaging
  if (profile.verification_status !== 'APPROVED') {
    return <Navigate to="/verification-status" replace />;
  }

  return <>{children}</>;
}

/**
 * Restricts admin routes strictly to approved ADMIN accounts.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!profile || profile.role !== 'ADMIN' || profile.verification_status !== 'APPROVED') {
    return <Navigate to="/verification-status" replace />;
  }

  return <>{children}</>;
}

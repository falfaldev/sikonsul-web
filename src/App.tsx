import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import {
  RequireAdmin,
  RequireAuth,
  RequireVerifiedDoctor,
} from '@/features/auth/guards';
import { I18nProvider } from '@/i18n';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';
import { AdminMasterDataPage } from '@/pages/AdminMasterDataPage';
import { AdminVerificationsPage } from '@/pages/AdminVerificationsPage';
import { ConsultationCaseDetailsPage } from '@/pages/ConsultationCaseDetailsPage';
import { ConsultationsPage } from '@/pages/ConsultationsPage';
import { DoctorDiscoveryPage } from '@/pages/DoctorDiscoveryPage';
import { DoctorProfilePage } from '@/pages/DoctorProfilePage';
import { FeedPage } from '@/pages/FeedPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { MessagesPage } from '@/pages/MessagesPage';
import { NewConsultationPage } from '@/pages/NewConsultationPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { PrivacyPolicyPage } from '@/pages/PrivacyPolicyPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { SchedulePage } from '@/pages/SchedulePage';
import { TermsOfServicePage } from '@/pages/TermsOfServicePage';
import { VerificationStatusPage } from '@/pages/VerificationStatusPage';

/**
 * Root application router with role- and verification-aware route guards.
 */
export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms-of-service" element={<TermsOfServicePage />} />

            {/* Authenticated Verification Gate */}
            <Route
              path="/verification-status"
              element={
                <RequireAuth>
                  <VerificationStatusPage />
                </RequireAuth>
              }
            />

            {/* Approved Admin Portal */}
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminDashboardPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/verifications"
              element={
                <RequireAdmin>
                  <AdminVerificationsPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/master-data"
              element={
                <RequireAdmin>
                  <AdminMasterDataPage />
                </RequireAdmin>
              }
            />

            {/* Verified Doctor Routes (GP & Specialist) */}
            <Route
              path="/profile"
              element={
                <RequireVerifiedDoctor>
                  <ProfilePage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/doctors/:id"
              element={
                <RequireVerifiedDoctor>
                  <DoctorProfilePage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/feed"
              element={
                <RequireVerifiedDoctor>
                  <FeedPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/discussions"
              element={
                <RequireVerifiedDoctor>
                  <Navigate to="/feed" replace />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/discover"
              element={
                <RequireVerifiedDoctor>
                  <DoctorDiscoveryPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/consultations"
              element={
                <RequireVerifiedDoctor>
                  <ConsultationsPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/consultations/new"
              element={
                <RequireVerifiedDoctor>
                  <NewConsultationPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/consultations/:id"
              element={
                <RequireVerifiedDoctor>
                  <ConsultationCaseDetailsPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/messages"
              element={
                <RequireVerifiedDoctor>
                  <MessagesPage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/schedule"
              element={
                <RequireVerifiedDoctor>
                  <SchedulePage />
                </RequireVerifiedDoctor>
              }
            />
            <Route
              path="/notifications"
              element={
                <RequireVerifiedDoctor>
                  <NotificationsPage />
                </RequireVerifiedDoctor>
              }
            />

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}

export default App;

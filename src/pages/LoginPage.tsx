import { useState, type FormEvent } from 'react';
import { ArrowRight, LogOut, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import {
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import {
  formatAuthError,
  isEmailNotConfirmedError,
} from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';

/**
 * Liquid Glass Login page supporting verified doctors, pending accounts, and Admin reviewers.
 */
export function LoginPage() {
  const { messages } = useTranslation();
  const {
    session,
    user,
    profile,
    profileError,
    loading,
    isConfigured,
    signIn,
    signOut,
    refreshAuthState,
    resendConfirmationEmail,
  } = useAuth();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  if (session && loading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-gutter-md">
        <AmbientBackground />
        <div className="w-full max-w-md">
          <LoadingState message="Memuat profil akun..." />
        </div>
      </div>
    );
  }

  if (session && profile) {
    if (profile.role === 'ADMIN' && profile.verification_status === 'APPROVED') {
      return <Navigate to="/admin" replace />;
    }
    if (profile.verification_status === 'APPROVED') {
      const target = (location.state as { from?: string } | null)?.from || '/feed';
      return <Navigate to={target} replace />;
    }
    return <Navigate to="/verification-status" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setResendMessage(null);
    setNeedsEmailConfirm(false);

    if (!email.trim() || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
      if (isEmailNotConfirmedError(err)) {
        setNeedsEmailConfirm(true);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!email.trim()) return;
    setResending(true);
    setResendMessage(null);
    try {
      await resendConfirmationEmail(email);
      setResendMessage(messages.auth.resendEmailSuccess);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-gutter-md sm:p-gutter-lg">
      <AmbientBackground />

      <header className="max-w-md w-full mx-auto pt-3 flex items-center justify-between">
        <BrandMark to="/" />
        <Link
          to="/"
          className="px-3.5 py-1.5 rounded-xl glass-subtle font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
        >
          Beranda
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8 flex flex-col gap-gutter-md">
        {!isConfigured && (
          <ErrorState
            title={messages.auth.configWarningTitle}
            message={messages.auth.configWarningBody}
          />
        )}

        {session && !loading && !profile && (
          <ErrorState
            title="Sesi Aktif, Profil Belum Tersedia"
            message={
              profileError
                ? `Gagal membaca tabel profiles: ${profileError}`
                : `Akun (${user?.email ?? 'terautentikasi'}) berhasil masuk, tetapi baris profil belum ditemukan di tabel public.profiles.`
            }
            action={
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void refreshAuthState()}
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  Coba Muat Ulang
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void signOut()}
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  Keluar
                </Button>
              </div>
            }
          />
        )}

        <Card className="glass-surface-strong">
          <CardHeader className="flex flex-col gap-1.5">
            <CardTitle className="font-headline text-headline-md">
              {messages.auth.loginTitle}
            </CardTitle>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.auth.loginSubtitle}
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
              {errorMsg && (
                <ErrorState
                  message={errorMsg}
                  action={
                    needsEmailConfirm ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={resending}
                        onClick={handleResend}
                      >
                        <MailCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        {resending ? 'Mengirim...' : messages.auth.resendEmailButton}
                      </Button>
                    ) : undefined
                  }
                />
              )}

              {resendMessage && <SuccessBanner message={resendMessage} />}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className="font-label text-label-lg text-on-surface">
                  {messages.auth.emailLabel}
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={messages.auth.emailPlaceholder}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="font-label text-label-lg text-on-surface"
                  >
                    {messages.auth.passwordLabel}
                  </label>
                  <Link
                    to="/forgot-password"
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Lupa kata sandi?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={messages.auth.passwordPlaceholder}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting || !isConfigured}
                className="w-full mt-1"
              >
                <span>
                  {submitting ? messages.auth.loginLoading : messages.auth.loginButton}
                </span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </form>

            <div className="mt-gutter-lg pt-gutter-md border-t border-outline flex flex-col gap-3">
              <p className="font-body text-body-md text-on-surface-variant text-center">
                {messages.auth.noAccount}{' '}
                <Link to="/register" className="font-label text-primary hover:underline">
                  {messages.auth.goToRegister}
                </Link>
              </p>

              <div className="glass-subtle rounded-xl p-3 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-success shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <p className="font-label text-label-sm text-on-surface-variant">
                  Hanya dokter dengan verifikasi STR &amp; SIP yang disetujui Admin yang dapat
                  mengakses direktori dokter dan konsultasi klinis.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-md w-full mx-auto pb-4 text-center font-label text-label-sm text-on-surface-variant">
        SiKonsul · Kolaborasi Klinis Antarprofesional Kesehatan
      </footer>
    </div>
  );
}

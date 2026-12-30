import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, MailCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { ErrorState, SuccessBanner } from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatAuthError } from '@/features/auth/verificationService';
import { getSupabaseClient } from '@/lib/supabase';

/**
 * Forgot password page — sends a Supabase password-reset email.
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg('Email wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const client = getSupabaseClient();
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-screen flex flex-col justify-between p-gutter-md sm:p-gutter-lg">
      <AmbientBackground />

      <header className="max-w-md w-full mx-auto pt-3 flex items-center justify-between">
        <BrandMark to="/" />
        <Link
          to="/login"
          className="px-3.5 py-1.5 rounded-xl glass-subtle font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
        >
          Kembali Masuk
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8 flex flex-col gap-gutter-md">
        <Card className="glass-surface-strong">
          <CardHeader className="flex flex-col gap-2">
            <div className="w-12 h-12 rounded-2xl bg-primary-container text-primary flex items-center justify-center">
              <KeyRound className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <CardTitle className="font-headline text-headline-md">Lupa Kata Sandi</CardTitle>
            <p className="font-body text-body-md text-on-surface-variant">
              Masukkan email profesional yang terdaftar. Kami akan mengirimkan tautan untuk membuat
              kata sandi baru.
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-gutter-md">
            {sent ? (
              <div className="flex flex-col gap-gutter-md">
                <SuccessBanner message="Tautan reset kata sandi telah dikirim. Periksa kotak masuk atau folder spam email Anda." />
                <div className="glass-subtle rounded-xl p-4 flex items-start gap-3">
                  <MailCheck
                    className="w-5 h-5 text-success shrink-0 mt-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <p className="font-body text-body-md text-on-surface-variant">
                    Klik tautan di email untuk melanjutkan ke halaman reset kata sandi. Tautan
                    berlaku selama 1 jam.
                  </p>
                </div>
                <Button asChild variant="primary" className="w-full">
                  <Link to="/login">
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    Kembali ke Halaman Masuk
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
                {errorMsg && <ErrorState message={errorMsg} />}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="forgot-email" className="font-label text-label-lg text-on-surface">
                    Email Profesional
                  </label>
                  <Input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dokter@rumah-sakit.id"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? 'Mengirim tautan...' : 'Kirim Tautan Reset'}
                </Button>

                <p className="text-center font-body text-body-md text-on-surface-variant">
                  Ingat kata sandi?{' '}
                  <Link to="/login" className="font-label text-primary hover:underline">
                    Masuk di sini
                  </Link>
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </main>

      <footer className="max-w-md w-full mx-auto pb-4 text-center font-label text-label-sm text-on-surface-variant">
        SiKonsul · Kolaborasi Klinis Antarprofesional Kesehatan
      </footer>
    </div>
  );
}

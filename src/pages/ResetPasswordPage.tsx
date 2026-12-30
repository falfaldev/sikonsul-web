import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { ErrorState, SuccessBanner } from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatAuthError } from '@/features/auth/verificationService';
import { getSupabaseClient, supabase } from '@/lib/supabase';

/**
 * Reset password page — user lands here after clicking the email link.
 * Supabase sets a temporary session via the URL hash fragment (#access_token=...).
 */
export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    // Supabase sets the session from the URL hash when detectSessionInUrl is true.
    // Wait for the PASSWORD_RECOVERY event to confirm session is active.
    if (!supabase) {
      setSessionReady(true);
      return;
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setSessionReady(true);
      }
    });

    // Also check if there's already a session
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSessionReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirm) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const client = getSupabaseClient();
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => navigate('/login', { replace: true }), 3000);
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
      </header>

      <main className="max-w-md w-full mx-auto my-8">
        <Card className="glass-surface-strong">
          <CardHeader className="flex flex-col gap-2">
            <div className="w-12 h-12 rounded-2xl bg-primary-container text-primary flex items-center justify-center">
              <KeyRound className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <CardTitle className="font-headline text-headline-md">Buat Kata Sandi Baru</CardTitle>
            <p className="font-body text-body-md text-on-surface-variant">
              Masukkan kata sandi baru untuk akun SiKonsul Anda.
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-gutter-md">
            {success ? (
              <div className="flex flex-col gap-gutter-md">
                <SuccessBanner message="Kata sandi berhasil diperbarui. Anda akan diarahkan ke halaman masuk." />
                <div className="glass-subtle rounded-xl p-4 flex items-start gap-3">
                  <CheckCircle2
                    className="w-5 h-5 text-success shrink-0 mt-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <p className="font-body text-body-md text-on-surface-variant">
                    Gunakan kata sandi baru Anda untuk masuk ke SiKonsul.
                  </p>
                </div>
                <Button asChild variant="primary" className="w-full">
                  <Link to="/login">Masuk Sekarang</Link>
                </Button>
              </div>
            ) : !sessionReady ? (
              <div className="glass-subtle rounded-xl p-4 text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  Memverifikasi tautan reset kata sandi...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
                {errorMsg && <ErrorState message={errorMsg} />}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="new-password" className="font-label text-label-lg text-on-surface">
                    Kata Sandi Baru
                  </label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="confirm-password"
                    className="font-label text-label-lg text-on-surface"
                  >
                    Konfirmasi Kata Sandi
                  </label>
                  <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting}
                  className="w-full"
                >
                  {submitting ? 'Memperbarui...' : 'Simpan Kata Sandi Baru'}
                </Button>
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

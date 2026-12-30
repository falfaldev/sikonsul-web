import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Clock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import {
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import {
  formatAuthError,
  uploadAndSubmitVerification,
  validateVerificationFile,
} from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';

/**
 * Liquid Glass gate page for doctors whose accounts are PENDING, REJECTED, or SUSPENDED.
 */
export function VerificationStatusPage() {
  const { messages } = useTranslation();
  const {
    user,
    profile,
    profileError,
    latestVerification,
    loading,
    signOut,
    refreshAuthState,
  } = useAuth();

  const [strNumber, setStrNumber] = useState(latestVerification?.str_number ?? '');
  const [sipNumber, setSipNumber] = useState(latestVerification?.sip_number ?? '');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [strFile, setStrFile] = useState<File | null>(null);
  const [sipFile, setSipFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-gutter-md">
        <AmbientBackground />
        <div className="max-w-md w-full">
          <LoadingState message="Memuat status verifikasi..." />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (profile?.role === 'ADMIN' && profile.verification_status === 'APPROVED') {
    return <Navigate to="/admin" replace />;
  }

  if (profile?.verification_status === 'APPROVED') {
    return <Navigate to="/feed" replace />;
  }

  const needsDocumentUpload =
    profile?.verification_status === 'REJECTED' ||
    (profile?.verification_status === 'PENDING' && !latestVerification);

  const isPendingReview =
    profile?.verification_status === 'PENDING' && latestVerification?.status === 'PENDING';

  async function handleRefresh() {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      await refreshAuthState();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setRefreshing(false);
    }
  }

  async function handleUploadSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!strNumber.trim() || !sipNumber.trim()) {
      setErrorMsg('Nomor STR dan Nomor SIP wajib diisi.');
      return;
    }

    const strErr = validateVerificationFile(strFile, 'STR');
    if (strErr) {
      setErrorMsg(strErr);
      return;
    }
    const sipErr = validateVerificationFile(sipFile, 'SIP');
    if (sipErr) {
      setErrorMsg(sipErr);
      return;
    }

    if (!strFile || !sipFile) return;

    setSubmitting(true);
    try {
      await uploadAndSubmitVerification({
        userId: user.id,
        strNumber,
        sipNumber,
        strFile,
        sipFile,
        additionalNotes,
      });
      await refreshAuthState();
      setSuccessMsg(messages.verification.submitDocsSuccess);
      setStrFile(null);
      setSipFile(null);
      setAdditionalNotes('');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const displayName = profile
    ? `${profile.title_prefix} ${profile.full_name}${profile.title_suffix ? `, ${profile.title_suffix}` : ''}`
    : user.email ?? 'Dokter';

  return (
    <div className="relative min-h-screen py-gutter-lg px-gutter-md sm:px-gutter-lg">
      <AmbientBackground />

      <div className="max-w-2xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-4">
          <BrandMark to="/" />
          <Button type="button" variant="secondary" size="sm" onClick={() => void signOut()}>
            <LogOut className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            {messages.nav.logout}
          </Button>
        </header>

        <Card className="glass-surface-strong">
          <CardHeader className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge
                variant={
                  profile?.verification_status === 'REJECTED' ||
                  profile?.verification_status === 'SUSPENDED'
                    ? 'coral'
                    : 'lavender'
                }
              >
                {profile
                  ? messages.verificationStatus[profile.verification_status]
                  : messages.verificationStatus.PENDING}
              </Badge>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={refreshing}
                onClick={handleRefresh}
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                Segarkan Status
              </Button>
            </div>

            <CardTitle className="font-headline text-headline-md">
              {messages.verification.pageTitle}
            </CardTitle>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.verification.pageSubtitle}
            </p>
          </CardHeader>

          <CardContent className="flex flex-col gap-gutter-md">
            <div className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-2">
              <p className="font-title text-title-md text-on-surface">{displayName}</p>
              <div className="flex flex-wrap items-center gap-2">
                {profile && <Badge variant="neutral">{messages.roles[profile.role]}</Badge>}
                {profile?.specialty && (
                  <SpecialtyTag
                    label={profile.specialty.name}
                    accent={profile.specialty.accent_color}
                  />
                )}
                {profile?.facility && (
                  <span className="font-body text-body-md text-on-surface-variant">
                    {profile.facility.name} · {profile.facility.city}
                  </span>
                )}
              </div>
            </div>

            {successMsg && <SuccessBanner message={successMsg} />}
            {profileError && <ErrorState title="Gagal Memuat Profil" message={profileError} />}
            {!profile && !profileError && (
              <ErrorState
                title="Data Profil Tidak Ditemukan"
                message={`Akun (${user.email ?? user.id}) berhasil login, tetapi belum memiliki baris di tabel public.profiles.`}
              />
            )}
            {errorMsg && <ErrorState message={errorMsg} />}

            {isPendingReview && (
              <div className="bg-primary-container/90 text-on-primary-container rounded-xl p-gutter-md flex items-start gap-3">
                <Clock className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <p className="font-label text-label-lg">{messages.verification.pendingTitle}</p>
                  <p className="font-body text-body-md">{messages.verification.pendingDesc}</p>
                  <p className="font-mono text-mono-sm pt-1">
                    STR: {latestVerification.str_number} · SIP: {latestVerification.sip_number}
                  </p>
                </div>
              </div>
            )}

            {profile?.verification_status === 'REJECTED' && (
              <div className="bg-coral-container/90 text-on-coral-container rounded-xl p-gutter-md flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <p className="font-label text-label-lg">{messages.verification.rejectedTitle}</p>
                  <p className="font-body text-body-md">{messages.verification.rejectedDesc}</p>
                  {latestVerification?.review_notes && (
                    <p className="font-label text-label-sm pt-1">
                      Catatan Admin: {latestVerification.review_notes}
                    </p>
                  )}
                </div>
              </div>
            )}

            {profile?.verification_status === 'SUSPENDED' && (
              <ErrorState
                title={messages.verification.suspendedTitle}
                message={messages.verification.suspendedDesc}
              />
            )}

            {needsDocumentUpload && (
              <form
                onSubmit={handleUploadSubmit}
                className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-md"
              >
                <div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {profile?.verification_status === 'REJECTED'
                      ? 'Kirim Ulang Dokumen STR & SIP'
                      : messages.verification.needsUploadTitle}
                  </h3>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {messages.verification.needsUploadDesc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="verif-str" className="font-label text-label-lg text-on-surface">
                      {messages.auth.strNumberLabel}
                    </label>
                    <Input
                      id="verif-str"
                      required
                      value={strNumber}
                      onChange={(e) => setStrNumber(e.target.value)}
                      placeholder="Nomor STR aktif"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="verif-sip" className="font-label text-label-lg text-on-surface">
                      {messages.auth.sipNumberLabel}
                    </label>
                    <Input
                      id="verif-sip"
                      required
                      value={sipNumber}
                      onChange={(e) => setSipNumber(e.target.value)}
                      placeholder="Nomor SIP aktif"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="verif-str-file" className="font-label text-label-sm text-on-surface">
                      {messages.auth.strDocLabel}
                    </label>
                    <label
                      htmlFor="verif-str-file"
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant"
                    >
                      <Upload className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">
                        {strFile ? strFile.name : 'Pilih file STR...'}
                      </span>
                    </label>
                    <input
                      id="verif-str-file"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="sr-only"
                      onChange={(e) => setStrFile(e.target.files?.[0] ?? null)}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="verif-sip-file" className="font-label text-label-sm text-on-surface">
                      {messages.auth.sipDocLabel}
                    </label>
                    <label
                      htmlFor="verif-sip-file"
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant"
                    >
                      <Upload className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">
                        {sipFile ? sipFile.name : 'Pilih file SIP...'}
                      </span>
                    </label>
                    <input
                      id="verif-sip-file"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      className="sr-only"
                      onChange={(e) => setSipFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="verif-notes" className="font-label text-label-sm text-on-surface">
                    Catatan Tambahan (Opsional)
                  </label>
                  <Textarea
                    id="verif-notes"
                    rows={2}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Keterangan tambahan terkait STR/SIP atau fasilitas praktik..."
                  />
                </div>

                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  {submitting
                    ? messages.verification.submitDocsLoading
                    : messages.verification.submitDocsButton}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Info, MailCheck, ShieldCheck, Upload } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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
import { Select } from '@/components/ui/select';
import { useAuth } from '@/features/auth/auth-context';
import {
  fetchReferenceData,
  formatAuthError,
  uploadAndSubmitVerification,
  validateVerificationFile,
} from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';
import type { AccountRole, Facility, Specialty } from '@/types/database';

type DoctorRoleOption = Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'>;

/**
 * Liquid Glass Doctor registration page supporting Confirm Email ON and OFF flows.
 */
export function RegisterPage() {
  const { messages } = useTranslation();
  const navigate = useNavigate();
  const { session, profile, isConfigured, signUp, resendConfirmationEmail, refreshAuthState } =
    useAuth();

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [refLoading, setRefLoading] = useState(true);
  const [refError, setRefError] = useState<string | null>(null);

  const [role, setRole] = useState<DoctorRoleOption>('GENERAL_PRACTITIONER');
  const [fullName, setFullName] = useState('');
  const [titlePrefix, setTitlePrefix] = useState('dr.');
  const [titleSuffix, setTitleSuffix] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [specialtyId, setSpecialtyId] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [strNumber, setStrNumber] = useState('');
  const [sipNumber, setSipNumber] = useState('');
  const [strFile, setStrFile] = useState<File | null>(null);
  const [sipFile, setSipFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [awaitingEmailFor, setAwaitingEmailFor] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured) {
      setRefLoading(false);
      return;
    }

    let active = true;
    setRefLoading(true);
    fetchReferenceData()
      .then((data) => {
        if (!active) return;
        setSpecialties(data.specialties);
        setFacilities(data.facilities);

        const defaultGp = data.specialties.find((s) => s.category === 'GENERAL');
        if (defaultGp) {
          setSpecialtyId(defaultGp.id);
        } else if (data.specialties[0]) {
          setSpecialtyId(data.specialties[0].id);
        }
        if (data.facilities[0]) {
          setFacilityId(data.facilities[0].id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setRefError(formatAuthError(err));
      })
      .finally(() => {
        if (active) setRefLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isConfigured]);

  const filteredSpecialties = useMemo(() => {
    if (role === 'GENERAL_PRACTITIONER') {
      const general = specialties.filter((s) => s.category === 'GENERAL');
      return general.length > 0 ? general : specialties;
    }
    const specialistList = specialties.filter((s) => s.category !== 'GENERAL');
    return specialistList.length > 0 ? specialistList : specialties;
  }, [role, specialties]);

  useEffect(() => {
    if (filteredSpecialties.length === 0) return;
    const stillValid = filteredSpecialties.some((s) => s.id === specialtyId);
    if (!stillValid) {
      setSpecialtyId(filteredSpecialties[0].id);
    }
  }, [filteredSpecialties, specialtyId]);

  if (session && profile && !submitting) {
    if (profile.verification_status === 'APPROVED') {
      return <Navigate to={profile.role === 'ADMIN' ? '/admin' : '/feed'} replace />;
    }
    return <Navigate to="/verification-status" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setFormError('Nama lengkap, email, dan kata sandi (minimal 6 karakter) wajib diisi.');
      return;
    }

    if (!specialtyId || !facilityId) {
      setFormError('Pilih spesialisasi/kompetensi dan fasilitas kesehatan utama.');
      return;
    }

    if (!strNumber.trim() || !sipNumber.trim()) {
      setFormError('Nomor STR dan Nomor SIP wajib diisi.');
      return;
    }

    const strValidation = validateVerificationFile(strFile, 'STR');
    if (strValidation) {
      setFormError(strValidation);
      return;
    }
    const sipValidation = validateVerificationFile(sipFile, 'SIP');
    if (sipValidation) {
      setFormError(sipValidation);
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp({
        email,
        password,
        fullName,
        titlePrefix,
        titleSuffix,
        role,
        specialtyId,
        primaryFacilityId: facilityId,
      });

      if (result.requiresEmailConfirmation || !result.session || !result.user) {
        setAwaitingEmailFor(email.trim());
        return;
      }

      if (strFile && sipFile) {
        await uploadAndSubmitVerification({
          userId: result.user.id,
          strNumber,
          sipNumber,
          strFile,
          sipFile,
        });
        await refreshAuthState();
      }

      navigate('/verification-status', { replace: true });
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendEmail() {
    if (!awaitingEmailFor) return;
    setResending(true);
    setResendSuccess(null);
    setFormError(null);
    try {
      await resendConfirmationEmail(awaitingEmailFor);
      setResendSuccess(messages.auth.resendEmailSuccess);
    } catch (err) {
      setFormError(formatAuthError(err));
    } finally {
      setResending(false);
    }
  }

  if (awaitingEmailFor) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-gutter-md">
        <AmbientBackground />
        <Card className="glass-surface-strong max-w-lg w-full">
          <CardHeader className="flex flex-col gap-2">
            <div className="w-12 h-12 rounded-2xl bg-primary-container text-primary flex items-center justify-center">
              <MailCheck className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <CardTitle className="font-headline text-headline-md">
              {messages.auth.confirmEmailTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-gutter-md">
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.auth.confirmEmailBody}
            </p>
            <div className="glass-subtle rounded-xl px-gutter-md py-3">
              <p className="font-label text-label-sm text-on-surface-variant">Email terdaftar</p>
              <p className="font-title text-title-md text-on-surface">{awaitingEmailFor}</p>
            </div>
            <div className="bg-mint-container/90 text-on-mint-container rounded-xl p-3 flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
              <p className="font-label text-label-sm">
                Catatan: Karena konfirmasi email aktif, dokumen STR &amp; SIP diunggah setelah Anda
                menekan tautan konfirmasi dan masuk melalui halaman Login.
              </p>
            </div>

            {formError && <ErrorState message={formError} />}
            {resendSuccess && <SuccessBanner message={resendSuccess} />}

            <div className="flex flex-wrap items-center gap-gutter-sm pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={resending}
                onClick={handleResendEmail}
              >
                {resending ? 'Mengirim ulang...' : messages.auth.resendEmailButton}
              </Button>
              <Button asChild variant="primary">
                <Link to="/login">Ke Halaman Masuk</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen py-gutter-lg px-gutter-md sm:px-gutter-lg">
      <AmbientBackground />

      <div className="max-w-2xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between">
          <BrandMark to="/" />
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl glass-subtle font-label text-label-sm text-primary hover:bg-white transition-colors"
          >
            {messages.auth.goToLogin}
          </Link>
        </header>

        {!isConfigured && (
          <ErrorState
            title={messages.auth.configWarningTitle}
            message={messages.auth.configWarningBody}
          />
        )}

        <Card className="glass-surface-strong">
          <CardHeader className="flex flex-col gap-1.5">
            <CardTitle className="font-headline text-headline-md">
              {messages.auth.registerTitle}
            </CardTitle>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.auth.registerSubtitle}
            </p>
          </CardHeader>

          <CardContent>
            {refLoading ? (
              <LoadingState message="Memuat daftar spesialisasi dan fasilitas kesehatan..." />
            ) : refError ? (
              <ErrorState title="Gagal Memuat Data Referensi" message={refError} />
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
                {formError && <ErrorState message={formError} />}

                {/* Doctor Role Selection */}
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-lg text-on-surface">
                    {messages.auth.roleLabel}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => setRole('GENERAL_PRACTITIONER')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        role === 'GENERAL_PRACTITIONER'
                          ? 'bg-primary text-on-primary border-primary shadow-glass-btn'
                          : 'glass-subtle text-on-surface hover:bg-white/80'
                      }`}
                    >
                      <p className="font-label text-label-lg">Dokter Umum</p>
                      <p className="font-body text-body-md opacity-85">
                        Dapat mengirim dan menerima konsultasi klinis.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('SPECIALIST')}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        role === 'SPECIALIST'
                          ? 'bg-primary text-on-primary border-primary shadow-glass-btn'
                          : 'glass-subtle text-on-surface hover:bg-white/80'
                      }`}
                    >
                      <p className="font-label text-label-lg">Dokter Spesialis / Subspesialis</p>
                      <p className="font-body text-body-md opacity-85">
                        Kolaborasi lintas spesialisasi dan kasus multidisiplin.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Name & Titles */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm">
                  <div className="sm:col-span-3 flex flex-col gap-1.5">
                    <label htmlFor="title-prefix" className="font-label text-label-lg text-on-surface">
                      {messages.auth.titlePrefixLabel}
                    </label>
                    <Input
                      id="title-prefix"
                      value={titlePrefix}
                      onChange={(e) => setTitlePrefix(e.target.value)}
                      placeholder="dr."
                    />
                  </div>
                  <div className="sm:col-span-5 flex flex-col gap-1.5">
                    <label htmlFor="full-name" className="font-label text-label-lg text-on-surface">
                      {messages.auth.fullNameLabel}
                    </label>
                    <Input
                      id="full-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={messages.auth.fullNamePlaceholder}
                    />
                  </div>
                  <div className="sm:col-span-4 flex flex-col gap-1.5">
                    <label htmlFor="title-suffix" className="font-label text-label-lg text-on-surface">
                      {messages.auth.titleSuffixLabel}
                    </label>
                    <Input
                      id="title-suffix"
                      value={titleSuffix}
                      onChange={(e) => setTitleSuffix(e.target.value)}
                      placeholder={role === 'GENERAL_PRACTITIONER' ? 'Opsional' : 'Sp.PD / Sp.JP'}
                    />
                  </div>
                </div>

                {/* Email & Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-email" className="font-label text-label-lg text-on-surface">
                      {messages.auth.emailLabel}
                    </label>
                    <Input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={messages.auth.emailPlaceholder}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="reg-password" className="font-label text-label-lg text-on-surface">
                      {messages.auth.passwordLabel}
                    </label>
                    <Input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                    />
                  </div>
                </div>

                {/* Specialty & Primary Facility */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="specialty-select" className="font-label text-label-lg text-on-surface">
                      {messages.auth.specialtyLabel}
                    </label>
                    <Select
                      id="specialty-select"
                      value={specialtyId}
                      onChange={(e) => setSpecialtyId(e.target.value)}
                    >
                      {filteredSpecialties.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="facility-select" className="font-label text-label-lg text-on-surface">
                      {messages.auth.facilityLabel}
                    </label>
                    <Select
                      id="facility-select"
                      value={facilityId}
                      onChange={(e) => setFacilityId(e.target.value)}
                    >
                      {facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} — {f.city}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="glass-subtle rounded-xl px-3.5 py-2.5 flex items-start gap-2">
                  <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  <p className="font-label text-label-sm text-on-surface-variant">
                    {messages.auth.facilitySampleNotice}
                  </p>
                </div>

                {/* STR & SIP Credentials */}
                <div className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-sm">
                  <h3 className="font-title text-title-md text-on-surface">
                    Kredensial Profesi (STR &amp; SIP)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="str-number" className="font-label text-label-lg text-on-surface">
                        {messages.auth.strNumberLabel}
                      </label>
                      <Input
                        id="str-number"
                        required
                        value={strNumber}
                        onChange={(e) => setStrNumber(e.target.value)}
                        placeholder="Contoh: 31.1.1.100.1.24.000123"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="sip-number" className="font-label text-label-lg text-on-surface">
                        {messages.auth.sipNumberLabel}
                      </label>
                      <Input
                        id="sip-number"
                        required
                        value={sipNumber}
                        onChange={(e) => setSipNumber(e.target.value)}
                        placeholder="Contoh: 503/SIP-D/2025/045"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="str-file" className="font-label text-label-sm text-on-surface">
                        {messages.auth.strDocLabel}
                      </label>
                      <label
                        htmlFor="str-file"
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant"
                      >
                        <Upload className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="truncate">
                          {strFile ? strFile.name : 'Pilih file STR...'}
                        </span>
                      </label>
                      <input
                        id="str-file"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="sr-only"
                        onChange={(e) => setStrFile(e.target.files?.[0] ?? null)}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="sip-file" className="font-label text-label-sm text-on-surface">
                        {messages.auth.sipDocLabel}
                      </label>
                      <label
                        htmlFor="sip-file"
                        className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant"
                      >
                        <Upload className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="truncate">
                          {sipFile ? sipFile.name : 'Pilih file SIP...'}
                        </span>
                      </label>
                      <input
                        id="sip-file"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        className="sr-only"
                        onChange={(e) => setSipFile(e.target.files?.[0] ?? null)}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-primary-container/90 text-on-primary-container rounded-xl p-3 flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                  <p className="font-label text-label-sm">
                    Pendaftaran tidak otomatis memverifikasi akun. Dokumen disimpan di ruang privat
                    dan akan diperiksa oleh Admin SiKonsul.
                  </p>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting || !isConfigured}
                  className="w-full"
                >
                  {submitting ? messages.auth.registerLoading : messages.auth.registerButton}
                </Button>

                <p className="text-center font-body text-body-md text-on-surface-variant text-pretty">
                  Dengan mendaftar, Anda menyetujui{' '}
                  <Link to="/terms-of-service" target="_blank" className="text-primary hover:underline">
                    Syarat &amp; Ketentuan
                  </Link>{' '}
                  dan{' '}
                  <Link to="/privacy-policy" target="_blank" className="text-primary hover:underline">
                    Kebijakan Privasi
                  </Link>{' '}
                  SiKonsul.
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

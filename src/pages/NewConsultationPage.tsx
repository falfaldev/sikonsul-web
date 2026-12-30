import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Lock, Search, Send, Save } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import {
  ErrorState,
  LoadingState,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  createConsultationCase,
  fetchVerifiedRecipientCandidates,
} from '@/features/consultations/consultationService';
import { useTranslation } from '@/i18n/context';
import type { VerifiedDoctorDirectoryItem } from '@/types/database';

/**
 * Form page for creating a new clinical consultation request (DRAFT or SUBMITTED)
 * to one or more verified doctors (General Practitioners or Specialists).
 */
export function NewConsultationPage() {
  const { messages } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedDoctorId = searchParams.get('doctorId');

  const [candidates, setCandidates] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [doctorSearch, setDoctorSearch] = useState('');
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>(
    preselectedDoctorId ? [preselectedDoctorId] : [],
  );

  const [title, setTitle] = useState('');
  const [clinicalSummary, setClinicalSummary] = useState('');
  const [consultationQuestion, setConsultationQuestion] = useState('');
  const [demographics, setDemographics] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [renalEgfr, setRenalEgfr] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setLoading(true);
    fetchVerifiedRecipientCandidates(user.id)
      .then((list) => {
        if (!active) return;
        setCandidates(list);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(formatAuthError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const filteredCandidates = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter((d) => {
      const text = `${d.title_prefix} ${d.full_name} ${d.title_suffix ?? ''} ${d.specialty_name ?? ''} ${d.facility_name ?? ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [candidates, doctorSearch]);

  function toggleRecipient(id: string) {
    setSelectedRecipientIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: FormEvent, submitNow: boolean) {
    e.preventDefault();
    setErrorMsg(null);

    if (selectedRecipientIds.length === 0) {
      setErrorMsg('Pilih minimal satu dokter penerima konsultasi.');
      return;
    }
    if (!title.trim() || !clinicalSummary.trim() || !consultationQuestion.trim()) {
      setErrorMsg('Judul kasus, ringkasan klinis, dan pertanyaan konsultasi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const caseId = await createConsultationCase({
        title,
        clinicalSummary,
        consultationQuestion,
        syntheticVitals: {
          demographics: demographics.trim() || undefined,
          blood_pressure: bloodPressure.trim() || undefined,
          heart_rate: heartRate.trim() || undefined,
          renal_egfr: renalEgfr.trim() || undefined,
        },
        recipientIds: selectedRecipientIds,
        submitNow,
      });
      navigate(`/consultations/${caseId}`, { replace: true });
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell mobileTitle={messages.consultations.newButton}>
      <div className="max-w-4xl mx-auto flex flex-col gap-gutter-lg">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/consultations">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali ke Daftar Konsultasi
            </Link>
          </Button>
        </div>

        <div
          role="note"
          className="bg-mint-container/90 border border-mint/40 text-on-mint-container rounded-2xl px-gutter-md py-3 flex items-center gap-gutter-sm backdrop-blur-md shadow-sm"
        >
          <Lock className="w-4 h-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-label text-label-sm">
            {messages.consultations.isolationNotice}
          </p>
        </div>

        <header className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
            {messages.consultations.newButton}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Pilih satu atau lebih dokter terverifikasi, lalu lengkapi ringkasan kasus dan pertanyaan klinis.
          </p>
        </header>

        {errorMsg && <ErrorState message={errorMsg} />}

        <form onSubmit={(e) => void handleSubmit(e, true)} className="flex flex-col gap-gutter-lg">
          {/* Recipient Doctor Selector */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="font-headline text-headline-sm">
                  1. Pilih Dokter Penerima ({selectedRecipientIds.length} dipilih)
                </CardTitle>
                <p className="font-body text-body-md text-on-surface-variant">
                  Pilih lebih dari satu dokter untuk konsultasi multidisiplin.
                </p>
              </div>
              {selectedRecipientIds.length > 1 && (
                <Badge variant="lavender">Mode Multidisiplin</Badge>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-gutter-sm">
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 absolute left-3 text-on-surface-variant pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  className="pl-9"
                  value={doctorSearch}
                  onChange={(e) => setDoctorSearch(e.target.value)}
                  placeholder="Cari dokter berdasarkan nama, spesialisasi, atau fasilitas..."
                />
              </div>

              {loading ? (
                <LoadingState message="Memuat daftar dokter terverifikasi..." />
              ) : filteredCandidates.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant py-3">
                  Tidak ada dokter terverifikasi lain yang sesuai.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm max-h-72 overflow-y-auto pr-1">
                  {filteredCandidates.map((doc) => {
                    const selected = selectedRecipientIds.includes(doc.id);
                    const name = `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => toggleRecipient(doc.id)}
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                          selected
                            ? 'bg-primary text-on-primary border-primary shadow-glass-btn'
                            : 'glass-subtle text-on-surface hover:bg-white/85'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <DoctorAvatar
                            src={doc.avatar_url}
                            name={name}
                            size="sm"
                            isOnline={doc.is_available_for_consult}
                          />
                          <div className="min-w-0">
                            <p className="font-label text-label-lg truncate">{name}</p>
                            <div className="flex flex-wrap items-center gap-1">
                              {doc.specialty_name && (
                                <SpecialtyTag
                                  label={doc.specialty_name}
                                  accent={doc.specialty_accent ?? 'primary'}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                        {selected && (
                          <span className="w-6 h-6 rounded-full bg-white text-primary flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Clinical Case Details */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-headline-sm">
                2. Ringkasan Klinis (Data Sintetis) &amp; Pertanyaan Konsultasi
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="case-title" className="font-label text-label-lg text-on-surface">
                  Judul Kasus Klinis
                </label>
                <Input
                  id="case-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Fibrilasi Atrium Refrakter dengan PGK Stadium 3b (Data Sintetis)"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <label htmlFor="vit-demo" className="font-label text-label-sm text-on-surface-variant">
                    Demografi
                  </label>
                  <Input
                    id="vit-demo"
                    value={demographics}
                    onChange={(e) => setDemographics(e.target.value)}
                    placeholder="Laki-laki, 54 th"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="vit-bp" className="font-label text-label-sm text-on-surface-variant">
                    Tekanan Darah
                  </label>
                  <Input
                    id="vit-bp"
                    value={bloodPressure}
                    onChange={(e) => setBloodPressure(e.target.value)}
                    placeholder="148/92 mmHg"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="vit-hr" className="font-label text-label-sm text-on-surface-variant">
                    Laju Nadi
                  </label>
                  <Input
                    id="vit-hr"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    placeholder="118 x/mnt"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="vit-egfr" className="font-label text-label-sm text-on-surface-variant">
                    Fungsi Ginjal (eGFR)
                  </label>
                  <Input
                    id="vit-egfr"
                    value={renalEgfr}
                    onChange={(e) => setRenalEgfr(e.target.value)}
                    placeholder="42 mL/min"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="case-summary" className="font-label text-label-lg text-on-surface">
                  Ringkasan Klinis
                </label>
                <Textarea
                  id="case-summary"
                  rows={4}
                  required
                  value={clinicalSummary}
                  onChange={(e) => setClinicalSummary(e.target.value)}
                  placeholder="Tuliskan anamnesis, pemeriksaan fisik, hasil penunjang, dan terapi berjalan menggunakan data sintetis tanpa identitas pasien..."
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="case-question" className="font-label text-label-lg text-on-surface">
                  Pertanyaan Konsultasi
                </label>
                <Textarea
                  id="case-question"
                  rows={3}
                  required
                  value={consultationQuestion}
                  onChange={(e) => setConsultationQuestion(e.target.value)}
                  placeholder="Tuliskan pertanyaan spesifik yang ingin dikonsultasikan..."
                />
              </div>

              <div className="flex flex-wrap justify-end gap-gutter-sm pt-2 border-t border-outline">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={(e) => void handleSubmit(e, false)}
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  Simpan sebagai Draft
                </Button>
                <Button type="submit" variant="primary" disabled={submitting}>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {submitting ? 'Mengirim...' : 'Kirim Permintaan Konsultasi'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </AppShell>
  );
}

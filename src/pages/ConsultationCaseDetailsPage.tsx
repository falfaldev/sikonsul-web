import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck,
  Lock,
  Play,
  RotateCcw,
  Send,
  UserX,
  Video,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import { CaseAttachmentsCard } from '@/features/consultations/CaseAttachmentsCard';
import { CaseChatCard } from '@/features/consultations/CaseChatCard';
import { CaseInvitePanel } from '@/features/consultations/CaseInvitePanel';
import { JitsiRoomModal } from '@/features/video/JitsiRoomModal';
import {
  fetchJitsiBaseUrl,
  fetchVideoMeetings,
  scheduleVideoMeeting,
} from '@/features/video/videoService';
import {
  addConsultationRecommendation,
  cancelConsultationCase,
  completeConsultationCase,
  fetchConsultationDetail,
  markContributionCompleted,
  respondToConsultationRequest,
  startConsultationDiscussion,
  updateAndResubmitConsultation,
  withdrawPendingParticipant,
} from '@/features/consultations/consultationService';
import { useTranslation } from '@/i18n/context';
import { getConsultationBadgeVariant } from '@/features/consultations/consultationBadges';
import { cn } from '@/lib/utils';
import type {
  ConsultationCase,
  ConsultationEvent,
  ConsultationParticipant,
  ConsultationRecommendation,
  ConsultationStatus,
  VideoMeeting,
} from '@/types/database';

const LIFECYCLE_STEPS: Array<{ status: ConsultationStatus; label: string }> = [
  { status: 'DRAFT', label: '1. Draft' },
  { status: 'SUBMITTED', label: '2. Diajukan' },
  { status: 'ACCEPTED', label: '3. Diterima' },
  { status: 'IN_PROGRESS', label: '4. Berlangsung' },
  { status: 'COMPLETED', label: '5. Selesai' },
];

/**
 * Stitch-aligned Private Clinical Consultation Case Details workspace.
 */
export function ConsultationCaseDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { messages } = useTranslation();
  const { user, profile } = useAuth();

  const [consultation, setConsultation] = useState<ConsultationCase | null>(null);
  const [participants, setParticipants] = useState<ConsultationParticipant[]>([]);
  const [recommendations, setRecommendations] = useState<ConsultationRecommendation[]>([]);
  const [events, setEvents] = useState<ConsultationEvent[]>([]);
  const [caseMeetings, setCaseMeetings] = useState<VideoMeeting[]>([]);
  const [jitsiBaseUrl, setJitsiBaseUrl] = useState('https://meet.jit.si');
  const [activeVideoRoom, setActiveVideoRoom] = useState<VideoMeeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Recipient response state (for RETURNED / REJECTED reason)
  const [responseReason, setResponseReason] = useState('');
  const [showReturnBox, setShowReturnBox] = useState(false);

  // Draft / Returned edit form state
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editQuestion, setEditQuestion] = useState('');
  const [editDemographics, setEditDemographics] = useState('');
  const [editBp, setEditBp] = useState('');
  const [editHr, setEditHr] = useState('');
  const [editEgfr, setEditEgfr] = useState('');

  // Recommendation form
  const [recText, setRecText] = useState('');
  const [markDoneWithRec, setMarkDoneWithRec] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const loadCase = useCallback(async () => {
    if (!id) return;
    setErrorMsg(null);
    try {
      const [detail, meetingList, baseUrl] = await Promise.all([
        fetchConsultationDetail(id),
        fetchVideoMeetings(id).catch(() => [] as VideoMeeting[]),
        fetchJitsiBaseUrl().catch(() => 'https://meet.jit.si'),
      ]);
      setConsultation(detail.consultation);
      setParticipants(detail.participants);
      setRecommendations(detail.recommendations);
      setEvents(detail.events);
      setCaseMeetings(meetingList);
      setJitsiBaseUrl(baseUrl);

      if (detail.consultation) {
        setEditTitle(detail.consultation.title);
        setEditSummary(detail.consultation.clinical_summary);
        setEditQuestion(detail.consultation.consultation_question);
        setEditDemographics(detail.consultation.synthetic_vitals?.demographics ?? '');
        setEditBp(detail.consultation.synthetic_vitals?.blood_pressure ?? '');
        setEditHr(detail.consultation.synthetic_vitals?.heart_rate ?? '');
        setEditEgfr(detail.consultation.synthetic_vitals?.renal_egfr ?? '');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    void loadCase();
  }, [loadCase]);

  const myParticipant = participants.find((p) => p.doctor_id === user?.id);
  const isInitiator = consultation?.initiator_id === user?.id;
  const isPendingRecipient =
    myParticipant &&
    myParticipant.participant_role !== 'INITIATOR' &&
    myParticipant.participation_status === 'PENDING';
  const isAcceptedRecipient =
    myParticipant &&
    myParticipant.participant_role !== 'INITIATOR' &&
    myParticipant.participation_status === 'ACCEPTED';

  const isRoomActive =
    consultation &&
    ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(consultation.status) &&
    myParticipant?.participation_status === 'ACCEPTED';

  async function handleRespond(decision: 'ACCEPTED' | 'REJECTED' | 'RETURNED') {
    if (!id) return;
    if (decision === 'RETURNED' && !responseReason.trim()) {
      setErrorMsg('Alasan pengembalian wajib diisi agar pengirim dapat melengkapi kasus.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await respondToConsultationRequest({
        consultationId: id,
        decision,
        reason: responseReason,
      });
      setShowReturnBox(false);
      setResponseReason('');
      setSuccessMsg(
        decision === 'ACCEPTED'
          ? 'Permintaan konsultasi disetujui. Ruang konsultasi klinis kini aktif.'
          : decision === 'RETURNED'
            ? 'Kasus dikembalikan kepada pengirim untuk dilengkapi.'
            : 'Permintaan konsultasi ditolak.',
      );
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleStartDiscussion() {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await startConsultationDiscussion(id);
      setSuccessMsg('Konsultasi masuk tahap sedang berlangsung (IN_PROGRESS).');
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleResubmit(submitNow: boolean) {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateAndResubmitConsultation({
        consultationId: id,
        title: editTitle,
        clinicalSummary: editSummary,
        consultationQuestion: editQuestion,
        syntheticVitals: {
          demographics: editDemographics.trim() || undefined,
          blood_pressure: editBp.trim() || undefined,
          heart_rate: editHr.trim() || undefined,
          renal_egfr: editEgfr.trim() || undefined,
        },
        submitNow,
      });
      setSuccessMsg(
        submitNow
          ? 'Kasus berhasil diperbarui dan dikirim ulang.'
          : 'Perubahan draft berhasil disimpan.',
      );
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRecommendation(e: FormEvent) {
    e.preventDefault();
    if (!id || !recText.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await addConsultationRecommendation({
        consultationId: id,
        recommendationText: recText,
        markContributionDone: markDoneWithRec,
      });
      setRecText('');
      setMarkDoneWithRec(false);
      setSuccessMsg('Rekomendasi klinis berhasil didokumentasikan.');
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleContribution(completed: boolean) {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await markContributionCompleted(id, completed);
      setSuccessMsg(
        completed
          ? 'Kontribusi Anda ditandai selesai.'
          : 'Status kontribusi Anda dibuka kembali.',
      );
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdrawPending(doctorId: string) {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await withdrawPendingParticipant(id, doctorId);
      setSuccessMsg('Undangan dokter penerima berstatus menunggu berhasil ditarik.');
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteCase() {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await completeConsultationCase(id);
      setSuccessMsg('Kasus konsultasi telah selesai dan ditutup.');
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelCase() {
    if (!id) return;
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await cancelConsultationCase(id, 'Dibatalkan oleh dokter pengirim');
      setConfirmCancelOpen(false);
      setSuccessMsg('Pengajuan konsultasi berhasil dibatalkan.');
      await loadCase();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenCaseVideoRoom() {
    if (!id || !consultation) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const existing = caseMeetings.find((m) =>
        ['SCHEDULED', 'ACTIVE'].includes(m.status),
      );
      if (existing) {
        setActiveVideoRoom(existing);
        return;
      }
      await scheduleVideoMeeting({
        title: `Diskusi Video #${consultation.case_code}`,
        scheduledAtIso: new Date().toISOString(),
        durationMinutes: 45,
        consultationId: id,
      });
      const updated = await fetchVideoMeetings(id);
      setCaseMeetings(updated);
      const created = updated.find((m) =>
        ['SCHEDULED', 'ACTIVE'].includes(m.status),
      );
      if (created) {
        setActiveVideoRoom(created);
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell mobileTitle={consultation ? `#${consultation.case_code}` : 'Detail Kasus'}>
      <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg">
        <div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/consultations">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali ke Daftar Konsultasi
            </Link>
          </Button>
        </div>

        {/* Privacy Isolation Notice */}
        <div
          role="note"
          className="bg-mint-container/90 border border-mint/40 text-on-mint-container rounded-2xl px-gutter-md py-3 flex items-center gap-gutter-sm backdrop-blur-md shadow-sm"
        >
          <Lock className="w-4 h-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-label text-label-sm">
            {messages.consultations.isolationNotice}
          </p>
        </div>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {loading ? (
          <LoadingState message="Memuat ruang kasus klinis privat..." />
        ) : !consultation ? (
          <EmptyState
            title="Kasus tidak ditemukan atau akses ditolak"
            description="Anda tidak memiliki akses ke kasus ini, atau partisipasi Anda sebelumnya telah ditolak/ditarik."
          />
        ) : (
          <>
            {/* Case Header */}
            <header className="glass-surface-strong rounded-2xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      KASUS #{consultation.case_code}
                    </span>
                    <Badge variant={getConsultationBadgeVariant(consultation.status)}>
                      {messages.consultations.statuses[consultation.status]}
                    </Badge>
                    {consultation.is_multidisciplinary && (
                      <Badge variant="lavender">Multidisiplin</Badge>
                    )}
                  </div>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
                    {consultation.title}
                  </h1>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Diajukan oleh{' '}
                    {consultation.initiator
                      ? `${consultation.initiator.title_prefix} ${consultation.initiator.full_name}${consultation.initiator.title_suffix ? `, ${consultation.initiator.title_suffix}` : ''}`
                      : 'Dokter Pengirim'}
                  </p>
                </div>

                {/* Role-specific Header Actions */}
                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  {isPendingRecipient &&
                    !['COMPLETED', 'CANCELLED', 'REJECTED', 'DRAFT'].includes(
                      consultation.status,
                    ) && (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleRespond('ACCEPTED')}
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Terima Konsultasi
                        </Button>
                        {consultation.status === 'SUBMITTED' && (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => setShowReturnBox((prev) => !prev)}
                          >
                            <RotateCcw className="w-4 h-4" aria-hidden="true" />
                            Kembalikan
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={busy}
                          onClick={() => void handleRespond('REJECTED')}
                        >
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          Tolak
                        </Button>
                      </>
                    )}

                  {isRoomActive &&
                    ['ACCEPTED', 'IN_PROGRESS'].includes(consultation.status) && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void handleOpenCaseVideoRoom()}
                      >
                        <Video className="w-4 h-4 text-primary" aria-hidden="true" />
                        Ruang Video
                      </Button>
                    )}

                  {isRoomActive && consultation.status === 'ACCEPTED' && (
                    <Button
                      type="button"
                      variant="container"
                      disabled={busy}
                      onClick={() => void handleStartDiscussion()}
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      Mulai Diskusi Klinis
                    </Button>
                  )}

                  {isInitiator &&
                    ['ACCEPTED', 'IN_PROGRESS'].includes(consultation.status) && (
                      <Button
                        type="button"
                        variant="primary"
                        disabled={busy}
                        onClick={() => void handleCompleteCase()}
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        Selesaikan Kasus
                      </Button>
                    )}

                  {isInitiator &&
                    ['DRAFT', 'SUBMITTED', 'RETURNED', 'ACCEPTED'].includes(
                      consultation.status,
                    ) && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => setConfirmCancelOpen(true)}
                      >
                        Batalkan
                      </Button>
                    )}
                </div>
              </div>

              {/* Return Reason Input Box */}
              {showReturnBox && (
                <div className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-2">
                  <label htmlFor="return-reason" className="font-label text-label-sm">
                    Catatan Kelengkapan Data yang Diminta (Status RETURNED)
                  </label>
                  <Textarea
                    id="return-reason"
                    rows={2}
                    value={responseReason}
                    onChange={(e) => setResponseReason(e.target.value)}
                    placeholder="Jelaskan data klinis tambahan yang perlu dilengkapi oleh pengirim..."
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowReturnBox(false)}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleRespond('RETURNED')}
                    >
                      Kirim Pengembalian
                    </Button>
                  </div>
                </div>
              )}

              {/* Status Lifecycle Strip (Stitch) */}
              <div
                className="pt-gutter-md border-t border-outline flex flex-wrap items-center gap-gutter-sm"
                aria-label="Alur status konsultasi"
              >
                {LIFECYCLE_STEPS.map((step, idx) => {
                  const isCurrent = consultation.status === step.status;
                  return (
                    <div key={step.status} className="flex items-center gap-gutter-sm">
                      <span
                        className={cn(
                          'px-3 py-1 rounded-full font-label text-label-sm transition-colors',
                          isCurrent
                            ? 'bg-primary text-on-primary shadow-glass-btn'
                            : 'glass-subtle text-on-surface-variant',
                        )}
                      >
                        {step.label}
                      </span>
                      {idx < LIFECYCLE_STEPS.length - 1 && (
                        <ChevronRight
                          className="w-3.5 h-3.5 text-on-surface-variant"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </header>

            {/* Return Notice for Initiator */}
            {consultation.status === 'RETURNED' && (
              <div className="bg-coral-container/90 border border-coral/35 text-on-coral-container rounded-2xl p-gutter-md flex items-start gap-3 backdrop-blur-md">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-label text-label-lg">
                    Pengajuan Dikembalikan untuk Dilengkapi
                  </p>
                  <p className="font-body text-body-md">
                    Alasan dokter penerima: {consultation.return_reason || '-'}
                  </p>
                </div>
              </div>
            )}

            {/* Two-Column Clinical Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
              {/* Left Column (8 cols) */}
              <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
                {/* Editable Form for Initiator when DRAFT or RETURNED */}
                {isInitiator && ['DRAFT', 'RETURNED'].includes(consultation.status) ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="font-headline text-headline-sm">
                        {consultation.status === 'RETURNED'
                          ? 'Lengkapi & Kirim Ulang Pengajuan'
                          : 'Edit Draft Konsultasi'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-gutter-sm">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Judul kasus klinis"
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <Input
                          value={editDemographics}
                          onChange={(e) => setEditDemographics(e.target.value)}
                          placeholder="Demografi"
                        />
                        <Input
                          value={editBp}
                          onChange={(e) => setEditBp(e.target.value)}
                          placeholder="Tekanan darah"
                        />
                        <Input
                          value={editHr}
                          onChange={(e) => setEditHr(e.target.value)}
                          placeholder="Laju nadi"
                        />
                        <Input
                          value={editEgfr}
                          onChange={(e) => setEditEgfr(e.target.value)}
                          placeholder="eGFR"
                        />
                      </div>
                      <Textarea
                        rows={4}
                        value={editSummary}
                        onChange={(e) => setEditSummary(e.target.value)}
                        placeholder="Ringkasan klinis"
                      />
                      <Textarea
                        rows={3}
                        value={editQuestion}
                        onChange={(e) => setEditQuestion(e.target.value)}
                        placeholder="Pertanyaan konsultasi"
                      />
                      <div className="flex flex-wrap justify-end gap-2 pt-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void handleResubmit(false)}
                        >
                          Simpan Draft
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          disabled={busy}
                          onClick={() => void handleResubmit(true)}
                        >
                          <Send className="w-4 h-4" aria-hidden="true" />
                          {consultation.status === 'RETURNED'
                            ? 'Kirim Ulang Pengajuan'
                            : 'Kirim Permintaan'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardHeader>
                      <CardTitle className="font-headline text-headline-sm">
                        Ringkasan Klinis (Data Sintetis)
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-gutter-md">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
                        <div className="glass-subtle rounded-xl p-3">
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Demografi
                          </p>
                          <p className="font-title text-title-md text-on-surface tabular-nums">
                            {consultation.synthetic_vitals?.demographics || '-'}
                          </p>
                        </div>
                        <div className="glass-subtle rounded-xl p-3">
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Tekanan Darah
                          </p>
                          <p className="font-title text-title-md text-on-surface tabular-nums">
                            {consultation.synthetic_vitals?.blood_pressure || '-'}
                          </p>
                        </div>
                        <div className="glass-subtle rounded-xl p-3">
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Laju Nadi
                          </p>
                          <p className="font-title text-title-md text-on-surface tabular-nums">
                            {consultation.synthetic_vitals?.heart_rate || '-'}
                          </p>
                        </div>
                        <div className="glass-subtle rounded-xl p-3">
                          <p className="font-label text-label-sm text-on-surface-variant">
                            Ginjal (eGFR)
                          </p>
                          <p className="font-title text-title-md text-on-surface tabular-nums">
                            {consultation.synthetic_vitals?.renal_egfr || '-'}
                          </p>
                        </div>
                      </div>

                      <p className="font-body text-body-md text-on-surface whitespace-pre-line text-pretty">
                        {consultation.clinical_summary}
                      </p>

                      <div className="glass-subtle rounded-xl p-gutter-md">
                        <p className="font-label text-label-sm text-primary pb-1">
                          Pertanyaan Konsultasi
                        </p>
                        <p className="font-body text-body-md text-on-surface whitespace-pre-line">
                          {consultation.consultation_question}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Documented Recommendations Section */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <CardTitle className="font-headline text-headline-sm">
                      Rekomendasi Klinis Terdokumentasi
                    </CardTitle>
                    <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                      {recommendations.length} catatan
                    </span>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-gutter-md">
                    {!isRoomActive ? (
                      <div className="glass-subtle rounded-xl p-gutter-md flex items-start gap-2.5">
                        <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="font-body text-body-md text-on-surface-variant">
                          Ruang konsultasi dan dokumentasi rekomendasi menjadi aktif setelah
                          minimal satu dokter penerima menyetujui permintaan konsultasi.
                        </p>
                      </div>
                    ) : (
                      <>
                        {recommendations.length === 0 ? (
                          <p className="font-body text-body-md text-on-surface-variant">
                            Belum ada rekomendasi klinis yang didokumentasikan pada kasus ini.
                          </p>
                        ) : (
                          recommendations.map((rec) => {
                            const authorName = rec.author
                              ? `${rec.author.title_prefix} ${rec.author.full_name}${rec.author.title_suffix ? `, ${rec.author.title_suffix}` : ''}`
                              : 'Dokter Partisipan';
                            return (
                              <article
                                key={rec.id}
                                className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
                              >
                                <div className="flex items-center justify-between gap-gutter-sm">
                                  <div className="flex items-center gap-gutter-sm">
                                    <DoctorAvatar
                                      src={rec.author?.avatar_url}
                                      name={authorName}
                                      size="sm"
                                    />
                                    <div>
                                      <p className="font-label text-label-lg text-on-surface">
                                        {authorName}
                                      </p>
                                      <p className="font-label text-label-sm text-on-surface-variant">
                                        {new Date(rec.created_at).toLocaleString('id-ID')}
                                      </p>
                                    </div>
                                  </div>
                                  <SpecialtyTag label={rec.specialty_label} accent="primary" />
                                </div>
                                <p className="font-body text-body-md text-on-surface whitespace-pre-line text-pretty">
                                  {rec.recommendation_text}
                                </p>
                              </article>
                            );
                          })
                        )}

                        {['ACCEPTED', 'IN_PROGRESS'].includes(consultation.status) && (
                          <form
                            onSubmit={handleAddRecommendation}
                            className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-sm"
                          >
                            <label
                              htmlFor="rec-note"
                              className="font-label text-label-lg text-on-surface"
                            >
                              Tambah Rekomendasi Klinis (Tercatat Permanen / Append-Only)
                            </label>
                            <Textarea
                              id="rec-note"
                              rows={3}
                              required
                              value={recText}
                              onChange={(e) => setRecText(e.target.value)}
                              placeholder="Dokumentasikan penilaian klinis, penyesuaian terapi, atau rencana tindak lanjut..."
                            />
                            {isAcceptedRecipient && (
                              <label className="inline-flex items-center gap-2 font-label text-label-sm text-on-surface">
                                <input
                                  type="checkbox"
                                  checked={markDoneWithRec}
                                  onChange={(e) => setMarkDoneWithRec(e.target.checked)}
                                  className="h-4 w-4 rounded border-outline-strong text-primary"
                                />
                                Tandai kontribusi saya selesai setelah menyimpan rekomendasi ini
                              </label>
                            )}
                            <div className="flex justify-end">
                              <Button
                                type="submit"
                                variant="primary"
                                disabled={busy || !recText.trim()}
                              >
                                <FileCheck className="w-4 h-4" aria-hidden="true" />
                                Simpan Rekomendasi
                              </Button>
                            </div>
                          </form>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Private Consultation Chat & Attachments (only when room is active) */}
                {isRoomActive && (
                  <>
                    <CaseChatCard
                      consultationId={consultation.id}
                      consultationStatus={consultation.status}
                      onCaseUpdated={loadCase}
                      onError={(msg) => setErrorMsg(msg)}
                    />
                    <CaseAttachmentsCard
                      consultationId={consultation.id}
                      consultationStatus={consultation.status}
                      onError={(msg) => setErrorMsg(msg)}
                      onSuccess={(msg) => setSuccessMsg(msg)}
                    />
                  </>
                )}

                {/* Consultation Events Timeline */}
                <Card>
                  <CardHeader>
                    <CardTitle className="font-headline text-headline-sm">
                      Riwayat Aktivitas Kasus
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {events.length === 0 ? (
                      <p className="font-body text-body-md text-on-surface-variant">
                        Belum ada catatan kejadian.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-2">
                        {events.map((ev) => {
                          const actor = ev.actor
                            ? `${ev.actor.title_prefix} ${ev.actor.full_name}`
                            : 'Sistem';
                          return (
                            <li
                              key={ev.id}
                              className="glass-subtle rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <p className="font-label text-label-sm text-on-surface">
                                  {ev.note || ev.event_type}
                                </p>
                                <p className="font-label text-label-sm text-on-surface-variant">
                                  Oleh {actor}
                                </p>
                              </div>
                              <span className="font-mono text-mono-sm text-on-surface-variant">
                                {new Date(ev.created_at).toLocaleString('id-ID')}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Right Column: Participants Panel (4 cols) */}
              <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <CardTitle>Partisipan Kasus</CardTitle>
                    <Badge variant="neutral">{participants.length}</Badge>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-gutter-md">
                    <ul className="flex flex-col gap-gutter-md">
                      {participants.map((part) => {
                        const docName = part.doctor
                          ? `${part.doctor.title_prefix} ${part.doctor.full_name}${part.doctor.title_suffix ? `, ${part.doctor.title_suffix}` : ''}`
                          : part.doctor_id;
                        const statusVariant =
                          part.participation_status === 'ACCEPTED'
                            ? 'mint'
                            : part.participation_status === 'PENDING'
                              ? 'lavender'
                              : 'coral';

                        return (
                          <li key={part.id} className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between gap-gutter-sm">
                              <div className="flex items-center gap-gutter-sm min-w-0">
                                <DoctorAvatar
                                  src={part.doctor?.avatar_url}
                                  name={docName}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="font-label text-label-lg text-on-surface truncate">
                                    {docName}
                                  </p>
                                  <p className="font-label text-label-sm text-on-surface-variant">
                                    {part.participant_role === 'INITIATOR'
                                      ? 'Pengirim / Penanggung Jawab'
                                      : 'Dokter Penerima'}
                                  </p>
                                </div>
                              </div>
                              <Badge variant={statusVariant}>
                                {messages.consultations.participantStatuses[part.participation_status]}
                              </Badge>
                            </div>

                            {part.participant_role !== 'INITIATOR' &&
                              part.participation_status === 'ACCEPTED' &&
                              part.contribution_completed && (
                                <span className="font-label text-label-sm text-success">
                                  ✓ Kontribusi selesai
                                </span>
                              )}

                            {isInitiator &&
                              part.participant_role !== 'INITIATOR' &&
                              part.participation_status === 'PENDING' &&
                              ['ACCEPTED', 'IN_PROGRESS'].includes(consultation.status) && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => void handleWithdrawPending(part.doctor_id)}
                                >
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                  Tarik Undangan (Withdrawn)
                                </Button>
                              )}
                          </li>
                        );
                      })}
                    </ul>

                    {isRoomActive &&
                      ['ACCEPTED', 'IN_PROGRESS'].includes(consultation.status) && (
                        <div className="pt-2 border-t border-outline flex flex-col gap-2">
                          <CaseInvitePanel
                            consultationId={consultation.id}
                            existingParticipants={participants}
                            onInvited={loadCase}
                            onError={(msg) => setErrorMsg(msg)}
                            onSuccess={(msg) => setSuccessMsg(msg)}
                          />
                          {isAcceptedRecipient && (
                            <Button
                              type="button"
                              variant={
                                myParticipant?.contribution_completed
                                  ? 'secondary'
                                  : 'container'
                              }
                              size="sm"
                              className="w-full"
                              disabled={busy}
                              onClick={() =>
                                void handleToggleContribution(
                                  !myParticipant?.contribution_completed,
                                )
                              }
                            >
                              {myParticipant?.contribution_completed
                                ? 'Buka Kembali Kontribusi Saya'
                                : 'Tandai Kontribusi Saya Selesai'}
                            </Button>
                          )}
                        </div>
                      )}

                    <p className="font-body text-body-md text-on-surface-variant pt-2 border-t border-outline">
                      Dokter penanggung jawab pasien tetap memegang tanggung jawab keputusan klinis.
                    </p>
                  </CardContent>
                </Card>
              </aside>
            </div>
          </>
        )}
      </div>

      {activeVideoRoom && (
        <JitsiRoomModal
          meeting={activeVideoRoom}
          jitsiBaseUrl={jitsiBaseUrl}
          displayName={
            profile ? `${profile.title_prefix} ${profile.full_name}` : 'Dokter SiKonsul'
          }
          onClose={() => setActiveVideoRoom(null)}
        />
      )}

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Batalkan Pengajuan Konsultasi?"
        description="Status konsultasi akan berubah menjadi CANCELLED dan dicatat ke riwayat aktivitas kasus."
        confirmLabel="Ya, Batalkan"
        destructive
        loading={busy}
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => void handleCancelCase()}
      />
    </AppShell>
  );
}

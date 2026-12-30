import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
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
import { Textarea } from '@/components/ui/textarea';
import {
  fetchAdminCredentialChangeRequests,
  reviewCredentialChangeRequest,
} from '@/features/admin/masterDataService';
import {
  createVerificationDocSignedUrl,
  fetchPendingProfiles,
  fetchRecentAuditLogs,
  fetchVerificationQueue,
  formatAuthError,
  reviewDoctorVerification,
} from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';
import type {
  AuditLog,
  CredentialChangeRequest,
  DoctorVerification,
  Profile,
} from '@/types/database';

/**
 * Admin verification queue page allowing approved ADMINs to inspect STR/SIP documents
 * via temporary signed URLs and approve or reject doctor registrations.
 */
export function AdminVerificationsPage() {
  const { messages } = useTranslation();
  const [items, setItems] = useState<DoctorVerification[]>([]);
  const [pendingProfiles, setPendingProfiles] = useState<Profile[]>([]);
  const [credRequests, setCredRequests] = useState<CredentialChangeRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [queueData, pendingProfData, credReqData, logsData] = await Promise.all([
        fetchVerificationQueue(),
        fetchPendingProfiles(),
        fetchAdminCredentialChangeRequests(),
        fetchRecentAuditLogs(),
      ]);
      setItems(queueData);
      setPendingProfiles(pendingProfData);
      setCredRequests(credReqData);
      setAuditLogs(logsData);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleOpenDoc(path: string) {
    setErrorMsg(null);
    try {
      const signedUrl = await createVerificationDocSignedUrl(path);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  }

  async function handleDecision(
    verificationId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    const notes = notesById[verificationId]?.trim() ?? '';
    if (decision === 'REJECTED' && !notes) {
      setErrorMsg('Alasan penolakan wajib diisi saat menolak pengajuan dokter.');
      return;
    }

    setProcessingId(verificationId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await reviewDoctorVerification({
        verificationId,
        decision,
        reviewNotes: notes,
      });
      setSuccessMsg(
        decision === 'APPROVED'
          ? 'Akun dokter berhasil disetujui dan diaktifkan.'
          : 'Pengajuan verifikasi dokter telah ditolak.',
      );
      await loadData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setProcessingId(null);
    }
  }

  const pendingItems = items.filter((i) => i.status === 'PENDING');
  const pendingCredRequests = credRequests.filter((c) => c.status === 'PENDING');
  const pendingSubmissionDoctorIds = new Set(pendingItems.map((i) => i.doctor_id));
  const awaitingDocsDoctors = pendingProfiles.filter(
    (p) => !pendingSubmissionDoctorIds.has(p.id),
  );
  const reviewedItems = items.filter((i) => i.status !== 'PENDING');

  async function handleCredChangeDecision(
    requestId: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    const notes = notesById[requestId]?.trim() ?? '';
    if (decision === 'REJECTED' && !notes) {
      setErrorMsg('Catatan penolakan wajib diisi saat menolak perubahan kredensial.');
      return;
    }
    setProcessingId(requestId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await reviewCredentialChangeRequest({
        requestId,
        decision,
        reviewNotes: notes,
      });
      setSuccessMsg(
        decision === 'APPROVED'
          ? 'Perubahan kredensial dokter disetujui dan profil diperbarui.'
          : 'Pengajuan perubahan kredensial ditolak.',
      );
      await loadData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <AppShell
      mobileTitle={messages.verification.adminQueueTitle}
      rightSidebar={
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface">Audit Log Terbaru</h2>
            <Badge variant="neutral">{auditLogs.length}</Badge>
          </div>
          {auditLogs.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Belum ada catatan audit.
            </p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {auditLogs.slice(0, 8).map((log) => (
                <li
                  key={log.id}
                  className="glass-subtle rounded-xl p-2.5 flex flex-col gap-0.5"
                >
                  <span className="font-mono text-mono-sm text-primary">{log.action}</span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {log.resource_type} · {new Date(log.created_at).toLocaleString('id-ID')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              {messages.verification.adminQueueTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.verification.adminQueueSubtitle}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Muat Ulang
          </Button>
        </header>

        <div className="bg-primary-container/90 border border-primary/20 text-on-primary-container rounded-2xl px-gutter-md py-3 flex items-center gap-2.5 backdrop-blur-md">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <p className="font-label text-label-sm">
            Pembatasan Peran: Admin memverifikasi kredensial dokter dan menjaga tata kelola, serta
            tidak dapat menerbitkan rekomendasi klinis.
          </p>
        </div>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {loading ? (
          <LoadingState message="Memuat antrean verifikasi dokter..." />
        ) : (
          <>
            <section className="flex flex-col gap-gutter-md">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Menunggu Pemeriksaan
                </h2>
                <Badge variant="numeric">{pendingItems.length}</Badge>
              </div>

              {pendingItems.length === 0 ? (
                <EmptyState
                  title="Antrean verifikasi kosong"
                  description="Tidak ada pengajuan dokter baru yang menunggu pemeriksaan saat ini."
                />
              ) : (
                pendingItems.map((item) => {
                  const doc = item.doctor;
                  const displayName = doc
                    ? `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`
                    : item.doctor_id;

                  return (
                    <Card key={item.id}>
                      <CardHeader className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <CardTitle>{displayName}</CardTitle>
                            <p className="font-body text-body-md text-on-surface-variant">
                              {doc ? messages.roles[doc.role] : 'Dokter'} · Dikirim{' '}
                              {new Date(item.submitted_at).toLocaleString('id-ID')}
                            </p>
                          </div>
                          <Badge variant="lavender">Menunggu</Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {doc?.specialty && (
                            <SpecialtyTag
                              label={doc.specialty.name}
                              accent={doc.specialty.accent_color}
                            />
                          )}
                          {doc?.facility && (
                            <span className="font-label text-label-sm text-on-surface-variant">
                              {doc.facility.name} ({doc.facility.city})
                            </span>
                          )}
                        </div>
                      </CardHeader>

                      <CardContent className="flex flex-col gap-gutter-md">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm glass-subtle rounded-xl p-3">
                          <div>
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Nomor STR
                            </p>
                            <p className="font-mono text-mono-sm text-on-surface">
                              {item.str_number}
                            </p>
                          </div>
                          <div>
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Nomor SIP
                            </p>
                            <p className="font-mono text-mono-sm text-on-surface">
                              {item.sip_number}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-gutter-sm">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleOpenDoc(item.str_doc_path)}
                          >
                            <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
                            Lihat Dokumen STR
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleOpenDoc(item.sip_doc_path)}
                          >
                            <FileText className="w-4 h-4 text-mint" aria-hidden="true" />
                            Lihat Dokumen SIP
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </div>

                        {item.additional_notes && (
                          <p className="font-body text-body-md text-on-surface-variant">
                            Catatan pendaftar: {item.additional_notes}
                          </p>
                        )}

                        <div className="flex flex-col gap-2 pt-2 border-t border-outline">
                          <Textarea
                            rows={2}
                            value={notesById[item.id] ?? ''}
                            onChange={(e) =>
                              setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Catatan pemeriksaan (wajib diisi jika menolak pengajuan)..."
                          />
                          <div className="flex flex-wrap justify-end gap-gutter-sm">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={processingId === item.id}
                              onClick={() => void handleDecision(item.id, 'REJECTED')}
                            >
                              <XCircle className="w-4 h-4" aria-hidden="true" />
                              {messages.verification.rejectButton}
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={processingId === item.id}
                              onClick={() => void handleDecision(item.id, 'APPROVED')}
                            >
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              {messages.verification.approveButton}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </section>

            {pendingCredRequests.length > 0 && (
              <section className="flex flex-col gap-gutter-md pt-gutter-md border-t border-outline">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Pengajuan Perubahan Kredensial &amp; Spesialisasi
                  </h2>
                  <Badge variant="numeric">{pendingCredRequests.length}</Badge>
                </div>

                {pendingCredRequests.map((req) => {
                  const doc = req.doctor;
                  const displayName = doc
                    ? `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`
                    : req.doctor_id;

                  return (
                    <Card key={req.id}>
                      <CardHeader className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <CardTitle>{displayName}</CardTitle>
                          <Badge variant="lavender">Perubahan Kredensial</Badge>
                        </div>
                        <p className="font-body text-body-md text-on-surface-variant">
                          Alasan: {req.reason}
                        </p>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-gutter-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm glass-subtle rounded-xl p-3">
                          <div>
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Peran Diajukan
                            </p>
                            <p className="font-label text-label-lg text-on-surface">
                              {req.requested_role ? messages.roles[req.requested_role] : 'Tetap'}
                            </p>
                          </div>
                          <div>
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Spesialisasi Diajukan
                            </p>
                            <p className="font-label text-label-lg text-on-surface">
                              {req.requested_specialty?.name ?? 'Tetap'}
                            </p>
                          </div>
                          <div>
                            <p className="font-label text-label-sm text-on-surface-variant">
                              Gelar Baru &amp; STR/SIP
                            </p>
                            <p className="font-mono text-mono-sm text-on-surface">
                              {req.requested_title_suffix || '-'} · {req.str_number}
                            </p>
                          </div>
                        </div>

                        <div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleOpenDoc(req.supporting_doc_path)}
                          >
                            <FileText className="w-4 h-4 text-primary" aria-hidden="true" />
                            Lihat Dokumen Pendukung
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </div>

                        <Textarea
                          rows={2}
                          value={notesById[req.id] ?? ''}
                          onChange={(e) =>
                            setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Catatan peninjauan (wajib diisi jika menolak)..."
                        />

                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={processingId === req.id}
                            onClick={() => void handleCredChangeDecision(req.id, 'REJECTED')}
                          >
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            Tolak
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={processingId === req.id}
                            onClick={() => void handleCredChangeDecision(req.id, 'APPROVED')}
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            Setujui Perubahan
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </section>
            )}

            {awaitingDocsDoctors.length > 0 && (
              <section className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-outline">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    Terdaftar — Belum Unggah Dokumen STR/SIP
                  </h2>
                  <Badge variant="neutral">{awaitingDocsDoctors.length}</Badge>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  Dokter berikut sudah terdaftar di sistem, tetapi belum mengunggah dokumen STR
                  dan SIP (misalnya karena baru mengonfirmasi email dan belum masuk kembali).
                </p>
                {awaitingDocsDoctors.map((doc) => {
                  const displayName = `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`;
                  return (
                    <Card key={doc.id} className="p-gutter-md flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-col gap-1">
                        <p className="font-title text-title-md text-on-surface">{displayName}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="neutral">{messages.roles[doc.role]}</Badge>
                          {doc.specialty && (
                            <SpecialtyTag
                              label={doc.specialty.name}
                              accent={doc.specialty.accent_color}
                            />
                          )}
                          {doc.facility && (
                            <span className="font-body text-body-md text-on-surface-variant">
                              {doc.facility.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <Badge variant="lavender">Menunggu Dokumen</Badge>
                    </Card>
                  );
                })}
              </section>
            )}

            {reviewedItems.length > 0 && (
              <section className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-outline">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Riwayat Verifikasi
                </h2>
                {reviewedItems.map((item) => {
                  const doc = item.doctor;
                  const displayName = doc
                    ? `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`
                    : item.doctor_id;
                  return (
                    <Card key={item.id} className="p-gutter-md flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface truncate">
                          {displayName}
                        </p>
                        <p className="font-body text-body-md text-on-surface-variant">
                          STR {item.str_number} ·{' '}
                          {item.reviewed_at
                            ? new Date(item.reviewed_at).toLocaleString('id-ID')
                            : ''}
                        </p>
                      </div>
                      <Badge variant={item.status === 'APPROVED' ? 'mint' : 'coral'}>
                        {messages.verificationStatus[item.status]}
                      </Badge>
                    </Card>
                  );
                })}
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

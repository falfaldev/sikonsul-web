import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Plus,
  Video,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import { fetchVerifiedRecipientCandidates } from '@/features/consultations/consultationService';
import { JitsiRoomModal } from '@/features/video/JitsiRoomModal';
import {
  fetchJitsiBaseUrl,
  fetchVideoMeetings,
  scheduleVideoMeeting,
  updateVideoMeetingStatus,
} from '@/features/video/videoService';
import type { VerifiedDoctorDirectoryItem, VideoMeeting } from '@/types/database';

/**
 * Scheduling and Jitsi Meet Video Conferencing hub (/schedule).
 */
export function SchedulePage() {
  const { user, profile } = useAuth();

  const [meetings, setMeetings] = useState<VideoMeeting[]>([]);
  const [candidates, setCandidates] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [jitsiBaseUrl, setJitsiBaseUrl] = useState('https://meet.jit.si');
  const [activeRoom, setActiveRoom] = useState<VideoMeeting | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [selectedPeers, setSelectedPeers] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadSchedule = useCallback(async () => {
    if (!user?.id) return;
    setErrorMsg(null);
    try {
      const [meetingList, peerList, baseUrl] = await Promise.all([
        fetchVideoMeetings(),
        fetchVerifiedRecipientCandidates(user.id),
        fetchJitsiBaseUrl(),
      ]);
      setMeetings(meetingList);
      setCandidates(peerList);
      setJitsiBaseUrl(baseUrl);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  function togglePeer(id: string) {
    setSelectedPeers((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleCreateMeeting(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim() || !scheduledLocal) {
      setErrorMsg('Judul dan tanggal/jam wajib diisi.');
      return;
    }

    const duration = Number(durationMinutes);
    if (!Number.isInteger(duration) || duration < 10 || duration > 240) {
      setErrorMsg('Durasi harus antara 10–240 menit.');
      return;
    }

    setSubmitting(true);
    try {
      await scheduleVideoMeeting({
        title,
        scheduledAtIso: new Date(scheduledLocal).toISOString(),
        durationMinutes: duration,
        participantIds: selectedPeers,
        notes,
      });
      setTitle('');
      setScheduledLocal('');
      setSelectedPeers([]);
      setNotes('');
      setShowCreateForm(false);
      setSuccessMsg('Video meeting berhasil dijadwalkan.');
      await loadSchedule();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinRoom(meeting: VideoMeeting) {
    setErrorMsg(null);
    try {
      if (meeting.status === 'SCHEDULED') {
        await updateVideoMeetingStatus(meeting.id, 'ACTIVE');
        await loadSchedule();
      }
      setActiveRoom(meeting);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  }

  async function handleStatusChange(meetingId: string, status: 'ENDED' | 'CANCELLED') {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await updateVideoMeetingStatus(meetingId, status);
      setSuccessMsg(status === 'ENDED' ? 'Sesi ditandai selesai.' : 'Meeting dibatalkan.');
      await loadSchedule();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  }

  const displayName = profile ? `${profile.title_prefix} ${profile.full_name}` : 'Dokter SiKonsul';

  const statusLabel: Record<string, string> = {
    SCHEDULED: 'Terjadwal',
    ACTIVE: 'Berlangsung',
    ENDED: 'Selesai',
    CANCELLED: 'Dibatalkan',
  };
  const statusVariant: Record<string, 'primary' | 'mint' | 'neutral' | 'coral'> = {
    SCHEDULED: 'primary',
    ACTIVE: 'mint',
    ENDED: 'neutral',
    CANCELLED: 'coral',
  };

  return (
    <AppShell mobileTitle="Jadwal & Video">
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              Jadwal &amp; Konferensi Video
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Jadwalkan pertemuan video langsung atau dari ruang konsultasi aktif.
            </p>
          </div>
          <Button type="button" variant="primary" onClick={() => setShowCreateForm((p) => !p)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Buat Meeting
          </Button>
        </div>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {/* Form buat meeting */}
        {showCreateForm && (
          <div className="glass-surface rounded-2xl p-5 flex flex-col gap-4 border border-primary/20">
            <div className="flex items-center justify-between">
              <p className="font-label text-label-lg text-on-surface">Buat Jadwal Meeting</p>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="font-label text-label-sm text-on-surface-variant hover:text-on-surface"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleCreateMeeting} className="flex flex-col gap-3">
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul meeting (mis. Diskusi Kardiologi-Penyakit Dalam)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="meet-dt" className="font-label text-label-sm text-on-surface-variant">
                    Tanggal &amp; Jam
                  </label>
                  <Input
                    id="meet-dt"
                    type="datetime-local"
                    required
                    value={scheduledLocal}
                    onChange={(e) => setScheduledLocal(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="meet-dur" className="font-label text-label-sm text-on-surface-variant">
                    Durasi (menit)
                  </label>
                  <Input
                    id="meet-dur"
                    type="number"
                    min={10}
                    max={240}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>
              </div>

              {candidates.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Undang Dokter ({selectedPeers.length} dipilih)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {candidates.map((doc) => {
                      const sel = selectedPeers.includes(doc.id);
                      const name = `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`;
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => togglePeer(doc.id)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                            sel
                              ? 'bg-primary text-on-primary border-primary'
                              : 'glass-subtle text-on-surface hover:bg-white/80'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <DoctorAvatar src={doc.avatar_url} name={name} size="sm" />
                            <span className="font-label text-label-sm truncate">{name}</span>
                          </div>
                          {sel && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Agenda singkat (hindari data pasien)..."
              />

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCreateForm(false)}
                >
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Menjadwalkan...' : 'Simpan Jadwal'}
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* List meetings */}
        {loading ? (
          <LoadingState message="Memuat jadwal..." />
        ) : meetings.length === 0 ? (
          <EmptyState
            title="Belum ada jadwal meeting"
            description="Buat jadwal baru atau mulai video langsung dari kasus konsultasi aktif."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {meetings.map((meeting) => {
              const isHost = meeting.host_id === user?.id;
              const isJoinable = ['SCHEDULED', 'ACTIVE'].includes(meeting.status);

              return (
                <div key={meeting.id} className="glass-surface rounded-2xl p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusVariant[meeting.status] ?? 'neutral'}>
                        {statusLabel[meeting.status] ?? meeting.status}
                      </Badge>
                      <span className="font-label text-label-sm text-on-surface-variant flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        {new Date(meeting.scheduled_at).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span className="font-label text-label-sm text-on-surface-variant flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {meeting.duration_minutes} menit
                      </span>
                    </div>
                    {meeting.consultation_id && (
                      <Link
                        to={`/consultations/${meeting.consultation_id}`}
                        className="font-label text-label-sm text-primary hover:underline"
                      >
                        Lihat Konsultasi →
                      </Link>
                    )}
                  </div>

                  <p className="font-title text-title-md text-on-surface">{meeting.title}</p>
                  {meeting.notes && (
                    <p className="font-body text-body-md text-on-surface-variant">{meeting.notes}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-outline">
                    <span className="font-label text-label-sm text-on-surface-variant mr-auto">
                      {meeting.participants?.length ?? 0} peserta
                    </span>
                    {isJoinable && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => void handleJoinRoom(meeting)}
                      >
                        <Video className="w-4 h-4" aria-hidden="true" />
                        Gabung
                      </Button>
                    )}
                    {meeting.status === 'ACTIVE' && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleStatusChange(meeting.id, 'ENDED')}
                      >
                        Selesaikan
                      </Button>
                    )}
                    {isHost && meeting.status === 'SCHEDULED' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleStatusChange(meeting.id, 'CANCELLED')}
                      >
                        <XCircle className="w-4 h-4 text-error" aria-hidden="true" />
                        Batalkan
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeRoom && (
        <JitsiRoomModal
          meeting={activeRoom}
          jitsiBaseUrl={jitsiBaseUrl}
          displayName={displayName}
          onClose={() => setActiveRoom(null)}
        />
      )}
    </AppShell>
  );
}

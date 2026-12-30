import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Search,
  ShieldCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchDiscoveryDirectory,
  removeOrCancelConnection,
  respondToConnectionRequest,
  sendConnectionRequest,
} from '@/features/discovery/discoveryService';
import { useTranslation } from '@/i18n/context';
import type {
  DoctorConnection,
  Specialty,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

type FilterTab = 'all' | 'available' | 'connected';

/**
 * Stitch-aligned Doctor Discovery directory supporting General Practitioners,
 * Specialists, Subspecialists, and two-way LinkedIn-style connections.
 */
export function DoctorDiscoveryPage() {
  const { messages } = useTranslation();
  const { user } = useAuth();

  const [doctors, setDoctors] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [connections, setConnections] = useState<DoctorConnection[]>([]);
  const [facNamesByDoctor, setFacNamesByDoctor] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyDoctorId, setBusyDoctorId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [pendingDisconnect, setPendingDisconnect] = useState<{
    connId: string;
    peerId: string;
  } | null>(null);

  const loadDirectory = useCallback(async () => {
    if (!user?.id) return;
    setErrorMsg(null);
    try {
      const data = await fetchDiscoveryDirectory(user.id);
      setDoctors(data.doctors);
      setSpecialties(data.specialties);
      setConnections(data.connections);
      setFacNamesByDoctor(data.doctorFacilityNamesByDoctorId);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    setLoading(true);
    void loadDirectory();
  }, [loadDirectory]);

  const connectionByPeerId = useMemo(() => {
    const map = new Map<string, DoctorConnection>();
    if (!user?.id) return map;
    for (const c of connections) {
      const peerId = c.requester_id === user.id ? c.addressee_id : c.requester_id;
      map.set(peerId, c);
    }
    return map;
  }, [connections, user?.id]);

  const incomingRequests = useMemo(() => {
    if (!user?.id) return [];
    const doctorMap = new Map(doctors.map((d) => [d.id, d]));
    return connections
      .filter((c) => c.addressee_id === user.id && c.status === 'PENDING')
      .map((c) => ({
        connection: c,
        doctor: doctorMap.get(c.requester_id) ?? null,
      }));
  }, [connections, doctors, user?.id]);

  const acceptedCount = useMemo(
    () => connections.filter((c) => c.status === 'ACCEPTED').length,
    [connections],
  );

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (selectedSpecialtyId !== 'all' && doc.specialty_id !== selectedSpecialtyId) {
        return false;
      }
      if (activeTab === 'available' && !doc.is_available_for_consult) {
        return false;
      }
      if (activeTab === 'connected') {
        const conn = connectionByPeerId.get(doc.id);
        if (!conn || conn.status !== 'ACCEPTED') return false;
      }
      if (!q) return true;

      const fullName = `${doc.title_prefix} ${doc.full_name} ${doc.title_suffix ?? ''}`.toLowerCase();
      const specName = doc.specialty_name?.toLowerCase() ?? '';
      const facName = doc.facility_name?.toLowerCase() ?? '';
      const city = doc.facility_city?.toLowerCase() ?? '';
      const extraFacs = (facNamesByDoctor[doc.id] ?? []).join(' ').toLowerCase();

      return (
        fullName.includes(q) ||
        specName.includes(q) ||
        facName.includes(q) ||
        city.includes(q) ||
        extraFacs.includes(q)
      );
    });
  }, [doctors, selectedSpecialtyId, activeTab, searchQuery, connectionByPeerId, facNamesByDoctor]);

  async function handleConnect(peerId: string) {
    if (!user) return;
    setBusyDoctorId(peerId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await sendConnectionRequest(user.id, peerId);
      setSuccessMsg('Permintaan koneksi berhasil dikirim.');
      await loadDirectory();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyDoctorId(null);
    }
  }

  async function handleRespond(connectionId: string, peerId: string, decision: 'ACCEPTED' | 'REJECTED') {
    setBusyDoctorId(peerId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await respondToConnectionRequest(connectionId, decision);
      setSuccessMsg(
        decision === 'ACCEPTED'
          ? 'Permintaan koneksi diterima.'
          : 'Permintaan koneksi ditolak.',
      );
      await loadDirectory();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyDoctorId(null);
    }
  }

  async function handleRemoveOrCancel(connectionId: string, peerId: string, wasAccepted: boolean) {
    setBusyDoctorId(peerId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await removeOrCancelConnection(connectionId);
      setSuccessMsg(
        wasAccepted ? 'Koneksi dokter berhasil dihapus.' : 'Permintaan koneksi dibatalkan.',
      );
      await loadDirectory();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusyDoctorId(null);
    }
  }

  const quickSpecialties = specialties.slice(0, 6);

  return (
    <AppShell
      mobileTitle={messages.discovery.pageTitle}
      rightSidebar={
        <div className="flex flex-col gap-gutter-lg">
          {/* Incoming Connection Requests */}
          <section
            aria-label="Permintaan koneksi masuk"
            className="glass-subtle rounded-2xl p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-on-surface">Permintaan Koneksi</h2>
              <Badge variant="lavender">{incomingRequests.length}</Badge>
            </div>

            {incomingRequests.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Belum ada permintaan koneksi masuk.
              </p>
            ) : (
              <ul className="flex flex-col gap-gutter-sm">
                {incomingRequests.map(({ connection, doctor }) => {
                  const name = doctor
                    ? `${doctor.title_prefix} ${doctor.full_name}${doctor.title_suffix ? `, ${doctor.title_suffix}` : ''}`
                    : 'Dokter SiKonsul';
                  return (
                    <li
                      key={connection.id}
                      className="bg-white/80 border border-white rounded-xl p-3 flex flex-col gap-2 shadow-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <DoctorAvatar src={doctor?.avatar_url} name={name} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/doctors/${connection.requester_id}`}
                            className="font-label text-label-lg text-on-surface hover:underline truncate block"
                          >
                            {name}
                          </Link>
                          <p className="font-label text-label-sm text-on-surface-variant truncate">
                            {doctor?.specialty_name ?? 'Dokter'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          className="flex-1"
                          disabled={busyDoctorId === connection.requester_id}
                          onClick={() =>
                            void handleRespond(
                              connection.id,
                              connection.requester_id,
                              'ACCEPTED',
                            )
                          }
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          {messages.discovery.acceptButton}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={busyDoctorId === connection.requester_id}
                          onClick={() =>
                            void handleRespond(
                              connection.id,
                              connection.requester_id,
                              'REJECTED',
                            )
                          }
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          {messages.discovery.rejectButton}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Network Summary */}
          <section className="glass-subtle rounded-2xl p-gutter-md flex items-center justify-between">
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Jejaring Saya</p>
              <p className="font-headline text-headline-sm text-on-surface tabular-nums">
                {acceptedCount} Dokter Terhubung
              </p>
            </div>
            <Badge variant="mint">Aktif</Badge>
          </section>

          {/* Verified Directory Assurance Card */}
          <section
            aria-label="Status verifikasi direktori"
            className="bg-mint-container/90 border border-mint/40 rounded-2xl p-gutter-md flex flex-col gap-gutter-xs"
          >
            <div className="flex items-center gap-gutter-sm text-on-mint-container">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <h2 className="font-label text-label-lg">
                {messages.discovery.verifiedDirectoryTitle}
              </h2>
            </div>
            <p className="font-body text-body-md text-on-mint-container">
              {messages.discovery.verifiedDirectoryDesc}
            </p>
          </section>
        </div>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
            {messages.discovery.pageTitle}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {messages.discovery.pageSubtitle}
          </p>
        </header>

        {/* Search & Specialty Filters */}
        <section
          aria-label="Pencarian dan filter dokter"
          className="glass-surface rounded-2xl p-gutter-md flex flex-col gap-gutter-md"
        >
          <div className="relative flex items-center">
            <span
              aria-hidden="true"
              className="absolute left-3.5 text-on-surface-variant pointer-events-none"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={messages.discovery.searchPlaceholder}
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setSelectedSpecialtyId('all')}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-all ${
                selectedSpecialtyId === 'all'
                  ? 'btn-logo-primary'
                  : 'glass-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {messages.discovery.allDoctors}
            </button>

            {quickSpecialties.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSpecialtyId(s.id)}
                className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-all ${
                  selectedSpecialtyId === s.id
                    ? 'btn-logo-primary'
                    : 'glass-subtle text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {s.name}
              </button>
            ))}

            <Select
              aria-label="Pilih spesialisasi lainnya"
              value={selectedSpecialtyId}
              onChange={(e) => setSelectedSpecialtyId(e.target.value)}
              className="w-auto rounded-full py-1.5 text-label-sm"
            >
              <option value="all">Semua Kompetensi</option>
              {specialties.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Availability & Connection Tabs */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'available', label: messages.discovery.availableOnly },
                { id: 'connected', label: `${messages.discovery.myConnections} (${acceptedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl font-label text-label-sm transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:bg-white/60'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {/* Doctor Cards Grid */}
        {loading ? (
          <LoadingState message="Memuat direktori dokter terverifikasi..." />
        ) : filteredDoctors.length === 0 ? (
          <EmptyState
            title="Tidak ada dokter yang sesuai"
            description="Coba ubah kata kunci pencarian, spesialisasi, atau filter ketersediaan konsultasi."
          />
        ) : (
          <section
            aria-label="Daftar dokter terverifikasi"
            className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch"
          >
            {filteredDoctors.map((doc) => {
              const displayName = `${doc.title_prefix} ${doc.full_name}${
                doc.title_suffix ? `, ${doc.title_suffix}` : ''
              }`;
              const conn = connectionByPeerId.get(doc.id);
              const isRequester = conn?.requester_id === user?.id;
              const isBusy = busyDoctorId === doc.id;

              return (
                <Card
                  key={doc.id}
                  className="h-full p-gutter-lg flex flex-col justify-between gap-gutter-md"
                >
                  <div className="flex flex-col gap-gutter-md">
                    <header className="flex items-start gap-gutter-md">
                      <DoctorAvatar
                        src={doc.avatar_url}
                        name={displayName}
                        size="xl"
                        isOnline={doc.is_available_for_consult}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h2 className="font-title text-title-md text-on-surface truncate">
                            {displayName}
                          </h2>
                          <BadgeCheck
                            className="w-4 h-4 text-primary-blue shrink-0"
                            aria-label="Dokter Terverifikasi"
                          />
                        </div>
                        <p className="font-body text-body-md text-on-surface-variant truncate">
                          {doc.facility_name ?? 'Fasilitas Kesehatan'}
                          {doc.facility_city ? ` · ${doc.facility_city}` : ''}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <Badge variant="neutral">{messages.roles[doc.role]}</Badge>
                          {doc.specialty_name && (
                            <SpecialtyTag
                              label={doc.specialty_name}
                              accent={doc.specialty_accent ?? 'primary'}
                            />
                          )}
                        </div>
                      </div>
                    </header>

                    <p className="font-body text-body-md text-on-surface-variant line-clamp-3">
                      {doc.bio ||
                        'Dokter terverifikasi SiKonsul yang siap berkolaborasi klinis.'}
                    </p>
                  </div>

                  <footer className="flex flex-col gap-2 pt-gutter-sm border-t border-outline">
                    <div className="flex items-center gap-gutter-sm">
                      <Button asChild variant="primary" size="md" className="flex-1">
                        <Link to={`/consultations/new?doctorId=${doc.id}`}>
                          {messages.discovery.requestConsultButton}
                        </Link>
                      </Button>
                      <Button asChild variant="secondary" size="md">
                        <Link to={`/doctors/${doc.id}`}>
                          {messages.discovery.profileButton}
                        </Link>
                      </Button>
                    </div>

                    {/* Two-Way Connection Action Row */}
                    <div className="flex items-center justify-between gap-2">
                      {!conn && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          className="w-full"
                          onClick={() => void handleConnect(doc.id)}
                        >
                          <UserPlus className="w-4 h-4" aria-hidden="true" />
                          {messages.discovery.connectButton}
                        </Button>
                      )}

                      {conn?.status === 'PENDING' && isRequester && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          className="w-full"
                          onClick={() => void handleRemoveOrCancel(conn.id, doc.id, false)}
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          Menunggu Persetujuan · {messages.discovery.cancelRequestButton}
                        </Button>
                      )}

                      {conn?.status === 'PENDING' && !isRequester && (
                        <div className="flex items-center gap-2 w-full">
                          <Button
                            type="button"
                            variant="container"
                            size="sm"
                            disabled={isBusy}
                            className="flex-1"
                            onClick={() => void handleRespond(conn.id, doc.id, 'ACCEPTED')}
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            {messages.discovery.acceptButton}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleRespond(conn.id, doc.id, 'REJECTED')}
                          >
                            {messages.discovery.rejectButton}
                          </Button>
                        </div>
                      )}

                      {conn?.status === 'ACCEPTED' && (
                        <div className="flex items-center justify-between w-full">
                          <Badge variant="mint">{messages.discovery.connectedBadge}</Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              setPendingDisconnect({ connId: conn.id, peerId: doc.id })
                            }
                          >
                            <UserMinus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                            {messages.discovery.disconnectButton}
                          </Button>
                        </div>
                      )}

                      {conn?.status === 'REJECTED' && (
                        <Badge variant="coral">{messages.discovery.rejectedBadge}</Badge>
                      )}
                    </div>
                  </footer>
                </Card>
              );
            })}
          </section>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDisconnect)}
        title="Putuskan Koneksi Dokter?"
        description="Anda dapat mengirim permintaan koneksi kembali kapan saja di masa mendatang."
        confirmLabel="Putuskan Koneksi"
        destructive
        loading={Boolean(pendingDisconnect && busyDoctorId === pendingDisconnect.peerId)}
        onCancel={() => setPendingDisconnect(null)}
        onConfirm={() => {
          if (pendingDisconnect) {
            const target = pendingDisconnect;
            setPendingDisconnect(null);
            void handleRemoveOrCancel(target.connId, target.peerId, true);
          }
        }}
      />
    </AppShell>
  );
}

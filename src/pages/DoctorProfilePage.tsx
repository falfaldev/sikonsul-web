import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ProfileAboutTab } from '@/components/shared/ProfileAboutTab';
import { ProfileConnectionsTab } from '@/components/shared/ProfileConnectionsTab';
import { ProfileHeader } from '@/components/shared/ProfileHeader';
import { ProfilePostsTab } from '@/components/shared/ProfilePostsTab';
import { ProfileTabBar, type ProfileTab } from '@/components/shared/ProfileTabBar';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchDoctorConnectionCount,
  fetchDoctorPostCount,
} from '@/features/feed/feedService';
import { fetchDoctorFacilities } from '@/features/profile/profileService';
import {
  removeOrCancelConnection,
  respondToConnectionRequest,
  sendConnectionRequest,
} from '@/features/discovery/discoveryService';
import { getSupabaseClient } from '@/lib/supabase';
import type { DoctorConnection, DoctorFacility, VerifiedDoctorDirectoryItem } from '@/types/database';

/**
 * Facebook-style verified peer profile page.
 * Shows cover + avatar header, stats, then tabbed content:
 * Tentang / Postingan / Diskusi / Koneksi
 */
export function DoctorProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [doctor, setDoctor] = useState<VerifiedDoctorDirectoryItem | null>(null);
  const [facilities, setFacilities] = useState<DoctorFacility[]>([]);
  const [connection, setConnection] = useState<DoctorConnection | null>(null);
  const [connectionCount, setConnectionCount] = useState<number>(0);
  const [postCount, setPostCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [connectBusy, setConnectBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>('about');

  const load = useCallback(async () => {
    if (!id || !user?.id) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const client = getSupabaseClient();

      const [dirRes, facRows, connRes, connCount, pCount] = await Promise.all([
        client
          .from('verified_doctor_directory')
          .select('*')
          .eq('id', id)
          .maybeSingle(),
        fetchDoctorFacilities(id),
        client
          .from('doctor_connections')
          .select('*')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
          .or(`requester_id.eq.${id},addressee_id.eq.${id}`)
          .maybeSingle(),
        fetchDoctorConnectionCount(id),
        fetchDoctorPostCount(id),
      ]);

      if (dirRes.error) throw dirRes.error;
      setDoctor((dirRes.data as VerifiedDoctorDirectoryItem | null) ?? null);
      setFacilities(facRows);
      setConnection((connRes.data as DoctorConnection | null) ?? null);
      setConnectionCount(connCount);
      setPostCount(pCount);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [id, user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleConnect() {
    if (!user?.id || !id) return;
    setConnectBusy(true);
    setErrorMsg(null);
    try {
      await sendConnectionRequest(user.id, id);
      setSuccessMsg('Permintaan koneksi berhasil dikirim.');
      await load();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleRespond(decision: 'ACCEPTED' | 'REJECTED') {
    if (!connection) return;
    setConnectBusy(true);
    setErrorMsg(null);
    try {
      await respondToConnectionRequest(connection.id, decision);
      setSuccessMsg(decision === 'ACCEPTED' ? 'Permintaan koneksi diterima.' : 'Permintaan ditolak.');
      await load();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setConnectBusy(false);
    }
  }

  async function handleRemove() {
    if (!connection) return;
    setConnectBusy(true);
    setErrorMsg(null);
    try {
      await removeOrCancelConnection(connection.id);
      setSuccessMsg('Koneksi berhasil diputus.');
      await load();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setConnectBusy(false);
    }
  }

  // Determine connection state from current user's perspective
  const connectState = (() => {
    if (!connection) return 'none' as const;
    if (connection.status === 'ACCEPTED') return 'connected' as const;
    if (connection.status === 'PENDING') return 'pending' as const;
    return 'none' as const;
  })();

  const isIncomingRequest =
    connection?.status === 'PENDING' && connection.addressee_id === user?.id;

  const tabs = [
    { id: 'about' as ProfileTab, label: 'Tentang' },
    { id: 'posts' as ProfileTab, label: 'Postingan', count: postCount },
    { id: 'discussions' as ProfileTab, label: 'Diskusi' },
    { id: 'connections' as ProfileTab, label: 'Koneksi', count: connectionCount },
  ];

  return (
    <AppShell mobileTitle="Profil Dokter">
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        {/* Back button */}
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link to="/discover">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Direktori Dokter
          </Link>
        </Button>

        {loading ? (
          <LoadingState message="Memuat profil dokter..." />
        ) : errorMsg && !doctor ? (
          <ErrorState message={errorMsg} />
        ) : !doctor ? (
          <EmptyState
            title="Profil dokter tidak ditemukan"
            description="Dokter belum terverifikasi atau akun tidak tersedia di direktori profesional."
          />
        ) : (
          <>
            {/* ── Profile Header (FB cover + avatar + stats) ── */}
            <ProfileHeader
              doctorId={doctor.id}
              avatarUrl={doctor.avatar_url}
              fullName={doctor.full_name}
              titlePrefix={doctor.title_prefix}
              titleSuffix={doctor.title_suffix}
              role={doctor.role}
              verificationStatus={doctor.verification_status}
              specialtyName={doctor.specialty_name}
              specialtyAccent={doctor.specialty_accent}
              facilityName={doctor.facility_name}
              facilityCity={doctor.facility_city}
              practiceYears={doctor.practice_years}
              isAvailableForConsult={doctor.is_available_for_consult}
              connectionCount={connectionCount}
              postCount={postCount}
              isOwnProfile={false}
              connectState={connectState}
              connectBusy={connectBusy}
              onConnect={handleConnect}
            />

            {/* Incoming request banner */}
            {isIncomingRequest && (
              <div className="glass-surface rounded-2xl px-gutter-md py-3 flex flex-wrap items-center justify-between gap-3">
                <p className="font-label text-label-lg text-on-surface">
                  {doctor.title_prefix} {doctor.full_name} ingin terhubung dengan Anda
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={connectBusy}
                    onClick={() => void handleRespond('ACCEPTED')}
                  >
                    Terima
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={connectBusy}
                    onClick={() => void handleRespond('REJECTED')}
                  >
                    Tolak
                  </Button>
                </div>
              </div>
            )}

            {/* Disconnect option when connected */}
            {connectState === 'connected' && (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={connectBusy}
                  onClick={() => void handleRemove()}
                  className="text-on-surface-variant hover:text-error"
                >
                  Putuskan Koneksi
                </Button>
              </div>
            )}

            {successMsg && <SuccessBanner message={successMsg} />}
            {errorMsg && doctor && <ErrorState message={errorMsg} />}

            {/* ── Tab Bar ── */}
            <ProfileTabBar active={activeTab} tabs={tabs} onChange={setActiveTab} />

            {/* ── Tab Content ── */}
            {activeTab === 'about' && (
              <ProfileAboutTab
                bio={doctor.bio}
                educationSummary={doctor.education_summary}
                practiceYears={doctor.practice_years}
                professionalPhone={doctor.professional_phone}
                facilities={facilities}
              />
            )}

            {activeTab === 'posts' && user && (
              <ProfilePostsTab
                doctorId={doctor.id}
                currentUserId={user.id}
                emptyTitle="Belum ada postingan"
                emptyDescription="Dokter ini belum membagikan wawasan klinis atau panduan di linimasa."
              />
            )}

            {activeTab === 'discussions' && user && (
              <ProfilePostsTab
                doctorId={doctor.id}
                currentUserId={user.id}
                categoryFilter="DISCUSSION"
                emptyTitle="Belum ada diskusi ilmiah"
                emptyDescription="Dokter ini belum memulai diskusi ilmiah di platform SiKonsul."
              />
            )}

            {activeTab === 'connections' && user && (
              <ProfileConnectionsTab
                doctorId={doctor.id}
                currentUserId={user.id}
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

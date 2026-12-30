import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { formatAuthError } from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';
import { getSupabaseClient } from '@/lib/supabase';
import type { VerifiedDoctorDirectoryItem } from '@/types/database';

interface ProfileConnectionsTabProps {
  doctorId: string;
  /** Currently logged-in user ID — used to show "mutual" badge */
  currentUserId: string;
}

/**
 * Shows accepted connections of a doctor.
 * Fetches peer IDs from doctor_connections, then looks up profiles from verified_doctor_directory.
 */
export function ProfileConnectionsTab({ doctorId, currentUserId }: ProfileConnectionsTabProps) {
  const { messages } = useTranslation();
  const [peers, setPeers] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const client = getSupabaseClient();

      // Get all accepted connections involving this doctor
      const { data: conns, error: connErr } = await client
        .from('doctor_connections')
        .select('requester_id, addressee_id')
        .eq('status', 'ACCEPTED')
        .or(`requester_id.eq.${doctorId},addressee_id.eq.${doctorId}`);

      if (connErr) throw connErr;

      // Extract peer IDs
      const peerIds = (conns ?? [])
        .map((c) => (c.requester_id === doctorId ? c.addressee_id : c.requester_id))
        .filter((id) => id !== currentUserId);

      if (peerIds.length === 0) {
        setPeers([]);
        return;
      }

      // Fetch profiles from verified directory
      const { data: profiles, error: profErr } = await client
        .from('verified_doctor_directory')
        .select('*')
        .in('id', peerIds)
        .order('full_name', { ascending: true });

      if (profErr) throw profErr;
      setPeers((profiles ?? []) as VerifiedDoctorDirectoryItem[]);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [doctorId, currentUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState message="Memuat daftar koneksi..." />;
  if (errorMsg) return <ErrorState message={errorMsg} />;
  if (peers.length === 0) {
    return (
      <EmptyState
        title="Belum ada koneksi"
        description="Dokter ini belum memiliki koneksi yang diterima di SiKonsul."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
      {peers.map((peer) => {
        const name = `${peer.title_prefix} ${peer.full_name}${
          peer.title_suffix ? `, ${peer.title_suffix}` : ''
        }`;
        return (
          <Link
            key={peer.id}
            to={`/doctors/${peer.id}`}
            className="glass-surface rounded-2xl p-gutter-md flex items-start gap-3 hover:shadow-glass-lg transition-shadow group"
          >
            <DoctorAvatar
              src={peer.avatar_url}
              name={name}
              size="lg"
              isOnline={peer.is_available_for_consult}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="font-title text-title-md text-on-surface group-hover:text-primary transition-colors truncate">
                  {name}
                </p>
                <BadgeCheck
                  className="w-4 h-4 text-primary-blue shrink-0"
                  aria-label="Terverifikasi"
                />
              </div>
              <p className="font-body text-body-md text-on-surface-variant truncate">
                {peer.facility_name ?? ''}
                {peer.facility_city ? ` · ${peer.facility_city}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <Badge variant="neutral">{messages.roles[peer.role]}</Badge>
                {peer.specialty_name && (
                  <SpecialtyTag
                    label={peer.specialty_name}
                    accent={peer.specialty_accent ?? 'primary'}
                  />
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

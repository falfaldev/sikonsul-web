import { useEffect, useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchVerifiedRecipientCandidates,
  inviteConsultationSpecialist,
} from '@/features/consultations/consultationService';
import type {
  ConsultationParticipant,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

export interface CaseInvitePanelProps {
  consultationId: string;
  existingParticipants: ConsultationParticipant[];
  onInvited: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

/**
 * Multidisciplinary invitation drawer inside Case Specialists panel (Phase 8).
 */
export function CaseInvitePanel({
  consultationId,
  existingParticipants,
  onInvited,
  onError,
  onSuccess,
}: CaseInvitePanelProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [candidates, setCandidates] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [invitingId, setInvitingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user?.id) return;
    fetchVerifiedRecipientCandidates(user.id)
      .then(setCandidates)
      .catch((err) => onError(formatAuthError(err)));
  }, [open, user?.id, onError]);

  const activeParticipantIds = useMemo(
    () =>
      new Set(
        existingParticipants
          .filter((p) => ['PENDING', 'ACCEPTED'].includes(p.participation_status))
          .map((p) => p.doctor_id),
      ),
    [existingParticipants],
  );

  const availableCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates
      .filter((c) => !activeParticipantIds.has(c.id))
      .filter((c) => {
        if (!q) return true;
        const text = `${c.title_prefix} ${c.full_name} ${c.title_suffix ?? ''} ${c.specialty_name ?? ''}`.toLowerCase();
        return text.includes(q);
      });
  }, [candidates, activeParticipantIds, search]);

  async function handleInvite(doctorId: string) {
    setInvitingId(doctorId);
    try {
      await inviteConsultationSpecialist(consultationId, doctorId);
      onSuccess('Dokter berhasil diundang ke konsultasi multidisiplin.');
      setOpen(false);
      await onInvited();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setInvitingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="w-full"
        onClick={() => setOpen((prev) => !prev)}
      >
        <UserPlus className="w-4 h-4 text-primary" aria-hidden="true" />
        {open ? 'Tutup Panel Undang' : '+ Undang Dokter Lain'}
      </Button>

      {open && (
        <div className="glass-subtle rounded-xl p-3 flex flex-col gap-2">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari dokter untuk multidisiplin..."
          />
          {availableCandidates.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Tidak ada dokter lain yang tersedia untuk diundang.
            </p>
          ) : (
            <ul className="max-h-56 overflow-y-auto flex flex-col gap-2">
              {availableCandidates.map((doc) => {
                const name = `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`;
                return (
                  <li
                    key={doc.id}
                    className="bg-white/80 border border-white rounded-xl p-2 flex items-center justify-between gap-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <DoctorAvatar src={doc.avatar_url} name={name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-label text-label-sm text-on-surface truncate">
                          {name}
                        </p>
                        {doc.specialty_name && (
                          <SpecialtyTag
                            label={doc.specialty_name}
                            accent={doc.specialty_accent ?? 'primary'}
                          />
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={invitingId === doc.id}
                      onClick={() => void handleInvite(doc.id)}
                    >
                      Undang
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

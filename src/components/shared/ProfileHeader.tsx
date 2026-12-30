import { BadgeCheck, BriefcaseMedical, Link2, MapPin, MessageSquare, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n/context';
import type { AccentColor, AccountRole, VerificationStatus } from '@/types/database';

export interface ProfileHeaderProps {
  /** Doctor's user ID */
  doctorId: string;
  avatarUrl: string | null;
  fullName: string;
  titlePrefix: string;
  titleSuffix: string | null;
  role: AccountRole;
  verificationStatus: VerificationStatus;
  specialtyName: string | null;
  specialtyAccent: AccentColor | null;
  facilityName: string | null;
  facilityCity: string | null;
  practiceYears: number | null;
  isAvailableForConsult: boolean;

  /** Stats shown below the name */
  connectionCount?: number;
  postCount?: number;

  /** Whether this is the current user's own profile */
  isOwnProfile?: boolean;

  /** Callbacks for actions (shown only on other-doctor profiles) */
  onConnect?: () => void;
  connectState?: 'none' | 'pending' | 'connected';
  connectBusy?: boolean;

  /** Children for action buttons slot (edit buttons on own profile) */
  actionSlot?: React.ReactNode;

  /** Upload handler for own profile */
  onAvatarUpload?: (file: File) => void;
  avatarUploading?: boolean;
}

/**
 * Reusable Facebook-style profile header:
 * accent cover strip → avatar overlapping cover → name + badges → stats row → action buttons.
 * Used by both /profile (own) and /doctors/:id (peer).
 */
export function ProfileHeader({
  doctorId,
  avatarUrl,
  fullName,
  titlePrefix,
  titleSuffix,
  role,
  verificationStatus,
  specialtyName,
  specialtyAccent,
  facilityName,
  facilityCity,
  practiceYears,
  isAvailableForConsult,
  connectionCount,
  postCount,
  isOwnProfile = false,
  onConnect,
  connectState = 'none',
  connectBusy = false,
  actionSlot,
  onAvatarUpload,
  avatarUploading = false,
}: ProfileHeaderProps) {
  const { messages } = useTranslation();

  const displayName = `${titlePrefix} ${fullName}${titleSuffix ? `, ${titleSuffix}` : ''}`;

  // Map specialty accent to a gradient for the cover
  const coverGradients: Record<string, string> = {
    primary: 'from-blue-400/60 via-blue-300/40 to-transparent',
    mint: 'from-emerald-400/60 via-emerald-300/40 to-transparent',
    lavender: 'from-violet-400/60 via-violet-300/40 to-transparent',
    coral: 'from-rose-400/60 via-rose-300/40 to-transparent',
    neutral: 'from-slate-400/60 via-slate-300/40 to-transparent',
  };
  const gradient = coverGradients[specialtyAccent ?? 'primary'];

  return (
    <div className="glass-surface-strong rounded-2xl overflow-hidden">
      {/* Cover strip */}
      <div className={`h-24 sm:h-32 bg-gradient-to-br ${gradient} relative`}>
        <div className="absolute inset-0 bg-white/20" />
      </div>

      {/* Content area — avatar overlaps cover */}
      <div className="px-5 sm:px-7 pb-5 sm:pb-6">
        {/* Avatar row */}
        <div className="flex items-end justify-between gap-4 -mt-10 sm:-mt-12 mb-4">
          <div className="relative shrink-0">
            <div className="ring-4 ring-white rounded-full">
              <DoctorAvatar
                src={avatarUrl}
                name={displayName}
                size="xl"
                isOnline={isAvailableForConsult}
              />
            </div>
            {/* Upload button on own profile */}
            {isOwnProfile && onAvatarUpload && (
              <>
                <label
                  htmlFor="profile-header-avatar"
                  title="Ganti foto profil"
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary text-on-primary border-2 border-white flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                </label>
                <input
                  id="profile-header-avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={avatarUploading}
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onAvatarUpload(f);
                  }}
                />
                {avatarUploading && (
                  <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
                    <span className="text-white text-[10px] font-semibold">...</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Action buttons — top right */}
          <div className="flex flex-wrap items-center gap-2 pb-1">
            {actionSlot}

            {!isOwnProfile && (
              <>
                <Button asChild variant="primary" size="sm">
                  <Link to={`/consultations/new?doctorId=${doctorId}`}>
                    Ajukan Konsultasi
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/messages?doctorId=${doctorId}`}>
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Pesan
                  </Link>
                </Button>
                {connectState === 'none' && onConnect && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={connectBusy}
                    onClick={onConnect}
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Terhubung
                  </Button>
                )}
                {connectState === 'pending' && (
                  <Badge variant="lavender">Menunggu Persetujuan</Badge>
                )}
                {connectState === 'connected' && (
                  <Badge variant="mint">
                    <Link2 className="w-3 h-3" aria-hidden="true" />
                    Terhubung
                  </Badge>
                )}
              </>
            )}
          </div>
        </div>

        {/* Name + verification */}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-headline text-headline-md text-on-surface">{displayName}</h1>
            {verificationStatus === 'APPROVED' && (
              <BadgeCheck
                className="w-5 h-5 text-primary-blue shrink-0"
                aria-label="Dokter Terverifikasi"
              />
            )}
          </div>

          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{messages.roles[role]}</Badge>
            {specialtyName && (
              <SpecialtyTag label={specialtyName} accent={specialtyAccent ?? 'primary'} />
            )}
            <Badge variant={isAvailableForConsult ? 'mint' : 'coral'}>
              {isAvailableForConsult
                ? messages.profile.availableLabel
                : messages.profile.unavailableLabel}
            </Badge>
          </div>

          {/* Location */}
          {facilityName && (
            <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1.5">
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {facilityName}
                {facilityCity ? ` · ${facilityCity}` : ''}
              </span>
            </p>
          )}

          {/* Stats strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-3 mt-1 border-t border-outline">
            {typeof connectionCount === 'number' && (
              <div className="flex items-center gap-1.5 text-on-surface-variant">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-label-lg text-on-surface tabular-nums">
                  {connectionCount}
                </span>
                <span className="font-body text-body-md">Koneksi</span>
              </div>
            )}
            {typeof postCount === 'number' && (
              <div className="flex items-center gap-1.5 text-on-surface-variant">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
                  <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>
                <span className="font-label text-label-lg text-on-surface tabular-nums">
                  {postCount}
                </span>
                <span className="font-body text-body-md">Postingan</span>
              </div>
            )}
            {practiceYears !== null && practiceYears !== undefined && (
              <div className="flex items-center gap-1.5 text-on-surface-variant">
                <BriefcaseMedical className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-label-lg text-on-surface tabular-nums">
                  {practiceYears}
                </span>
                <span className="font-body text-body-md">Tahun Praktik</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

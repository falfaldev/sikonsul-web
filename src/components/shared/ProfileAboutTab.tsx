import { BriefcaseMedical, Building2, GraduationCap, Pencil, Phone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/i18n/context';
import type { DoctorFacility } from '@/types/database';

interface ProfileAboutTabProps {
  bio: string | null;
  educationSummary: string | null;
  practiceYears: number | null;
  professionalPhone: string | null;
  facilities: DoctorFacility[];
  isAvailableForConsult?: boolean;
  /** Tampilkan tombol Edit — hanya untuk profil sendiri */
  isOwnProfile?: boolean;
  onEditClick?: () => void;
}

/**
 * Read-only "About" tab content — shared between own profile and peer profile views.
 */
export function ProfileAboutTab({
  bio,
  educationSummary,
  practiceYears,
  professionalPhone,
  facilities,
  isAvailableForConsult,
  isOwnProfile = false,
  onEditClick,
}: ProfileAboutTabProps) {
  const { messages } = useTranslation();

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Bio */}
      <section className="glass-surface rounded-2xl p-gutter-md flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">Tentang &amp; Fokus Klinis</h2>
          {isOwnProfile && onEditClick && (
            <button
              type="button"
              onClick={onEditClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-label text-label-sm text-on-surface-variant glass-subtle hover:bg-white hover:text-primary transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              Edit
            </button>
          )}
        </div>
        <p className="font-body text-body-md text-on-surface text-pretty leading-relaxed">
          {bio || (
            <span className="text-on-surface-variant italic">
              {isOwnProfile ? 'Belum ada bio. Klik Edit untuk menambahkan.' : 'Belum ada deskripsi profil yang ditambahkan.'}
            </span>
          )}
        </p>
        {isOwnProfile && typeof isAvailableForConsult === 'boolean' && (
          <div className={`self-start mt-1 px-3 py-1 rounded-full font-label text-label-sm ${isAvailableForConsult ? 'bg-mint-container text-on-mint-container' : 'bg-coral-container text-on-coral-container'}`}>
            {isAvailableForConsult ? '● Tersedia untuk konsultasi' : '● Tidak menerima konsultasi baru'}
          </div>
        )}
      </section>

      {/* Info grid */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        <div className="glass-surface rounded-2xl p-gutter-md flex items-start gap-3">
          <GraduationCap className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-label text-label-sm text-on-surface-variant mb-1">Pendidikan</p>
            <p className="font-body text-body-md text-on-surface">
              {educationSummary || <span className="text-on-surface-variant">—</span>}
            </p>
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-gutter-md flex items-start gap-3">
          <BriefcaseMedical className="w-5 h-5 text-mint shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-label text-label-sm text-on-surface-variant mb-1">
              Pengalaman Praktik
            </p>
            <p className="font-body text-body-md text-on-surface">
              {practiceYears !== null && practiceYears !== undefined
                ? `${practiceYears} tahun`
                : <span className="text-on-surface-variant">—</span>}
            </p>
          </div>
        </div>

        <div className="glass-surface rounded-2xl p-gutter-md flex items-start gap-3">
          <Phone className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-label text-label-sm text-on-surface-variant mb-1">
              Kontak Profesional
            </p>
            <p className="font-body text-body-md text-on-surface break-all">
              {professionalPhone || <span className="text-on-surface-variant">—</span>}
            </p>
          </div>
        </div>
      </section>

      {/* Facilities */}
      {facilities.length > 0 && (
        <section className="glass-surface rounded-2xl p-gutter-md flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Fasilitas Kesehatan Praktik
          </h2>
          <ul className="flex flex-col gap-gutter-sm">
            {facilities.map((df) => {
              const fac = df.facility;
              return (
                <li
                  key={df.id}
                  className="glass-subtle rounded-xl p-gutter-md flex items-start gap-3"
                >
                  <Building2 className="w-4 h-4 text-primary shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-title text-title-md text-on-surface">
                        {fac?.name ?? df.facility_id}
                      </p>
                      {df.is_primary && <Badge variant="mint">Utama</Badge>}
                      {fac?.is_sample_data && <Badge variant="neutral">Data Contoh</Badge>}
                    </div>
                    {fac && (
                      <p className="font-body text-body-md text-on-surface-variant">
                        {messages.facilityTypes[fac.facility_type]} · {fac.city}, {fac.province}
                        {fac.address ? ` — ${fac.address}` : ''}
                      </p>
                    )}
                    {(df.department_or_unit || df.schedule_note) && (
                      <p className="font-label text-label-sm text-on-surface-variant pt-1">
                        {[df.department_or_unit, df.schedule_note].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

import { Calendar, ClipboardList, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/i18n/context';
import type {
  ConsultationCase,
  VerifiedDoctorDirectoryItem,
  VideoMeeting,
} from '@/types/database';

export interface FeedRightSidebarProps {
  recommendedDoctors: VerifiedDoctorDirectoryItem[];
  incomingConsultations?: ConsultationCase[];
  upcomingMeetings?: VideoMeeting[];
}

/**
 * Right rail for Feed & Discussions matching Stitch layout while staying strictly backed by real DB queries.
 */
export function FeedRightSidebar({
  recommendedDoctors,
  incomingConsultations = [],
  upcomingMeetings = [],
}: FeedRightSidebarProps) {
  const { messages } = useTranslation();

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Incoming Consultations Widget */}
      <section
        aria-label="Permintaan konsultasi masuk"
        className="glass-subtle rounded-2xl p-gutter-md flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-md text-on-surface">Konsultasi Masuk</h2>
          <Badge variant="lavender">{incomingConsultations.length}</Badge>
        </div>

        {incomingConsultations.length === 0 ? (
          <div className="flex flex-col gap-2">
            <p className="font-body text-body-md text-on-surface-variant">
              Belum ada permintaan konsultasi masuk yang menunggu respons.
            </p>
            <Link
              to="/consultations"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl btn-logo-primary font-label text-label-sm"
            >
              <ClipboardList className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Buka Ruang Konsultasi</span>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {incomingConsultations.slice(0, 2).map((c) => (
              <div
                key={c.id}
                className="bg-white/80 border border-white rounded-xl p-gutter-md flex flex-col gap-1.5 shadow-sm"
              >
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  #{c.case_code}
                </span>
                <p className="font-label text-label-lg text-on-surface line-clamp-2">
                  {c.title}
                </p>
                <Link
                  to={`/consultations/${c.id}`}
                  className="text-center px-3 py-1.5 rounded-xl btn-logo-primary font-label text-label-sm"
                >
                  Tinjau Permintaan
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recommended Verified Doctors from DB */}
      <section aria-label="Dokter terverifikasi" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-on-surface">Dokter Terverifikasi</h2>
          <Link to="/discover" className="font-label text-label-sm text-primary hover:underline">
            Lihat semua
          </Link>
        </div>

        {recommendedDoctors.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">
            Belum ada dokter terverifikasi lain yang terdaftar.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {recommendedDoctors.map((doc) => {
              const name = `${doc.title_prefix} ${doc.full_name}${doc.title_suffix ? `, ${doc.title_suffix}` : ''}`;
              return (
                <li key={doc.id} className="flex items-center justify-between gap-gutter-sm">
                  <Link
                    to={`/doctors/${doc.id}`}
                    className="flex items-center gap-gutter-sm min-w-0 group"
                  >
                    <DoctorAvatar
                      src={doc.avatar_url}
                      name={name}
                      size="md"
                      isOnline={doc.is_available_for_consult}
                    />
                    <div className="min-w-0">
                      <p className="font-label text-label-lg text-on-surface group-hover:underline truncate">
                        {name}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant truncate">
                        {doc.specialty_name ?? messages.roles[doc.role]}
                        {doc.facility_city ? ` · ${doc.facility_city}` : ''}
                      </p>
                    </div>
                  </Link>
                  <Link
                    to={`/consultations/new?doctorId=${doc.id}`}
                    className="px-2.5 py-1 rounded-xl bg-primary-container text-on-primary-container font-label text-label-sm shrink-0 hover:opacity-90"
                  >
                    Konsul
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Upcoming Video Meetings */}
      <section
        aria-label="Jadwal pertemuan"
        className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-outline"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-on-surface">Pertemuan Terjadwal</h2>
          <Link to="/schedule" className="font-label text-label-sm text-primary hover:underline">
            Lihat jadwal
          </Link>
        </div>

        {upcomingMeetings.length === 0 ? (
          <div className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-2">
            <div className="flex items-center gap-2 text-on-surface-variant">
              <Calendar className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-label-sm">Belum ada pertemuan terjadwal</span>
            </div>
            <Link to="/schedule" className="font-label text-label-sm text-primary hover:underline">
              Jadwalkan Konferensi Video →
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {upcomingMeetings.slice(0, 2).map((m) => (
              <Link
                key={m.id}
                to="/schedule"
                className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-1 hover:bg-white/80 transition-colors"
              >
                <span className="font-mono text-mono-sm text-primary tabular-nums">
                  {new Date(m.scheduled_at).toLocaleString('id-ID')}
                </span>
                <p className="font-label text-label-lg text-on-surface line-clamp-1">{m.title}</p>
                <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1">
                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{m.duration_minutes} menit · Jitsi Meet</span>
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

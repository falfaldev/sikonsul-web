import { ExternalLink, Video, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { VideoMeeting } from '@/types/database';

export interface JitsiRoomModalProps {
  meeting: VideoMeeting;
  jitsiBaseUrl: string;
  displayName: string;
  onClose: () => void;
}

/**
 * Embedded Jitsi Meet video conference room with direct external-tab fallback.
 */
export function JitsiRoomModal({
  meeting,
  jitsiBaseUrl,
  displayName,
  onClose,
}: JitsiRoomModalProps) {
  const safeName = encodeURIComponent(displayName);
  const roomUrl = `${jitsiBaseUrl}/${encodeURIComponent(meeting.room_slug)}#userInfo.displayName="${safeName}"&config.prejoinPageEnabled=true`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Ruang Video: ${meeting.title}`}
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-md flex items-center justify-center p-gutter-md"
    >
      <div className="glass-surface-strong rounded-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden">
        <header className="px-gutter-lg py-3 border-b border-outline flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-primary-container text-primary flex items-center justify-center shrink-0">
              <Video className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md text-on-surface truncate">{meeting.title}</p>
              <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                Room: {meeting.room_slug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={roomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-subtle text-on-surface font-label text-label-sm hover:bg-white transition-colors"
            >
              <span>Buka di Tab Baru</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </a>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              Tutup
            </Button>
          </div>
        </header>

        <div className="flex-1 bg-surface-secondary">
          <iframe
            title={`Jitsi Meet - ${meeting.title}`}
            src={roomUrl}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
}

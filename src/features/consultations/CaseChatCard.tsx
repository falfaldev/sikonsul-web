import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchConsultationMessages,
  sendConsultationMessage,
} from '@/features/consultations/consultationService';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import type { ConsultationMessage, ConsultationStatus } from '@/types/database';

export interface CaseChatCardProps {
  consultationId: string;
  consultationStatus: ConsultationStatus;
  onCaseUpdated: () => Promise<void>;
  onError: (msg: string) => void;
}

/**
 * Real-time private clinical case chat restricted to active ACCEPTED/INITIATOR participants.
 */
export function CaseChatCard({
  consultationId,
  consultationStatus,
  onCaseUpdated,
  onError,
}: CaseChatCardProps) {
  const { user } = useAuth();
  const [messagesList, setMessagesList] = useState<ConsultationMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    try {
      const data = await fetchConsultationMessages(consultationId);
      setMessagesList(data);
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [consultationId, onError]);

  useEffect(() => {
    void loadMessages();

    const client = supabase;
    if (!client) return;
    const channel = client
      .channel(`case-chat-${consultationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'consultation_messages',
          filter: `consultation_id=eq.${consultationId}`,
        },
        () => {
          void loadMessages();
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [consultationId, loadMessages]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const wasAccepted = consultationStatus === 'ACCEPTED';
      await sendConsultationMessage(consultationId, text);
      setText('');
      await loadMessages();
      if (wasAccepted) {
        await onCaseUpdated();
      }
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setSending(false);
    }
  }

  const canSend = ['ACCEPTED', 'IN_PROGRESS'].includes(consultationStatus);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" aria-hidden="true" />
          <CardTitle className="font-headline text-headline-sm">
            Diskusi Privat Kasus (Realtime)
          </CardTitle>
        </div>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          {messagesList.length} pesan
        </span>
      </CardHeader>

      <CardContent className="flex flex-col gap-gutter-md">
        <div className="max-h-80 overflow-y-auto flex flex-col gap-gutter-sm pr-1">
          {loading ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Memuat percakapan kasus...
            </p>
          ) : messagesList.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Belum ada pesan diskusi di ruang kasus ini.
            </p>
          ) : (
            messagesList.map((msg) => {
              const isMine = msg.sender_id === user?.id;
              const senderName = msg.sender
                ? `${msg.sender.title_prefix} ${msg.sender.full_name}${msg.sender.title_suffix ? `, ${msg.sender.title_suffix}` : ''}`
                : 'Dokter';
              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex items-start gap-2.5',
                    isMine ? 'flex-row-reverse' : 'flex-row',
                  )}
                >
                  <DoctorAvatar src={msg.sender?.avatar_url} name={senderName} size="sm" />
                  <div
                    className={cn(
                      'max-w-[80%] rounded-2xl px-3.5 py-2.5',
                      isMine
                        ? 'bg-primary text-on-primary shadow-glass-btn'
                        : 'glass-subtle text-on-surface',
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-label text-label-sm">{senderName}</span>
                      <span className="font-label text-label-sm opacity-75">
                        {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-body text-body-md whitespace-pre-line pt-0.5">
                      {msg.content}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {canSend && (
          <form onSubmit={handleSend} className="flex items-center gap-2 pt-2 border-t border-outline">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Tulis pesan diskusi klinis privat kepada tim kasus..."
            />
            <Button type="submit" variant="primary" disabled={sending || !text.trim()}>
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="sr-only">Kirim Pesan</span>
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

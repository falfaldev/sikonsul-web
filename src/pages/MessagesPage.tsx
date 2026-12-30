import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Plus, Send } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchDirectConversations,
  fetchDirectMessages,
  fetchVerifiedPeersForChat,
  getOrCreateDirectConversation,
  sendDirectMessage,
} from '@/features/messages/directMessageService';
import { useTranslation } from '@/i18n/context';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import type {
  DirectConversationSummary,
  DirectMessage,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

/**
 * Private 1-on-1 doctor messaging workspace (/messages) with Supabase Realtime.
 */
export function MessagesPage() {
  const { messages } = useTranslation();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPeerId = searchParams.get('doctorId');

  const [conversations, setConversations] = useState<DirectConversationSummary[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<DirectMessage[]>([]);
  const [peers, setPeers] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [showNewPicker, setShowNewPicker] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user?.id) return;
    setErrorMsg(null);
    try {
      const [convList, peerList] = await Promise.all([
        fetchDirectConversations(user.id),
        fetchVerifiedPeersForChat(user.id),
      ]);
      setConversations(convList);
      setPeers(peerList);
      setSelectedConvId((prev) => prev ?? convList[0]?.id ?? null);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!initialPeerId || !user?.id) return;
    void getOrCreateDirectConversation(initialPeerId)
      .then((convId) => {
        setSelectedConvId(convId);
        return loadConversations();
      })
      .catch((err) => setErrorMsg(formatAuthError(err)));
  }, [initialPeerId, user?.id, loadConversations]);

  const loadMessages = useCallback(async (convId: string) => {
    setLoadingMessages(true);
    try {
      const list = await fetchDirectMessages(convId);
      setChatMessages(list);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedConvId) {
      setChatMessages([]);
      return;
    }
    void loadMessages(selectedConvId);

    const client = supabase;
    if (!client) return;
    const channel = client
      .channel(`dm-${selectedConvId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
          filter: `conversation_id=eq.${selectedConvId}`,
        },
        () => {
          void loadMessages(selectedConvId);
          void loadConversations();
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [selectedConvId, loadMessages, loadConversations]);

  async function handleStartChatWithPeer(peerId: string) {
    setErrorMsg(null);
    try {
      const convId = await getOrCreateDirectConversation(peerId);
      setShowNewPicker(false);
      await loadConversations();
      setSelectedConvId(convId);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!selectedConvId || !text.trim() || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await sendDirectMessage(selectedConvId, text);
      setText('');
      await Promise.all([loadMessages(selectedConvId), loadConversations()]);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSending(false);
    }
  }

  const activeConversation = conversations.find((c) => c.id === selectedConvId) ?? null;

  return (
    <AppShell mobileTitle={messages.messagesPage.pageTitle}>
      <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              {messages.messagesPage.pageTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.messagesPage.pageSubtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={() => setShowNewPicker((prev) => !prev)}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {messages.messagesPage.startNewChat}
          </Button>
        </header>

        {errorMsg && <ErrorState message={errorMsg} />}

        {showNewPicker && (
          <Card className="p-gutter-md flex flex-col gap-2">
            <p className="font-title text-title-md text-on-surface">
              Pilih Dokter Terverifikasi
            </p>
            {peers.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Belum ada dokter terverifikasi lain.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {peers.map((peer) => {
                  const name = `${peer.title_prefix} ${peer.full_name}${peer.title_suffix ? `, ${peer.title_suffix}` : ''}`;
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => void handleStartChatWithPeer(peer.id)}
                      className="p-2.5 rounded-xl glass-subtle hover:bg-white text-left flex items-center gap-2.5 transition-colors"
                    >
                      <DoctorAvatar src={peer.avatar_url} name={name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-on-surface truncate">
                          {name}
                        </p>
                        <p className="font-label text-label-sm text-on-surface-variant truncate">
                          {peer.specialty_name ?? messages.roles[peer.role]}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {loading ? (
          <LoadingState message="Memuat daftar percakapan privat..." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
            {/* Conversation List */}
            <Card className="lg:col-span-4 p-gutter-md flex flex-col gap-2">
              <h2 className="font-title text-title-md text-on-surface pb-2 border-b border-outline">
                Percakapan ({conversations.length})
              </h2>
              {conversations.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant py-4">
                  Belum ada percakapan. Klik Mulai Percakapan untuk menghubungi dokter lain.
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {conversations.map((conv) => {
                    const peerName = `${conv.peer.title_prefix} ${conv.peer.full_name}${conv.peer.title_suffix ? `, ${conv.peer.title_suffix}` : ''}`;
                    const selected = conv.id === selectedConvId;
                    return (
                      <li key={conv.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedConvId(conv.id)}
                          className={cn(
                            'w-full p-2.5 rounded-xl text-left flex items-center gap-2.5 transition-all',
                            selected
                              ? 'bg-primary text-on-primary shadow-glass-btn'
                              : 'hover:bg-white/70 text-on-surface',
                          )}
                        >
                          <DoctorAvatar
                            src={conv.peer.avatar_url}
                            name={peerName}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-label text-label-lg truncate">{peerName}</p>
                            <p className="font-body text-body-md opacity-75 truncate">
                              {conv.last_message_preview ?? 'Mulai percakapan...'}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Active Chat Window */}
            <Card className="lg:col-span-8 p-gutter-lg flex flex-col justify-between min-h-[460px]">
              {!activeConversation ? (
                <EmptyState
                  title="Pilih percakapan"
                  description="Pilih dokter di panel kiri atau mulai percakapan baru."
                />
              ) : (
                <>
                  <header className="pb-gutter-md border-b border-outline flex items-center gap-3">
                    <DoctorAvatar
                      src={activeConversation.peer.avatar_url}
                      name={`${activeConversation.peer.title_prefix} ${activeConversation.peer.full_name}`}
                      size="md"
                    />
                    <div>
                      <p className="font-title text-title-md text-on-surface">
                        {activeConversation.peer.title_prefix}{' '}
                        {activeConversation.peer.full_name}
                        {activeConversation.peer.title_suffix
                          ? `, ${activeConversation.peer.title_suffix}`
                          : ''}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pesan Privat Terenkripsi Sesi</span>
                      </p>
                    </div>
                  </header>

                  <div className="flex-1 py-gutter-md overflow-y-auto max-h-80 flex flex-col gap-2">
                    {loadingMessages ? (
                      <LoadingState message="Memuat pesan..." />
                    ) : chatMessages.length === 0 ? (
                      <p className="font-body text-body-md text-on-surface-variant text-center py-8">
                        Belum ada pesan. Kirim pesan pertama di bawah.
                      </p>
                    ) : (
                      chatMessages.map((msg) => {
                        const isMine = msg.sender_id === user?.id;
                        return (
                          <div
                            key={msg.id}
                            className={cn(
                              'flex',
                              isMine ? 'justify-end' : 'justify-start',
                            )}
                          >
                            <div
                              className={cn(
                                'max-w-[75%] rounded-2xl px-3.5 py-2.5',
                                isMine
                                  ? 'bg-primary text-on-primary shadow-glass-btn'
                                  : 'glass-subtle text-on-surface',
                              )}
                            >
                              <p className="font-body text-body-md whitespace-pre-line">
                                {msg.content}
                              </p>
                              <p className="font-label text-label-sm opacity-75 text-right pt-1">
                                {new Date(msg.created_at).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form
                    onSubmit={handleSend}
                    className="pt-gutter-md border-t border-outline flex items-center gap-2"
                  >
                    <Input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={messages.messagesPage.inputPlaceholder}
                    />
                    <Button type="submit" variant="primary" disabled={sending || !text.trim()}>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span className="sr-only">Kirim</span>
                    </Button>
                  </form>
                </>
              )}
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}

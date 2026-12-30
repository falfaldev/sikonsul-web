import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/features/notifications/notificationService';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types/database';

function getEntityRoute(item: NotificationItem): string | null {
  if (!item.entity_type) return null;
  if (item.entity_type === 'consultations' && item.entity_id) {
    return `/consultations/${item.entity_id}`;
  }
  if (item.entity_type === 'direct_conversations') {
    return '/messages';
  }
  if (item.entity_type === 'video_meetings') {
    return '/schedule';
  }
  return null;
}

/**
 * Real-time notifications center (/notifications).
 */
export function NotificationsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadItems = useCallback(async () => {
    if (!user?.id) return;
    setErrorMsg(null);
    try {
      const data = await fetchNotifications(user.id);
      setItems(data);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadItems();

    const client = supabase;
    if (!client || !user?.id) return;

    const channel = client
      .channel(`notif-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          void loadItems();
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [user?.id, loadItems]);

  async function handleMarkRead(id: string) {
    try {
      await markNotificationRead(id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    }
  }

  async function handleMarkAllRead() {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = items.filter((n) => !n.is_read).length;
  const visibleItems = filterUnread ? items.filter((n) => !n.is_read) : items;

  return (
    <AppShell
      mobileTitle="Notifikasi"
      counts={{ notifications: unreadCount }}
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
                Notifikasi
              </h1>
              {unreadCount > 0 && <Badge variant="numeric-coral">{unreadCount}</Badge>}
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Pembaruan konsultasi klinis, pesan privat, undangan multidisiplin, dan jadwal video
              meeting.
            </p>
          </div>

          {unreadCount > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void handleMarkAllRead()}
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              Tandai Semua Dibaca
            </Button>
          )}
        </header>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterUnread(false)}
            className={`px-4 py-1.5 rounded-full font-label text-label-sm transition-all ${
              !filterUnread
                ? 'btn-logo-primary'
                : 'glass-subtle text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterUnread(true)}
            className={`px-4 py-1.5 rounded-full font-label text-label-sm transition-all ${
              filterUnread
                ? 'btn-logo-primary'
                : 'glass-subtle text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>

        {errorMsg && <ErrorState message={errorMsg} />}

        {loading ? (
          <LoadingState message="Memuat notifikasi..." />
        ) : visibleItems.length === 0 ? (
          <EmptyState
            title="Tidak ada notifikasi"
            description="Notifikasi aktivitas klinis dan kolaborasi Anda akan muncul di sini secara realtime."
          />
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {visibleItems.map((item) => {
              const targetRoute = getEntityRoute(item);
              return (
                <Card
                  key={item.id}
                  className={cn(
                    'p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                    !item.is_read && 'border-primary/40 ring-1 ring-primary/20',
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={cn(
                        'w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5',
                        item.is_read
                          ? 'glass-subtle text-on-surface-variant'
                          : 'bg-primary-container text-primary',
                      )}
                    >
                      <Bell className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-title text-title-md text-on-surface">{item.title}</p>
                        {!item.is_read && <Badge variant="primary">Baru</Badge>}
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant">
                        {item.body}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant pt-1">
                        {new Date(item.created_at).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!item.is_read && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleMarkRead(item.id)}
                      >
                        Tandai Dibaca
                      </Button>
                    )}
                    {targetRoute && (
                      <Button
                        asChild
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (!item.is_read) void handleMarkRead(item.id);
                        }}
                      >
                        <Link to={targetRoute}>
                          Buka
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

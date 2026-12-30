import { getSupabaseClient } from '@/lib/supabase';
import type { NotificationItem } from '@/types/database';

export async function fetchNotifications(recipientId: string, page = 0, pageSize = 30): Promise<NotificationItem[]> {
  const client = getSupabaseClient();
  const from = page * pageSize;
  const to = from + pageSize - 1;
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('recipient_id', recipientId)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (error) throw error;
  return (data ?? []) as NotificationItem[];
}

export async function fetchUnreadNotificationCount(recipientId: string): Promise<number> {
  const client = getSupabaseClient();
  const { count, error } = await client
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', recipientId)
    .eq('is_read', false);

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);

  if (error) throw error;
}

export async function markAllNotificationsRead(): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('mark_all_notifications_read');
  if (error) throw error;
}

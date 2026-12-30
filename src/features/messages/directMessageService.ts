import { getSupabaseClient } from '@/lib/supabase';
import type {
  DirectConversationSummary,
  DirectMessage,
  PostAuthorSummary,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

export async function fetchDirectConversations(
  currentUserId: string,
): Promise<DirectConversationSummary[]> {
  const client = getSupabaseClient();
  const { data: convRows, error: convErr } = await client
    .from('direct_conversations')
    .select('*')
    .order('last_message_at', { ascending: false });

  if (convErr) throw convErr;
  const rawConvs = convRows ?? [];
  if (rawConvs.length === 0) return [];

  const convIds = rawConvs.map((c) => c.id);

  const [membersRes, lastMsgsRes] = await Promise.all([
    client
      .from('direct_conversation_members')
      .select(
        `
        conversation_id,
        doctor_id,
        doctor:profiles!direct_conversation_members_doctor_id_fkey(
          id, full_name, title_prefix, title_suffix, role, avatar_url
        )
      `,
      )
      .in('conversation_id', convIds)
      .neq('doctor_id', currentUserId),
    client
      .from('direct_messages')
      .select('conversation_id, content, created_at')
      .in('conversation_id', convIds)
      .order('created_at', { ascending: false }),
  ]);

  if (membersRes.error) throw membersRes.error;
  if (lastMsgsRes.error) throw lastMsgsRes.error;

  const peerByConv = new Map<string, PostAuthorSummary>();
  for (const m of membersRes.data ?? []) {
    const peer = m.doctor as unknown as PostAuthorSummary | null;
    if (peer) {
      peerByConv.set(m.conversation_id, peer);
    }
  }

  const lastMsgByConv = new Map<string, string>();
  for (const msg of lastMsgsRes.data ?? []) {
    if (!lastMsgByConv.has(msg.conversation_id)) {
      lastMsgByConv.set(msg.conversation_id, msg.content);
    }
  }

  return rawConvs
    .map((c) => {
      const peer = peerByConv.get(c.id);
      if (!peer) return null;
      return {
        ...c,
        peer,
        last_message_preview: lastMsgByConv.get(c.id) ?? null,
      } satisfies DirectConversationSummary;
    })
    .filter((item): item is DirectConversationSummary => item !== null);
}

export async function fetchDirectMessages(conversationId: string): Promise<DirectMessage[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('direct_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as DirectMessage[];
}

export async function getOrCreateDirectConversation(peerDoctorId: string): Promise<string> {
  const client = getSupabaseClient();
  const { data, error } = await client.rpc('get_or_create_direct_conversation', {
    p_peer_doctor_id: peerDoctorId,
  });
  if (error) throw error;
  return String(data);
}

export async function sendDirectMessage(
  conversationId: string,
  content: string,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('send_direct_message', {
    p_conversation_id: conversationId,
    p_content: content,
  });
  if (error) throw error;
}

export async function fetchVerifiedPeersForChat(
  currentUserId: string,
): Promise<VerifiedDoctorDirectoryItem[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('verified_doctor_directory')
    .select('*')
    .neq('id', currentUserId)
    .order('full_name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as VerifiedDoctorDirectoryItem[];
}

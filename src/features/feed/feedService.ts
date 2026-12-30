import { getSupabaseClient } from '@/lib/supabase';
import type {
  FeedPostItem,
  PostAuthorSummary,
  PostCategory,
  PostCommentItem,
  Specialty,
  VerifiedDoctorDirectoryItem,
} from '@/types/database';

const ALLOWED_MEDIA_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB

export function validatePostMediaFile(file: File): string | null {
  if (!ALLOWED_MEDIA_TYPES.has(file.type)) {
    return 'Format gambar harus JPG, PNG, atau WebP.';
  }
  if (file.size > MAX_MEDIA_BYTES) {
    return 'Ukuran setiap gambar maksimal 5 MB.';
  }
  return null;
}

export async function fetchFeedSpecialties(): Promise<Specialty[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('specialties')
    .select('*')
    .eq('is_active', true)
    .order('category', { ascending: true })
    .order('name', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Specialty[];
}

export async function fetchRecommendedDoctors(
  currentUserId: string,
  limit = 4,
): Promise<VerifiedDoctorDirectoryItem[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from('verified_doctor_directory')
    .select('*')
    .neq('id', currentUserId)
    .order('verified_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as VerifiedDoctorDirectoryItem[];
}

export async function fetchFeedPosts(params: {
  currentUserId: string;
  category?: PostCategory;
  specialtyId?: string;
  authorId?: string;
}): Promise<FeedPostItem[]> {
  const client = getSupabaseClient();

  let query = client
    .from('posts')
    .select(
      `
      *,
      author:profiles!posts_author_id_fkey(
        id,
        full_name,
        title_prefix,
        title_suffix,
        role,
        avatar_url,
        facility:facilities(id, name, city)
      ),
      specialty:specialties(id, name, slug, category, accent_color)
    `,
    )
    .order('created_at', { ascending: false })
    .limit(50);

  if (params.category) {
    query = query.eq('category', params.category);
  }
  if (params.specialtyId) {
    query = query.eq('specialty_id', params.specialtyId);
  }
  if (params.authorId) {
    query = query.eq('author_id', params.authorId);
  }

  const { data: postRows, error: postError } = await query;
  if (postError) throw postError;

  const rawPosts = (postRows ?? []) as Array<{
    id: string;
    author_id: string;
    category: PostCategory;
    specialty_id: string | null;
    title: string | null;
    content: string;
    media_paths: string[] | null;
    anonymization_confirmed: boolean;
    created_at: string;
    updated_at: string;
    author?: PostAuthorSummary | null;
    specialty?: FeedPostItem['specialty'];
  }>;

  if (rawPosts.length === 0) return [];

  const postIds = rawPosts.map((p) => p.id);

  const [reactionsRes, bookmarksRes, commentsRes] = await Promise.all([
    client.from('post_reactions').select('post_id, user_id').in('post_id', postIds),
    client
      .from('post_bookmarks')
      .select('post_id')
      .eq('user_id', params.currentUserId)
      .in('post_id', postIds),
    client
      .from('post_comments')
      .select(
        `
        *,
        author:profiles!post_comments_author_id_fkey(
          id,
          full_name,
          title_prefix,
          title_suffix,
          role,
          avatar_url
        )
      `,
      )
      .in('post_id', postIds)
      .order('created_at', { ascending: true }),
  ]);

  if (reactionsRes.error) throw reactionsRes.error;
  if (bookmarksRes.error) throw bookmarksRes.error;
  if (commentsRes.error) throw commentsRes.error;

  const reactionCounts = new Map<string, number>();
  const userReactedSet = new Set<string>();
  for (const r of reactionsRes.data ?? []) {
    reactionCounts.set(r.post_id, (reactionCounts.get(r.post_id) ?? 0) + 1);
    if (r.user_id === params.currentUserId) {
      userReactedSet.add(r.post_id);
    }
  }

  const bookmarkedSet = new Set<string>((bookmarksRes.data ?? []).map((b) => b.post_id));

  const commentsByPost = new Map<string, PostCommentItem[]>();
  for (const c of (commentsRes.data ?? []) as PostCommentItem[]) {
    const arr = commentsByPost.get(c.post_id) ?? [];
    arr.push(c);
    commentsByPost.set(c.post_id, arr);
  }

  // Resolve signed URLs for all media paths in batch
  const allMediaPaths = rawPosts.flatMap((p) => p.media_paths ?? []).filter(Boolean);
  const signedUrlMap = new Map<string, string>();
  if (allMediaPaths.length > 0) {
    const { data: signedList } = await client.storage
      .from('post-media')
      .createSignedUrls(allMediaPaths, 3600);
    for (const item of signedList ?? []) {
      if (item.path && item.signedUrl) {
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

  return rawPosts.map((p) => {
    const paths = p.media_paths ?? [];
    return {
      ...p,
      media_paths: paths,
      signed_media_urls: paths
        .map((path) => signedUrlMap.get(path))
        .filter((u): u is string => Boolean(u)),
      reaction_count: reactionCounts.get(p.id) ?? 0,
      has_reacted: userReactedSet.has(p.id),
      is_bookmarked: bookmarkedSet.has(p.id),
      comments: commentsByPost.get(p.id) ?? [],
    };
  });
}

export async function createFeedPost(params: {
  authorId: string;
  category: PostCategory;
  specialtyId: string | null;
  title?: string;
  content: string;
  files?: File[];
  anonymizationConfirmed: boolean;
}): Promise<void> {
  if (!params.anonymizationConfirmed) {
    throw new Error(
      'Anda wajib mengonfirmasi bahwa unggahan bersifat edukatif/anonim tanpa identitas pasien.',
    );
  }

  const trimmedContent = params.content.trim();
  if (!trimmedContent) {
    throw new Error('Isi unggahan tidak boleh kosong.');
  }

  const files = params.files ?? [];
  for (const file of files) {
    const fileErr = validatePostMediaFile(file);
    if (fileErr) throw new Error(fileErr);
  }

  const client = getSupabaseClient();
  const uploadedPaths: string[] = [];

  try {
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
      const unique =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const path = `${params.authorId}/${unique}.${ext}`;

      const { error: uploadErr } = await client.storage
        .from('post-media')
        .upload(path, file, { upsert: false, contentType: file.type });

      if (uploadErr) throw uploadErr;
      uploadedPaths.push(path);
    }

    const { error: insertErr } = await client.from('posts').insert({
      author_id: params.authorId,
      category: params.category,
      specialty_id: params.specialtyId || null,
      title: params.title?.trim() || null,
      content: trimmedContent,
      media_paths: uploadedPaths,
      anonymization_confirmed: true,
    });

    if (insertErr) throw insertErr;
  } catch (err) {
    if (uploadedPaths.length > 0) {
      await client.storage.from('post-media').remove(uploadedPaths);
    }
    throw err;
  }
}

export async function deleteFeedPost(postId: string, mediaPaths: string[]): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('posts').delete().eq('id', postId);
  if (error) throw error;

  if (mediaPaths.length > 0) {
    await client.storage.from('post-media').remove(mediaPaths);
  }
}

export async function togglePostReaction(params: {
  postId: string;
  userId: string;
  currentlyReacted: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  if (params.currentlyReacted) {
    const { error } = await client
      .from('post_reactions')
      .delete()
      .eq('post_id', params.postId)
      .eq('user_id', params.userId);
    if (error) throw error;
  } else {
    const { error } = await client.from('post_reactions').insert({
      post_id: params.postId,
      user_id: params.userId,
      reaction_type: 'HELPFUL',
    });
    if (error) throw error;
  }
}

export async function togglePostBookmark(params: {
  postId: string;
  userId: string;
  currentlyBookmarked: boolean;
}): Promise<void> {
  const client = getSupabaseClient();
  if (params.currentlyBookmarked) {
    const { error } = await client
      .from('post_bookmarks')
      .delete()
      .eq('post_id', params.postId)
      .eq('user_id', params.userId);
    if (error) throw error;
  } else {
    const { error } = await client.from('post_bookmarks').insert({
      post_id: params.postId,
      user_id: params.userId,
    });
    if (error) throw error;
  }
}

export async function createPostComment(params: {
  postId: string;
  authorId: string;
  content: string;
}): Promise<void> {
  const trimmed = params.content.trim();
  if (!trimmed) {
    throw new Error('Komentar tidak boleh kosong.');
  }
  const client = getSupabaseClient();
  const { error } = await client.from('post_comments').insert({
    post_id: params.postId,
    author_id: params.authorId,
    content: trimmed,
  });
  if (error) throw error;
}

export async function deletePostComment(commentId: string): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.from('post_comments').delete().eq('id', commentId);
  if (error) throw error;
}

/**
 * Fetch all public posts authored by a specific doctor.
 * Used to display activity on a doctor's profile page.
 */
export async function fetchPostsByAuthor(
  authorId: string,
  currentUserId: string,
  categoryFilter?: PostCategory,
): Promise<FeedPostItem[]> {
  return fetchFeedPosts({
    currentUserId,
    category: categoryFilter,
    authorId,
  });
}

/**
 * Count accepted connections for a doctor.
 */
export async function fetchDoctorConnectionCount(doctorId: string): Promise<number> {
  const client = getSupabaseClient();
  const { count, error } = await client
    .from('doctor_connections')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'ACCEPTED')
    .or(`requester_id.eq.${doctorId},addressee_id.eq.${doctorId}`);

  if (error) throw error;
  return count ?? 0;
}

/**
 * Count total public posts by a doctor.
 */
export async function fetchDoctorPostCount(doctorId: string): Promise<number> {
  const client = getSupabaseClient();
  const { count, error } = await client
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('author_id', doctorId);

  if (error) throw error;
  return count ?? 0;
}

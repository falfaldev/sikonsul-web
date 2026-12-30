import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/StateFeedback';
import { FeedPostCard } from '@/features/feed/FeedPostCard';
import {
  fetchPostsByAuthor,
} from '@/features/feed/feedService';
import { formatAuthError } from '@/features/auth/verificationService';
import type { FeedPostItem, PostCategory } from '@/types/database';

interface ProfilePostsTabProps {
  /** ID of the doctor whose posts to show */
  doctorId: string;
  /** Currently logged-in user's ID (for reactions/bookmarks) */
  currentUserId: string;
  /** If set, only fetch posts of that category */
  categoryFilter?: PostCategory;
  /** Label shown when list is empty */
  emptyTitle: string;
  emptyDescription: string;
}

/**
 * Fetches and renders feed posts authored by a specific doctor.
 * Reuses FeedPostCard so reactions/comments/bookmarks all work normally.
 */
export function ProfilePostsTab({
  doctorId,
  currentUserId,
  categoryFilter,
  emptyTitle,
  emptyDescription,
}: ProfilePostsTabProps) {
  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const data = await fetchPostsByAuthor(doctorId, currentUserId, categoryFilter);
      setPosts(data);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [doctorId, currentUserId, categoryFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState message="Memuat postingan..." />;
  if (errorMsg) return <ErrorState message={errorMsg} />;
  if (posts.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {posts.map((post) => (
        <FeedPostCard
          key={post.id}
          post={post}
          onChanged={load}
          onError={(msg) => setErrorMsg(msg)}
        />
      ))}
    </div>
  );
}

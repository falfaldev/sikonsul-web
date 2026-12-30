import { useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Heart,
  MessageCircle,
  Send,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  createPostComment,
  deleteFeedPost,
  deletePostComment,
  togglePostBookmark,
  togglePostReaction,
} from '@/features/feed/feedService';
import { useTranslation } from '@/i18n/context';
import { cn } from '@/lib/utils';
import type { FeedPostItem } from '@/types/database';

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Date(isoDate).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export interface FeedPostCardProps {
  post: FeedPostItem;
  onChanged: () => Promise<void>;
  onError: (message: string) => void;
}

/**
 * Stitch-aligned post card supporting reaction toggle, bookmark toggle,
 * inline peer comments, and author post/comment deletion.
 */
export function FeedPostCard({ post, onChanged, onError }: FeedPostCardProps) {
  const { messages } = useTranslation();
  const { user } = useAuth();

  const [showComments, setShowComments] = useState(post.comments.length > 0);
  const [commentText, setCommentText] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const author = post.author;
  const authorName = author
    ? `${author.title_prefix} ${author.full_name}${author.title_suffix ? `, ${author.title_suffix}` : ''}`
    : 'Dokter SiKonsul';
  const isOwner = user?.id === post.author_id;

  async function handleReaction() {
    if (!user || busyAction) return;
    setBusyAction(true);
    try {
      await togglePostReaction({
        postId: post.id,
        userId: user.id,
        currentlyReacted: post.has_reacted,
      });
      await onChanged();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleBookmark() {
    if (!user || busyAction) return;
    setBusyAction(true);
    try {
      await togglePostBookmark({
        postId: post.id,
        userId: user.id,
        currentlyBookmarked: post.is_bookmarked,
      });
      await onChanged();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeletePost() {
    if (!isOwner || busyAction) return;
    setBusyAction(true);
    try {
      await deleteFeedPost(post.id, post.media_paths);
      setConfirmDeleteOpen(false);
      await onChanged();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCommentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user || !commentText.trim() || busyAction) return;
    setBusyAction(true);
    try {
      await createPostComment({
        postId: post.id,
        authorId: user.id,
        content: commentText,
      });
      setCommentText('');
      setShowComments(true);
      await onChanged();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (busyAction) return;
    setBusyAction(true);
    try {
      await deletePostComment(commentId);
      await onChanged();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <Card className="overflow-hidden flex flex-col">
      <header className="p-gutter-lg pb-gutter-md flex items-start justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md min-w-0">
          <Link to={`/doctors/${post.author_id}`} className="shrink-0">
            <DoctorAvatar src={author?.avatar_url} name={authorName} size="lg" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                to={`/doctors/${post.author_id}`}
                className="font-title text-title-md text-on-surface hover:underline"
              >
                {authorName}
              </Link>
              <BadgeCheck
                className="w-4 h-4 text-primary-blue shrink-0"
                aria-label="Dokter Terverifikasi"
              />
            </div>
            <p className="font-body text-body-md text-on-surface-variant truncate">
              {author?.facility?.name ? `${author.facility.name} · ` : ''}
              {formatRelativeTime(post.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {post.specialty && (
            <SpecialtyTag
              label={post.specialty.name}
              accent={post.specialty.accent_color}
            />
          )}
          <Badge variant="neutral">{messages.feed.categories[post.category]}</Badge>
          {isOwner && (
            <button
              type="button"
              aria-label="Hapus unggahan"
              disabled={busyAction}
              onClick={() => setConfirmDeleteOpen(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-coral-container hover:text-on-coral-container transition-colors"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <div className="px-gutter-lg pb-gutter-md flex flex-col gap-gutter-xs">
        {post.title && (
          <h3 className="font-headline text-headline-sm text-on-surface">{post.title}</h3>
        )}
        <p className="font-body text-body-md text-on-surface whitespace-pre-line text-pretty">
          {post.content}
        </p>
      </div>

      {post.signed_media_urls.length > 0 && (
        <div
          className={cn(
            'px-gutter-lg grid gap-2',
            post.signed_media_urls.length > 1 ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {post.signed_media_urls.map((url, idx) => (
              <img
                key={`${post.id}-media-${idx}`}
                src={url}
                alt={`Lampiran edukasi medis ${idx + 1}`}
                className="w-full aspect-video object-cover rounded-xl border border-white/80 bg-white/40"
              />
          ))}
        </div>
      )}

      <footer className="p-gutter-lg pt-gutter-md flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => void handleReaction()}
              className={cn(
                'inline-flex items-center gap-1.5 font-label text-label-lg transition-colors duration-state-change',
                post.has_reacted
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-primary',
              )}
            >
              <Heart
                className={cn('w-4 h-4', post.has_reacted && 'fill-current')}
                aria-hidden="true"
              />
              <span className="tabular-nums">{post.reaction_count}</span>
              <span className="sr-only">Bermanfaat</span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              <span className="tabular-nums">{post.comments.length}</span>
              <span className="sr-only">Tanggapan</span>
            </button>
          </div>

          <button
            type="button"
            aria-label={post.is_bookmarked ? 'Hapus dari tersimpan' : 'Simpan unggahan'}
            disabled={busyAction}
            onClick={() => void handleBookmark()}
            className={cn(
              'inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors duration-state-change',
              post.is_bookmarked
                ? 'bg-primary-container text-primary'
                : 'text-on-surface-variant hover:bg-surface-secondary hover:text-on-surface',
            )}
          >
            <Bookmark
              className={cn('w-4 h-4', post.is_bookmarked && 'fill-current')}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Comments Section */}
        {showComments && (
          <div className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-sm">
            {post.comments.map((comment) => {
              const cAuthor = comment.author;
              const cName = cAuthor
                ? `${cAuthor.title_prefix} ${cAuthor.full_name}${cAuthor.title_suffix ? `, ${cAuthor.title_suffix}` : ''}`
                : 'Dokter';
              const canDeleteComment = user?.id === comment.author_id;
              return (
                <div key={comment.id} className="flex items-start gap-gutter-sm">
                  <DoctorAvatar src={cAuthor?.avatar_url} name={cName} size="sm" />
                  <div className="glass-subtle rounded-xl px-3.5 py-2.5 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/doctors/${comment.author_id}`}
                        className="font-label text-label-sm text-on-surface hover:underline truncate"
                      >
                        {cName}
                      </Link>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {formatRelativeTime(comment.created_at)}
                        </span>
                        {canDeleteComment && (
                          <button
                            type="button"
                            aria-label="Hapus komentar"
                            onClick={() => void handleDeleteComment(comment.id)}
                            className="text-on-surface-variant hover:text-error"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line">
                      {comment.content}
                    </p>
                  </div>
                </div>
              );
            })}

            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-1">
              <Input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Tulis tanggapan atau komentar..."
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={busyAction || !commentText.trim()}
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span className="sr-only">Kirim</span>
              </Button>
            </form>
          </div>
        )}
      </footer>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Hapus Unggahan Publik?"
        description="Unggahan beserta seluruh komentar dan lampiran medianya akan dihapus secara permanen."
        confirmLabel="Hapus Unggahan"
        destructive
        loading={busyAction}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDeletePost()}
      />
    </Card>
  );
}

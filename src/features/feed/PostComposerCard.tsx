import { useState, type FormEvent } from 'react';
import {
  Image as ImageIcon,
  PenSquare,
  ShieldAlert,
  X,
} from 'lucide-react';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { ErrorState } from '@/components/shared/StateFeedback';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import { createFeedPost, validatePostMediaFile } from '@/features/feed/feedService';
import { useTranslation } from '@/i18n/context';
import type { PostCategory, Specialty } from '@/types/database';

export interface PostComposerCardProps {
  specialties: Specialty[];
  lockedCategory?: PostCategory;
  onPostCreated: () => Promise<void>;
}

/**
 * Ultra-slim single-row composer bar on the feed that opens a frosted glass modal when composing.
 */
export function PostComposerCard({
  specialties,
  lockedCategory,
  onPostCreated,
}: PostComposerCardProps) {
  const { messages } = useTranslation();
  const { user, profile } = useAuth();

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<PostCategory>(lockedCategory ?? 'INSIGHT');
  const [specialtyId, setSpecialtyId] = useState<string>(profile?.specialty_id ?? '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [anonymizedConfirmed, setAnonymizedConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!user || !profile) return null;

  const displayName = `${profile.title_prefix} ${profile.full_name}`;
  const activeCategory = lockedCategory ?? category;
  const showTitleInput = activeCategory === 'DISCUSSION' || activeCategory === 'GUIDELINE';

  function openComposer(presetCategory?: PostCategory) {
    if (presetCategory && !lockedCategory) {
      setCategory(presetCategory);
    }
    setOpen(true);
  }

  function handleClose() {
    setOpen(false);
    setErrorMsg(null);
  }

  function handleFilesSelected(selectedList: FileList | null) {
    if (!selectedList) return;
    setErrorMsg(null);
    const incoming = Array.from(selectedList).slice(0, 4 - files.length);
    for (const f of incoming) {
      const err = validatePostMediaFile(f);
      if (err) {
        setErrorMsg(err);
        return;
      }
    }
    setFiles((prev) => [...prev, ...incoming].slice(0, 4));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);

    if (!content.trim()) {
      setErrorMsg('Isi unggahan tidak boleh kosong.');
      return;
    }
    if (activeCategory === 'DISCUSSION' && !title.trim()) {
      setErrorMsg('Judul topik diskusi wajib diisi.');
      return;
    }
    if (!anonymizedConfirmed) {
      setErrorMsg(
        'Centang konfirmasi anonimitas untuk memastikan tidak ada identitas pasien yang dipublikasikan.',
      );
      return;
    }

    setSubmitting(true);
    try {
      await createFeedPost({
        authorId: user.id,
        category: activeCategory,
        specialtyId: specialtyId || null,
        title: showTitleInput ? title : undefined,
        content,
        files,
        anonymizationConfirmed: anonymizedConfirmed,
      });
      setTitle('');
      setContent('');
      setFiles([]);
      setAnonymizedConfirmed(false);
      setOpen(false);
      await onPostCreated();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Slim Single-Row Trigger Bar */}
      <Card className="px-3.5 py-2.5 flex items-center gap-2.5">
        <DoctorAvatar src={profile.avatar_url} name={displayName} size="sm" />

        <button
          type="button"
          onClick={() => openComposer()}
          className="flex-1 text-left px-3.5 py-2 rounded-full glass-input text-on-surface-variant hover:bg-white/95 hover:text-on-surface font-body text-body-md transition-all truncate"
        >
          {lockedCategory === 'DISCUSSION'
            ? 'Mulai topik diskusi ilmiah anonim...'
            : 'Bagikan wawasan atau diskusi medis...'}
        </button>

        <button
          type="button"
          aria-label="Unggah foto atau media"
          onClick={() => openComposer('INSIGHT')}
          className="w-9 h-9 rounded-xl glass-subtle text-primary hover:bg-white flex items-center justify-center shrink-0 transition-colors"
        >
          <ImageIcon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>

        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => openComposer()}
          className="shrink-0"
        >
          <PenSquare className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Buat</span>
        </Button>
      </Card>

      {/* Frosted Glass Create Post Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Buat Unggahan Publik"
          className="fixed inset-0 z-50 bg-on-surface/35 backdrop-blur-md flex items-center justify-center p-gutter-md"
        >
          <div className="glass-surface-strong rounded-2xl w-full max-w-xl p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline">
              <div className="flex items-center gap-2.5">
                <DoctorAvatar src={profile.avatar_url} name={displayName} size="sm" />
                <div>
                  <p className="font-title text-title-md text-on-surface">{displayName}</p>
                  <p className="font-label text-label-sm text-on-surface-variant">
                    Publik · Khusus konten edukasi/anonim
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={handleClose}
                className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-white/75"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
              {!lockedCategory && (
                <div className="flex flex-wrap items-center gap-2">
                  {(['INSIGHT', 'GUIDELINE', 'DISCUSSION'] as PostCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-full font-label text-label-sm transition-all ${
                        category === cat
                          ? 'btn-logo-primary'
                          : 'glass-subtle text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {messages.feed.categories[cat]}
                    </button>
                  ))}
                </div>
              )}

              {showTitleInput && (
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={messages.feed.composerTitlePlaceholder}
                  required={activeCategory === 'DISCUSSION'}
                />
              )}

              <Textarea
                rows={4}
                autoFocus
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={messages.feed.composerPlaceholder}
                className="resize-none"
              />

              {files.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {files.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle font-label text-label-sm text-on-surface"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      <span className="max-w-[160px] truncate">{file.name}</span>
                      <button
                        type="button"
                        aria-label={`Hapus ${file.name}`}
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-on-surface-variant hover:text-error"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <label className="flex items-start gap-2.5 glass-subtle rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymizedConfirmed}
                  onChange={(e) => setAnonymizedConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-outline-strong text-primary"
                />
                <span className="font-label text-label-sm text-on-surface-variant">
                  {messages.feed.anonymityCheckbox}
                </span>
              </label>

              {errorMsg && <ErrorState message={errorMsg} />}

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2 border-t border-outline">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor="feed-media-input"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle text-on-surface-variant hover:text-primary font-label text-label-sm cursor-pointer transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-primary" strokeWidth={1.75} aria-hidden="true" />
                    <span>Gambar ({files.length}/4)</span>
                  </label>
                  <input
                    id="feed-media-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={files.length >= 4}
                    className="sr-only"
                    onChange={(e) => {
                      handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }}
                  />

                  <Select
                    aria-label="Pilih spesialisasi topik"
                    value={specialtyId}
                    onChange={(e) => setSpecialtyId(e.target.value)}
                    className="w-auto py-1.5 text-label-sm"
                  >
                    <option value="">Umum / Lintas Disiplin</option>
                    {specialties.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>

                  <span className="hidden sm:inline-flex items-center gap-1 text-label-sm text-on-surface-variant">
                    <ShieldAlert className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>Anonim</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
                    Batal
                  </Button>
                  <Button type="submit" variant="primary" disabled={submitting}>
                    {submitting ? messages.feed.publishing : messages.feed.publishButton}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

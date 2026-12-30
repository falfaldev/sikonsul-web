import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Eye, FileText, Paperclip, Trash2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  createCaseAttachmentSignedUrl,
  deleteConsultationAttachment,
  fetchConsultationAttachments,
  uploadConsultationAttachment,
} from '@/features/consultations/consultationService';
import type { ConsultationAttachment, ConsultationStatus } from '@/types/database';

export interface CaseAttachmentsCardProps {
  consultationId: string;
  consultationStatus: ConsultationStatus;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Private clinical case attachments manager backed by private Storage bucket & short-lived Signed URLs.
 * Supports inline image preview and new-tab PDF viewing.
 */
export function CaseAttachmentsCard({
  consultationId,
  consultationStatus,
  onError,
  onSuccess,
}: CaseAttachmentsCardProps) {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState<ConsultationAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState<string | null>(null);

  const loadAttachments = useCallback(async () => {
    try {
      const data = await fetchConsultationAttachments(consultationId);
      setAttachments(data);
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [consultationId, onError]);

  useEffect(() => {
    void loadAttachments();
  }, [loadAttachments]);

  const canModify = ['ACCEPTED', 'IN_PROGRESS'].includes(consultationStatus);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!user || !file || uploading) return;
    setUploading(true);
    try {
      await uploadConsultationAttachment({
        consultationId,
        userId: user.id,
        file,
        description,
      });
      setFile(null);
      setDescription('');
      onSuccess('Lampiran klinis berhasil diunggah ke ruang privat kasus.');
      await loadAttachments();
    } catch (err) {
      onError(formatAuthError(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleOpen(filePath: string, fileName: string, mimeType: string) {
    try {
      const url = await createCaseAttachmentSignedUrl(filePath);
      const isImage = mimeType.startsWith('image/');
      if (isImage) {
        setPreviewUrl(url);
        setPreviewName(fileName);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      onError(formatAuthError(err));
    }
  }

  async function handleDelete(item: ConsultationAttachment) {
    try {
      await deleteConsultationAttachment(item.id, item.file_path);
      onSuccess('Lampiran berhasil dihapus.');
      await loadAttachments();
    } catch (err) {
      onError(formatAuthError(err));
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-primary" aria-hidden="true" />
          <CardTitle className="font-headline text-headline-sm">
            Lampiran Klinis Privat
          </CardTitle>
        </div>
        <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
          {attachments.length} berkas
        </span>
      </CardHeader>

      <CardContent className="flex flex-col gap-gutter-md">
        {/* Inline image preview modal */}
        {previewUrl && (
          <div
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
            onClick={() => { setPreviewUrl(null); setPreviewName(null); }}
          >
            <div
              className="relative max-w-4xl w-full glass-surface-strong rounded-2xl overflow-hidden shadow-glass-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-outline">
                <p className="font-label text-label-lg text-on-surface truncate">{previewName}</p>
                <div className="flex items-center gap-2">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl font-label text-label-sm text-primary glass-subtle hover:bg-white transition-colors flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Buka di Tab Baru
                  </a>
                  <button
                    type="button"
                    aria-label="Tutup preview"
                    onClick={() => { setPreviewUrl(null); setPreviewName(null); }}
                    className="w-8 h-8 rounded-full glass-subtle flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="p-4 max-h-[80vh] overflow-auto">
                <img
                  src={previewUrl}
                  alt={previewName ?? 'Lampiran klinis'}
                  className="w-full rounded-xl object-contain"
                />
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <p className="font-body text-body-md text-on-surface-variant">
            Memuat lampiran kasus...
          </p>
        ) : attachments.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">
            Belum ada lampiran penunjang (EKG, lab sintetis, radiologi) yang diunggah.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {attachments.map((item) => {
              const uploaderName = item.uploader
                ? `${item.uploader.title_prefix} ${item.uploader.full_name}`
                : 'Dokter';
              const isMine = item.uploaded_by === user?.id;
              const isImage = item.mime_type.startsWith('image/');

              return (
                <li
                  key={item.id}
                  className="glass-subtle rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0 mt-1" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-label text-label-lg text-on-surface truncate">
                        {item.file_name}
                      </p>
                      <p className="font-label text-label-sm text-on-surface-variant">
                        {formatBytes(item.file_size)} · Oleh {uploaderName}
                        {item.description ? ` · ${item.description}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleOpen(item.file_path, item.file_name, item.mime_type)}
                    >
                      {isImage ? (
                        <>
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          Lihat
                        </>
                      ) : (
                        <>
                          Buka
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                    {canModify && isMine && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label="Hapus lampiran"
                        onClick={() => void handleDelete(item)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-error" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {canModify && (
          <form
            onSubmit={handleUpload}
            className="pt-gutter-sm border-t border-outline flex flex-col gap-gutter-sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label
                htmlFor="case-attachment-input"
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant"
              >
                <Upload className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {file ? file.name : 'Pilih PDF/Gambar (maks. 10 MB)...'}
                </span>
              </label>
              <input
                id="case-attachment-input"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />

              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Keterangan berkas (mis. EKG 12-lead)"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="secondary" size="sm" disabled={!file || uploading}>
                <Upload className="w-4 h-4" aria-hidden="true" />
                {uploading ? 'Mengunggah...' : 'Unggah Lampiran Aman'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

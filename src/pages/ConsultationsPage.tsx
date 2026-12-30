import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Lock,
  Plus,
  Users,
} from 'lucide-react';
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
import { getConsultationBadgeVariant } from '@/features/consultations/consultationBadges';
import { fetchConsultationsList } from '@/features/consultations/consultationService';
import { useTranslation } from '@/i18n/context';
import type { ConsultationCase } from '@/types/database';

type ConsultTab = 'incoming' | 'outgoing' | 'drafts' | 'completed';

/**
 * Private clinical consultations inbox/outbox page.
 */
export function ConsultationsPage() {
  const { messages } = useTranslation();
  const { user } = useAuth();

  const [cases, setCases] = useState<ConsultationCase[]>([]);
  const [activeTab, setActiveTab] = useState<ConsultTab>('incoming');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const PAGE_SIZE = 20;

  const loadCases = useCallback(async (pageNum = 0, replace = true) => {
    setErrorMsg(null);
    try {
      const data = await fetchConsultationsList(pageNum, PAGE_SIZE);
      if (replace) {
        setCases(data);
      } else {
        setCases((prev) => [...prev, ...data]);
      }
      setHasMore(data.length === PAGE_SIZE);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    setPage(0);
    void loadCases(0, true);
  }, [loadCases]);

  const counts = useMemo(() => {
    if (!user?.id) return { incoming: 0, outgoing: 0, drafts: 0, completed: 0 };
    let incoming = 0;
    let outgoing = 0;
    let drafts = 0;
    let completed = 0;
    for (const c of cases) {
      const isClosed = ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(c.status);
      if (isClosed) {
        completed += 1;
      } else if (c.status === 'DRAFT' && c.initiator_id === user.id) {
        drafts += 1;
      } else if (c.initiator_id === user.id) {
        outgoing += 1;
      } else {
        incoming += 1;
      }
    }
    return { incoming, outgoing, drafts, completed };
  }, [cases, user?.id]);

  const filteredCases = useMemo(() => {
    if (!user?.id) return [];
    return cases.filter((c) => {
      const isClosed = ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(c.status);
      if (activeTab === 'completed') return isClosed;
      if (activeTab === 'drafts') return c.status === 'DRAFT' && c.initiator_id === user.id;
      if (activeTab === 'outgoing') return !isClosed && c.status !== 'DRAFT' && c.initiator_id === user.id;
      return !isClosed && c.initiator_id !== user.id;
    });
  }, [cases, activeTab, user?.id]);

  return (
    <AppShell
      mobileTitle={messages.consultations.pageTitle}
      counts={{ consultations: counts.incoming }}
    >
      <div className="max-w-4xl mx-auto flex flex-col gap-gutter-lg">
        {/* Privacy Isolation Notice */}
        <div
          role="note"
          className="bg-mint-container/90 border border-mint/40 text-on-mint-container rounded-2xl px-gutter-md py-3 flex items-center gap-gutter-sm backdrop-blur-md shadow-sm"
        >
          <Lock className="w-4 h-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
          <p className="font-label text-label-sm">
            {messages.consultations.isolationNotice}
          </p>
        </div>

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              {messages.consultations.pageTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.consultations.pageSubtitle}
            </p>
          </div>

          <Button asChild variant="primary">
            <Link to="/consultations/new">
              <Plus className="w-4 h-4" aria-hidden="true" />
              {messages.consultations.newButton}
            </Link>
          </Button>
        </header>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'incoming', label: `Konsultasi Masuk (${counts.incoming})` },
              { id: 'outgoing', label: `Pengajuan Saya (${counts.outgoing})` },
              { id: 'drafts', label: `Draft (${counts.drafts})` },
              { id: 'completed', label: `Riwayat Selesai (${counts.completed})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-full font-label text-label-sm transition-all ${
                activeTab === tab.id
                  ? 'btn-logo-primary'
                  : 'glass-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {errorMsg && <ErrorState message={errorMsg} />}

        {loading ? (
          <LoadingState message="Memuat daftar konsultasi privat..." />
        ) : filteredCases.length === 0 ? (
          <EmptyState
            title="Belum ada kasus pada kategori ini"
            description="Ajukan konsultasi klinis baru kepada Dokter Umum atau Spesialis terverifikasi."
            action={
              <Button asChild variant="primary">
                <Link to="/consultations/new">{messages.consultations.newButton}</Link>
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {filteredCases.map((c) => {
              const initiatorName = c.initiator
                ? `${c.initiator.title_prefix} ${c.initiator.full_name}${c.initiator.title_suffix ? `, ${c.initiator.title_suffix}` : ''}`
                : 'Dokter Pengirim';
              const recipientCount = (c.participants ?? []).filter(
                (p) => p.participant_role !== 'INITIATOR',
              ).length;

              return (
                <Card key={c.id} className="p-gutter-lg flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        #{c.case_code}
                      </span>
                      <Badge variant={getConsultationBadgeVariant(c.status)}>
                        {messages.consultations.statuses[c.status]}
                      </Badge>
                      {c.is_multidisciplinary && (
                        <Badge variant="lavender">
                          <Users className="w-3 h-3" aria-hidden="true" />
                          Multidisiplin ({recipientCount})
                        </Badge>
                      )}
                    </div>
                    <span className="font-label text-label-sm text-on-surface-variant">
                      {new Date(c.updated_at).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <h2 className="font-headline text-headline-sm text-on-surface">{c.title}</h2>
                  <p className="font-body text-body-md text-on-surface-variant line-clamp-2">
                    {c.clinical_summary}
                  </p>

                  <div className="pt-2 border-t border-outline flex flex-wrap items-center justify-between gap-2">
                    <p className="font-label text-label-sm text-on-surface-variant">
                      Pengirim: {initiatorName}
                    </p>
                    <Button asChild variant="container" size="sm">
                      <Link to={`/consultations/${c.id}`}>
                        <span>Buka Ruang Kasus</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </Card>
              );
            })}

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loadingMore}
                  onClick={() => {
                    const nextPage = page + 1;
                    setPage(nextPage);
                    setLoadingMore(true);
                    void loadCases(nextPage, false);
                  }}
                >
                  {loadingMore ? 'Memuat...' : 'Muat Lebih Banyak'}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

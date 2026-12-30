import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { OnboardingChecklist } from '@/components/shared/OnboardingChecklist';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/StateFeedback';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import { fetchConsultationsList } from '@/features/consultations/consultationService';
import { FeedPostCard } from '@/features/feed/FeedPostCard';
import { FeedRightSidebar } from '@/features/feed/FeedRightSidebar';
import { PostComposerCard } from '@/features/feed/PostComposerCard';
import {
  fetchFeedPosts,
  fetchFeedSpecialties,
  fetchRecommendedDoctors,
} from '@/features/feed/feedService';
import { fetchVideoMeetings } from '@/features/video/videoService';
import { useTranslation } from '@/i18n/context';
import type {
  ConsultationCase,
  FeedPostItem,
  PostCategory,
  Specialty,
  VerifiedDoctorDirectoryItem,
  VideoMeeting,
} from '@/types/database';

type FeedTab = 'semua' | 'diskusi' | 'panduan' | 'wawasan';

const TAB_CATEGORY_MAP: Record<FeedTab, PostCategory | undefined> = {
  semua: undefined,
  diskusi: 'DISCUSSION',
  panduan: 'GUIDELINE',
  wawasan: 'INSIGHT',
};

const TABS: { id: FeedTab; label: string }[] = [
  { id: 'semua',   label: 'Semua' },
  { id: 'diskusi', label: 'Diskusi' },
  { id: 'panduan', label: 'Panduan Klinis' },
  { id: 'wawasan', label: 'Wawasan' },
];

/**
 * Unified social feed — replaces both /feed and /discussions.
 * Category switching via tabs instead of separate routes.
 */
export function SocialFeedView({ mode }: { mode: 'feed' | 'discussions' }) {
  const { messages } = useTranslation();
  const { user } = useAuth();

  // If accessed via old /discussions route, start on diskusi tab
  const [activeTab, setActiveTab] = useState<FeedTab>(
    mode === 'discussions' ? 'diskusi' : 'semua',
  );

  const [posts, setPosts] = useState<FeedPostItem[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [recommendedDoctors, setRecommendedDoctors] = useState<VerifiedDoctorDirectoryItem[]>([]);
  const [incomingConsultations, setIncomingConsultations] = useState<ConsultationCase[]>([]);
  const [upcomingMeetings, setUpcomingMeetings] = useState<VideoMeeting[]>([]);
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    if (!user?.id) return;
    setErrorMsg(null);
    try {
      const [postList, specList, recDoctors, consultList, meetingList] = await Promise.all([
        fetchFeedPosts({
          currentUserId: user.id,
          category: TAB_CATEGORY_MAP[activeTab],
          specialtyId: selectedSpecialtyId === 'all' ? undefined : selectedSpecialtyId,
        }),
        fetchFeedSpecialties(),
        fetchRecommendedDoctors(user.id, 4),
        fetchConsultationsList().catch(() => [] as ConsultationCase[]),
        fetchVideoMeetings().catch(() => [] as VideoMeeting[]),
      ]);
      setPosts(postList);
      setSpecialties(specList);
      setRecommendedDoctors(recDoctors);
      setIncomingConsultations(
        consultList.filter((c) => c.initiator_id !== user.id && c.status === 'SUBMITTED'),
      );
      setUpcomingMeetings(
        meetingList.filter((m) => ['SCHEDULED', 'ACTIVE'].includes(m.status)),
      );
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id, activeTab, selectedSpecialtyId]);

  useEffect(() => {
    setLoading(true);
    void loadFeed();
  }, [loadFeed]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (savedOnly && !post.is_bookmarked) return false;
      if (!q) return true;
      const authorName = post.author?.full_name?.toLowerCase() ?? '';
      const specName = post.specialty?.name?.toLowerCase() ?? '';
      return (
        post.content.toLowerCase().includes(q) ||
        (post.title?.toLowerCase().includes(q) ?? false) ||
        authorName.includes(q) ||
        specName.includes(q)
      );
    });
  }, [posts, savedOnly, searchQuery]);

  const lockedCategory = TAB_CATEGORY_MAP[activeTab];

  return (
    <AppShell
      mobileTitle={messages.nav.home}
      rightSidebar={
        <FeedRightSidebar
          recommendedDoctors={recommendedDoctors}
          incomingConsultations={incomingConsultations}
          upcomingMeetings={upcomingMeetings}
        />
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-gutter-md">

        {/* Onboarding checklist — hanya di tab Semua */}
        {activeTab === 'semua' && <OnboardingChecklist />}

        {/* ── Tab filter ── */}
        <div className="flex items-center gap-1.5 glass-surface rounded-2xl p-1.5 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSavedOnly(false);
              }}
              className={`px-4 py-2 rounded-xl font-label text-label-sm whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'btn-logo-primary shadow-glass-btn'
                  : 'text-on-surface-variant hover:bg-white/70 hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Search & filter ── */}
        <section
          aria-label="Pencarian dan filter spesialisasi"
          className="glass-surface rounded-2xl p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="relative flex items-center flex-1 min-w-0">
            <span
              aria-hidden="true"
              className="absolute left-3.5 text-on-surface-variant pointer-events-none"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={messages.feed.searchPlaceholder}
              className="pl-10 py-2 rounded-xl border-transparent bg-white/60 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Select
              aria-label="Filter spesialisasi"
              value={selectedSpecialtyId}
              onChange={(e) => setSelectedSpecialtyId(e.target.value)}
              className="flex-1 sm:w-44 py-2 rounded-xl text-label-sm"
            >
              <option value="all">{messages.feed.allSpecialties}</option>
              {specialties.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {spec.name}
                </option>
              ))}
            </Select>

            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              aria-pressed={savedOnly}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-label text-label-sm transition-all shrink-0 ${
                savedOnly
                  ? 'btn-logo-primary'
                  : 'glass-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Bookmark className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">{messages.feed.savedOnly}</span>
            </button>
          </div>
        </section>

        {/* ── Composer ── */}
        <PostComposerCard
          specialties={specialties}
          lockedCategory={lockedCategory}
          onPostCreated={loadFeed}
        />

        {errorMsg && <ErrorState message={errorMsg} />}

        {/* ── Post stream ── */}
        {loading ? (
          <LoadingState message="Memuat linimasa..." />
        ) : filteredPosts.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'diskusi'
                ? 'Belum ada diskusi'
                : activeTab === 'panduan'
                ? 'Belum ada panduan klinis'
                : activeTab === 'wawasan'
                ? 'Belum ada wawasan'
                : 'Belum ada unggahan'
            }
            description={
              savedOnly
                ? 'Belum ada yang tersimpan.'
                : 'Jadilah yang pertama membagikan konten di kategori ini.'
            }
          />
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {filteredPosts.map((post) => (
              <FeedPostCard
                key={post.id}
                post={post}
                onChanged={loadFeed}
                onError={(msg) => setErrorMsg(msg)}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/features/auth/auth-context';

const STORAGE_KEY = 'sikonsul_onboarding_dismissed';

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  to: string;
  linkLabel: string;
}

const CHECKLIST_ITEMS: ChecklistItem[] = [
  {
    id: 'profile',
    label: 'Lengkapi profil profesional',
    description: 'Tambahkan bio, pengalaman, dan foto profil agar mudah dikenali dokter lain.',
    to: '/profile',
    linkLabel: 'Perbarui Profil',
  },
  {
    id: 'discover',
    label: 'Temukan dokter lain',
    description: 'Jelajahi direktori dokter dan kirimkan permintaan koneksi pertama Anda.',
    to: '/discover',
    linkLabel: 'Buka Direktori',
  },
  {
    id: 'feed',
    label: 'Ikuti diskusi medis',
    description: 'Baca atau bagikan wawasan klinis anonim di linimasa profesional.',
    to: '/feed',
    linkLabel: 'Buka Linimasa',
  },
  {
    id: 'consult',
    label: 'Ajukan konsultasi klinis pertama',
    description: 'Mulai diskusi kasus terstruktur dengan dokter umum atau spesialis.',
    to: '/consultations/new',
    linkLabel: 'Ajukan Konsultasi',
  },
];

function getCompletedItems(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return new Set(parsed as string[]);
  } catch {
    // ignore
  }
  return new Set();
}

function saveCompletedItems(items: Set<string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...items]));
}

/**
 * Collapsible onboarding checklist shown to newly verified doctors.
 * Dismissed state and completed items are persisted in localStorage.
 */
export function OnboardingChecklist() {
  const { profile } = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    const raw = localStorage.getItem(`${STORAGE_KEY}_dismissed`);
    if (raw === 'true') {
      setDismissed(true);
      return;
    }
    setCompleted(getCompletedItems());
  }, []);

  function handleCheck(id: string) {
    setCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      saveCompletedItems(next);
      return next;
    });
  }

  function handleDismiss() {
    localStorage.setItem(`${STORAGE_KEY}_dismissed`, 'true');
    setDismissed(true);
  }

  // Only show for approved non-admin doctors
  if (
    dismissed ||
    !profile ||
    profile.role === 'ADMIN' ||
    profile.verification_status !== 'APPROVED'
  ) {
    return null;
  }

  const completedCount = completed.size;
  const totalCount = CHECKLIST_ITEMS.length;
  const allDone = completedCount >= totalCount;

  if (allDone) return null;

  return (
    <div className="glass-surface rounded-2xl overflow-hidden border border-primary/20 shadow-glass-lg">
      {/* Header */}
      <div className="px-5 py-3 flex items-center justify-between gap-3 bg-primary-container/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-label text-label-lg text-on-surface">
            Mulai Gunakan SiKonsul
          </span>
          <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm">
            {completedCount}/{totalCount}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((p) => !p)}
            aria-label={collapsed ? 'Perluas panduan' : 'Ciutkan panduan'}
            className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-white/60 transition-colors"
          >
            {collapsed ? (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Tutup panduan"
            className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-white/60 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-white/40">
        <div
          className="h-full bg-primary transition-all duration-500"
          style={{ width: `${(completedCount / totalCount) * 100}%` }}
        />
      </div>

      {/* Items */}
      {!collapsed && (
        <ul className="p-4 flex flex-col gap-2">
          {CHECKLIST_ITEMS.map((item) => {
            const done = completed.has(item.id);
            return (
              <li
                key={item.id}
                className="flex items-start gap-3 glass-subtle rounded-xl p-3"
              >
                <button
                  type="button"
                  onClick={() => handleCheck(item.id)}
                  aria-label={done ? `Batalkan ${item.label}` : `Tandai selesai: ${item.label}`}
                  className="mt-0.5 shrink-0"
                >
                  {done ? (
                    <CheckCircle2
                      className="w-5 h-5 text-success"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-5 h-5 text-on-surface-variant"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-label text-label-lg ${
                      done ? 'line-through text-on-surface-variant' : 'text-on-surface'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {item.description}
                  </p>
                </div>
                {!done && (
                  <Link
                    to={item.to}
                    className="shrink-0 px-3 py-1.5 rounded-xl font-label text-label-sm text-primary glass-subtle hover:bg-white transition-colors"
                  >
                    {item.linkLabel}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

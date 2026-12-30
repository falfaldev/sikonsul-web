import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  BadgeCheck,
  Bell,
  Building2,
  Calendar,
  ClipboardList,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { DoctorAvatar } from '@/components/shared/DoctorAvatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/auth-context';
import { fetchUnreadNotificationCount } from '@/features/notifications/notificationService';
import { useTranslation } from '@/i18n/context';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

export interface AppShellCounts {
  consultations?: number;
  messages?: number;
  notifications?: number;
}

export interface AppShellProps {
  children: ReactNode;
  rightSidebar?: ReactNode;
  mobileTitle?: string;
  counts?: AppShellCounts;
}

interface NavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: typeof Home;
  badgeKey?: keyof AppShellCounts;
  badgeVariant?: 'numeric' | 'numeric-mint' | 'numeric-coral';
  showOnMobile?: boolean;
  adminOnly?: boolean;
}

/**
 * Liquid Glass responsive 2- or 3-column application shell.
 * Preserves all role-aware routes, live notification counts, and mobile navigation.
 */
export function AppShell({
  children,
  rightSidebar,
  mobileTitle,
  counts = {},
}: AppShellProps) {
  const { messages } = useTranslation();
  const { user, profile, signOut } = useAuth();
  const [liveUnreadNotifs, setLiveUnreadNotifs] = useState<number>(0);

  const isAdmin = profile?.role === 'ADMIN';

  useEffect(() => {
    if (!user?.id || !profile || profile.verification_status !== 'APPROVED') {
      setLiveUnreadNotifs(0);
      return;
    }

    let active = true;
    const loadCount = () => {
      void fetchUnreadNotificationCount(user.id)
        .then((n) => {
          if (active) setLiveUnreadNotifs(n);
        })
        .catch(() => {
          // ignore if notifications table not ready
        });
    };

    loadCount();
    const client = supabase;
    if (!client) return;

    const channel = client
      .channel(`app-notif-count-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        loadCount,
      )
      .subscribe();

    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [user?.id, profile]);

  const effectiveCounts: AppShellCounts = {
    ...counts,
    notifications: counts.notifications ?? liveUnreadNotifs,
  };

  const navItems: NavItem[] = isAdmin
    ? [
        {
          to: '/admin',
          label: messages.nav.adminOverview,
          mobileLabel: 'Monitoring',
          icon: Activity,
          showOnMobile: true,
          adminOnly: true,
        },
        {
          to: '/admin/verifications',
          label: messages.nav.adminVerifications,
          mobileLabel: 'Verifikasi',
          icon: ShieldCheck,
          showOnMobile: true,
          adminOnly: true,
        },
        {
          to: '/admin/master-data',
          label: messages.nav.adminMasterData,
          mobileLabel: 'Master Data',
          icon: Building2,
          showOnMobile: true,
          adminOnly: true,
        },
      ]
    : [
        {
          to: '/feed',
          label: messages.nav.home,
          mobileLabel: messages.nav.home,
          icon: Home,
          showOnMobile: true,
        },
        {
          to: '/discover',
          label: messages.nav.discover,
          mobileLabel: 'Cari',
          icon: Compass,
          showOnMobile: true,
        },
        {
          to: '/consultations',
          label: messages.nav.consultations,
          mobileLabel: messages.nav.consultations,
          icon: ClipboardList,
          badgeKey: 'consultations',
          badgeVariant: 'numeric',
          showOnMobile: true,
        },
        {
          to: '/messages',
          label: messages.nav.messages,
          mobileLabel: messages.nav.messages,
          icon: MessageSquare,
          badgeKey: 'messages',
          badgeVariant: 'numeric-mint',
          showOnMobile: true,
        },
        { to: '/schedule', label: messages.nav.schedule, icon: Calendar },
        {
          to: '/notifications',
          label: messages.nav.notifications,
          icon: Bell,
          badgeKey: 'notifications',
          badgeVariant: 'numeric-coral',
        },
        {
          to: '/profile',
          label: messages.nav.profile,
          mobileLabel: 'Profil',
          icon: UserRound,
          showOnMobile: true,
        },
      ];

  const mobileNavItems = navItems.filter((item) => item.showOnMobile);

  const displayName = profile ? `${profile.title_prefix} ${profile.full_name}` : null;

  const roleSubtitle = profile
    ? profile.role === 'ADMIN'
      ? messages.roles.ADMIN
      : `${messages.verificationStatus[profile.verification_status]} · ${
          profile.title_suffix || messages.roles[profile.role]
        }`
    : null;

  return (
    <div className="relative text-on-surface font-body antialiased min-h-screen">
      <AmbientBackground />

      {/* Mobile Frosted Glass Header (< lg) */}
      <header className="lg:hidden sticky top-0 z-30 glass-surface-strong border-b border-white/80 px-gutter-md h-16 flex items-center justify-between gap-gutter-sm">
        <BrandMark to="/" />
        {mobileTitle ? (
          <span className="font-label text-label-sm text-on-surface-variant truncate max-w-[160px]">
            {mobileTitle}
          </span>
        ) : (
          <div className="flex items-center gap-gutter-sm">
            {!isAdmin && (
              <>
                <Link
                  to="/discover"
                  aria-label={messages.nav.discover}
                  className="w-9 h-9 rounded-full glass-subtle text-on-surface-variant hover:text-primary flex items-center justify-center transition-colors"
                >
                  <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link
                  to="/notifications"
                  aria-label={messages.nav.notifications}
                  className="relative w-9 h-9 rounded-full glass-subtle text-on-surface-variant hover:text-primary flex items-center justify-center transition-colors"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  {(effectiveCounts.notifications ?? 0) > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-coral ring-2 ring-white" />
                  )}
                </Link>
              </>
            )}
          </div>
        )}
      </header>

      {/* Desktop 2-Column or 3-Column Glass Shell */}
      <div
        className={cn(
          'max-w-[1460px] mx-auto grid grid-cols-1 min-h-screen lg:gap-5 lg:px-5 lg:py-4',
          rightSidebar
            ? 'lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_336px]'
            : 'lg:grid-cols-[260px_minmax(0,1fr)]',
        )}
      >
        {/* Floating Liquid Glass Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex flex-col justify-between glass-surface-strong rounded-2xl p-5 h-[calc(100vh-2rem)] sticky top-4 overflow-y-auto">
          <div className="flex flex-col gap-gutter-lg">
            <div className="px-1">
              <BrandMark to="/" />
            </div>

            <nav aria-label="Navigasi Utama" className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const badgeCount = item.badgeKey ? effectiveCounts[item.badgeKey] : undefined;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/admin'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl font-label text-label-lg transition-all duration-state-change',
                        isActive
                          ? 'btn-logo-primary'
                          : 'text-on-surface-variant hover:bg-white/70 hover:text-on-surface',
                      )
                    }
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof badgeCount === 'number' && badgeCount > 0 && (
                      <Badge variant={item.badgeVariant ?? 'numeric'}>{badgeCount}</Badge>
                    )}
                  </NavLink>
                );
              })}

            </nav>
          </div>

          {/* Bottom Glass Account Card */}
          <div className="pt-gutter-md mt-4 border-t border-outline">
            {profile && displayName ? (
              <div className="glass-subtle rounded-xl p-3 flex flex-col gap-2.5">
                <div className="flex items-center gap-gutter-sm">
                  <DoctorAvatar src={profile.avatar_url} name={displayName} size="md" />
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-on-surface truncate">
                      {displayName}
                    </p>
                    <p
                      className={cn(
                        'font-label text-label-sm flex items-center gap-1 truncate',
                        profile.verification_status === 'APPROVED'
                          ? 'text-success'
                          : 'text-on-surface-variant',
                      )}
                    >
                      {profile.verification_status === 'APPROVED' && (
                        <BadgeCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span className="truncate">{roleSubtitle}</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-xl bg-white/75 border border-white/90 text-on-surface-variant hover:bg-white hover:text-on-surface font-label text-label-sm transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{messages.nav.logout}</span>
                </button>
              </div>
            ) : (
              <div className="glass-subtle rounded-xl p-3 flex flex-col gap-2">
                <p className="font-label text-label-sm text-on-surface-variant">
                  {messages.nav.notSignedIn}
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="flex-1 text-center px-3 py-1.5 rounded-xl btn-logo-primary font-label text-label-sm"
                  >
                    {messages.nav.login}
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 text-center px-3 py-1.5 rounded-xl bg-white/80 border border-white text-on-surface font-label text-label-sm hover:bg-white"
                  >
                    {messages.nav.register}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main className="px-gutter-md sm:px-gutter-lg lg:px-2 py-gutter-md lg:py-2 pb-24 lg:pb-gutter-xl min-w-0">
          {children}
        </main>

        {/* Optional Floating Glass Right Sidebar (Desktop xl) */}
        {rightSidebar && (
          <aside className="hidden xl:flex flex-col gap-gutter-lg p-5 glass-surface-strong rounded-2xl h-[calc(100vh-2rem)] sticky top-4 overflow-y-auto">
            {rightSidebar}
          </aside>
        )}
      </div>

      {/* Mobile Frosted Glass Bottom Navigation (< lg) */}
      <nav
        aria-label="Navigasi Seluler"
        className="lg:hidden fixed bottom-2 inset-x-3 z-30 glass-surface-strong rounded-2xl px-2 h-16 flex items-center justify-around"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/admin'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-1 px-2 py-1 rounded-xl transition-colors',
                  isActive ? 'text-primary font-semibold' : 'text-on-surface-variant',
                )
              }
            >
              <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-label text-[11px]">{item.mobileLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

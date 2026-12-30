import { cn } from '@/lib/utils';

export type ProfileTab = 'about' | 'posts' | 'discussions' | 'connections';

interface TabDef {
  id: ProfileTab;
  label: string;
  count?: number;
}

interface ProfileTabBarProps {
  active: ProfileTab;
  tabs: TabDef[];
  onChange: (tab: ProfileTab) => void;
}

/**
 * Horizontal tab bar for the profile page, styled as sticky glass strip.
 */
export function ProfileTabBar({ active, tabs, onChange }: ProfileTabBarProps) {
  return (
    <div className="glass-surface-strong rounded-2xl px-2 py-1.5 flex items-center gap-1 overflow-x-auto sticky top-[80px] z-10">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            'px-4 py-2 rounded-xl font-label text-label-lg whitespace-nowrap transition-all duration-150 flex items-center gap-1.5',
            active === tab.id
              ? 'btn-logo-primary shadow-glass-btn'
              : 'text-on-surface-variant hover:bg-white/70 hover:text-on-surface',
          )}
        >
          {tab.label}
          {typeof tab.count === 'number' && tab.count > 0 && (
            <span
              className={cn(
                'inline-flex items-center justify-center min-w-[20px] h-5 rounded-full px-1.5 font-label text-[11px] tabular-nums',
                active === tab.id
                  ? 'bg-white/30 text-on-primary'
                  : 'bg-primary-container text-on-primary-container',
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

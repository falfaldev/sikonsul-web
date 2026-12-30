import { cn } from '@/lib/utils';

export interface DoctorAvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
}

const sizeMap: Record<NonNullable<DoctorAvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-label-sm',
  md: 'w-10 h-10 text-label-sm',
  lg: 'w-11 h-11 text-label-lg',
  xl: 'w-14 h-14 text-title-md',
};

function getInitials(name: string): string {
  const cleaned = name.replace(/^dr\.?\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Displays a doctor's portrait with fallback initials and optional online presence indicator.
 */
export function DoctorAvatar({
  src,
  name,
  size = 'md',
  isOnline = false,
  className,
}: DoctorAvatarProps) {
  return (
    <div className={cn('relative shrink-0 inline-block', className)}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={cn(
            'rounded-full object-cover border border-outline bg-surface-secondary',
            sizeMap[size],
          )}
        />
      ) : (
        <div
          aria-label={name}
          className={cn(
            'rounded-full border border-outline bg-primary-container text-on-primary-container font-label flex items-center justify-center',
            sizeMap[size],
          )}
        >
          {getInitials(name)}
        </div>
      )}
      {isOnline && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-mint ring-2 ring-surface"
        />
      )}
    </div>
  );
}

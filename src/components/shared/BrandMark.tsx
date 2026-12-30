import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface BrandMarkProps {
  variant?: 'editorial' | 'app';
  to?: string;
  className?: string;
}

/**
 * SiKonsul brand mark displaying the official uploaded logo and matching emerald-teal wordmark.
 */
export function BrandMark({
  to = '/',
  className,
}: BrandMarkProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-2.5 shrink-0 focus-visible:outline-none group',
        className,
      )}
    >
      <span className="w-10 h-10 rounded-xl bg-white/90 border border-white shadow-sm p-1 flex items-center justify-center shrink-0 transition-transform duration-state-change group-hover:scale-[1.03]">
        <img
          src="/logo.png"
          alt="Logo SiKonsul"
          className="w-full h-full object-contain rounded-lg"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-headline text-[19px] font-bold tracking-tight text-on-surface">
          Si
          <span className="bg-gradient-to-r from-[#007070] via-[#009984] to-[#20C080] bg-clip-text text-transparent">
            Konsul
          </span>
        </span>
        <span className="font-label text-[10px] font-semibold tracking-wide text-on-surface-variant uppercase">
          Clinical Network
        </span>
      </span>
    </Link>
  );
}

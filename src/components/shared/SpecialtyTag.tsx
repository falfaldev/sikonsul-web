import { Badge, type BadgeProps } from '@/components/ui/badge';

export type SpecialtyAccent = 'primary' | 'lavender' | 'mint' | 'coral' | 'neutral';

export interface SpecialtyTagProps {
  label: string;
  accent?: SpecialtyAccent;
  className?: string;
}

const accentToVariant: Record<SpecialtyAccent, BadgeProps['variant']> = {
  primary: 'primary',
  lavender: 'lavender',
  mint: 'mint',
  coral: 'coral',
  neutral: 'neutral',
};

/**
 * Pill tag displaying a medical specialty using the Stitch soft accent containers.
 */
export function SpecialtyTag({
  label,
  accent = 'primary',
  className,
}: SpecialtyTagProps) {
  return (
    <Badge variant={accentToVariant[accent]} className={className}>
      {label}
    </Badge>
  );
}

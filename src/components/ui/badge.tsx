import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';
import { badgeVariants } from '@/components/ui/variants';
import { cn } from '@/lib/utils';

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

/**
 * Pill badge for specialties, consultation statuses, and numeric counters.
 */
function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge };

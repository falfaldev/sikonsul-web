import type { BadgeProps } from '@/components/ui/badge';
import type { ConsultationStatus } from '@/types/database';

export function getConsultationBadgeVariant(
  status: ConsultationStatus,
): BadgeProps['variant'] {
  switch (status) {
    case 'ACCEPTED':
    case 'COMPLETED':
      return 'mint';
    case 'IN_PROGRESS':
      return 'primary';
    case 'SUBMITTED':
      return 'lavender';
    case 'RETURNED':
    case 'REJECTED':
    case 'CANCELLED':
      return 'coral';
    default:
      return 'neutral';
  }
}

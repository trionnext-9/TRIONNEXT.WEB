import { Badge } from '@trionnext/ui';
import { getTranslations } from 'next-intl/server';

import { type PublicListingStatus } from '@/lib/types';

const TONE = {
  OPEN: 'success',
  NEARLY_FULL: 'warning',
  FULL: 'danger',
  CLOSED: 'neutral',
  ENDED: 'neutral',
  CANCELLED: 'danger',
} as const;

export async function ListingStatusBadge({ status, nearlyFull }: { status: PublicListingStatus; nearlyFull: boolean }) {
  const t = await getTranslations('status');
  const key = status === 'OPEN' && nearlyFull ? 'NEARLY_FULL' : status;
  return (
    <Badge tone={TONE[key]}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {t(key)}
    </Badge>
  );
}

const REQUEST_TONE: Record<string, 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'marquee'> = {
  CONFIRMED: 'primary',
  ASSIGNED: 'primary',
  PENDING_PAYMENT: 'warning',
  QUOTE_PENDING: 'warning',
  QUOTED: 'warning',
  IN_PROGRESS: 'marquee',
  RESULT_SUBMITTED: 'marquee',
  NEEDS_CUSTOMER_DECISION: 'danger',
  SECURED: 'success',
  DELIVERED: 'success',
  COMPLETED: 'success',
  FAILED: 'neutral',
  REFUNDED: 'neutral',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  REJECTED: 'neutral',
  DISPUTED: 'danger',
};

export async function RequestStatusBadge({ status }: { status: string }) {
  const t = await getTranslations('requestStatus');
  return <Badge tone={REQUEST_TONE[status] ?? 'neutral'}>{t(status as 'CONFIRMED')}</Badge>;
}

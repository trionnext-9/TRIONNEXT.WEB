type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'marquee';

export const ORDER_TONE: Record<string, Tone> = {
  PENDING_PAYMENT: 'warning',
  PAID: 'primary',
  FULFILLED: 'success',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
  REFUND_REQUESTED: 'warning',
  PARTIALLY_REFUNDED: 'marquee',
  REFUNDED: 'neutral',
};

export const REFUND_TONE: Record<string, Tone> = {
  REQUESTED: 'warning',
  APPROVED: 'primary',
  PROCESSING: 'primary',
  SUCCEEDED: 'success',
  REJECTED: 'danger',
  FAILED: 'danger',
};

export const PAYMENT_TONE: Record<string, Tone> = {
  PENDING: 'warning',
  REQUIRES_ACTION: 'warning',
  SUCCEEDED: 'success',
  FAILED: 'danger',
  EXPIRED: 'neutral',
};

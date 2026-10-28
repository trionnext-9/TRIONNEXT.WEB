/**
 * Transition tables ตาม docs/05-business-rules.md
 * เปลี่ยนสถานะได้เฉพาะคู่ (from → to) ที่อยู่ในตารางเท่านั้น — ใช้ assertTransition() ทุกครั้ง
 */
function machine<S extends string>(name: string, table: { readonly [K in S]: readonly NoInfer<S>[] }) {
  return { name, table } as const;
}

// §1.7 Booking Request — ไม่ได้ทั้ง 4 ข้อ = FAILED ทันที ไม่มีการเสนอทางเลือก (D18, ผู้ใช้ขอ 2026-10-28)
export const bookingRequestMachine = machine('BookingRequest', {
  DRAFT: ['QUOTE_PENDING', 'PENDING_PAYMENT'],
  QUOTE_PENDING: ['QUOTED', 'REJECTED'],
  QUOTED: ['PENDING_PAYMENT'],
  REJECTED: [],
  PENDING_PAYMENT: ['CONFIRMED', 'EXPIRED'],
  EXPIRED: [],
  CONFIRMED: ['CANCELLED', 'ASSIGNED'],
  CANCELLED: ['REFUNDED'],
  ASSIGNED: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESULT_SUBMITTED', 'FAILED'],
  RESULT_SUBMITTED: ['SECURED', 'IN_PROGRESS'],
  SECURED: ['DELIVERED', 'DISPUTED'],
  FAILED: ['REFUNDED'],
  DELIVERED: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['COMPLETED', 'REFUNDED'],
  COMPLETED: [],
  REFUNDED: [],
});

// §4 Event Listing — COMING_SOON = ประกาศล่วงหน้า "เร็วๆ นี้" ยังรับคำขอไม่ได้ (ผู้ใช้ขอ 2026-10-26)
export const eventListingMachine = machine('EventListing', {
  DRAFT: ['COMING_SOON', 'OPEN', 'CANCELLED'],
  COMING_SOON: ['OPEN', 'CLOSED', 'CANCELLED'],
  OPEN: ['FULL', 'CLOSED', 'CANCELLED'],
  FULL: ['OPEN', 'CLOSED', 'CANCELLED'],
  CLOSED: ['ENDED', 'CANCELLED'],
  ENDED: [],
  CANCELLED: [],
});

// §4 Order
export const orderMachine = machine('Order', {
  PENDING_PAYMENT: ['PAID', 'EXPIRED', 'CANCELLED'],
  EXPIRED: ['PAID'],
  CANCELLED: [],
  PAID: ['FULFILLED', 'REFUND_REQUESTED', 'PARTIALLY_REFUNDED'],
  FULFILLED: ['REFUND_REQUESTED'],
  PARTIALLY_REFUNDED: ['REFUND_REQUESTED'],
  // REFUND_REQUESTED → statusBeforeRefund เมื่อคำขอถูกปฏิเสธ
  REFUND_REQUESTED: ['REFUNDED', 'PARTIALLY_REFUNDED', 'PAID', 'FULFILLED'],
  REFUNDED: [],
});

// §4 Payment
export const paymentMachine = machine('Payment', {
  PENDING: ['SUCCEEDED', 'FAILED', 'EXPIRED', 'REQUIRES_ACTION'],
  REQUIRES_ACTION: ['SUCCEEDED', 'FAILED', 'EXPIRED'],
  SUCCEEDED: [],
  FAILED: [],
  EXPIRED: [],
});

// §4 Refund
export const refundMachine = machine('Refund', {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PROCESSING'],
  PROCESSING: ['SUCCEEDED', 'FAILED'],
  FAILED: ['PROCESSING'],
  SUCCEEDED: [],
  REJECTED: [],
});

// §4 Ticket
export const ticketMachine = machine('Ticket', {
  HELD_BY_COMPANY: ['DELIVERED', 'CANCELLED', 'LISTED_FOR_RESALE'],
  DELIVERED: ['LISTED_FOR_RESALE', 'CANCELLED'],
  // ยังไม่มีกฎในเอกสารว่าถ้าประกาศถูกยกเลิก บัตรกลับไปสถานะไหน (ดู progress.md)
  LISTED_FOR_RESALE: ['TRANSFERRED_OUT'],
  TRANSFERRED_OUT: [],
  CANCELLED: [],
});

// §2.3 Rental
export const rentalMachine = machine('RentalBooking', {
  PENDING_PAYMENT: ['CONFIRMED', 'EXPIRED', 'CANCELLED'],
  CONFIRMED: ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['OVERDUE', 'RETURNED'],
  OVERDUE: ['RETURNED'],
  RETURNED: ['INSPECTED', 'DAMAGE_CLAIM'],
  DAMAGE_CLAIM: ['INSPECTED'],
  INSPECTED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
});

// §3.5 Resale
export const resaleMachine = machine('ResaleListing', {
  DRAFT: ['LISTED', 'PENDING_REVIEW', 'CANCELLED', 'EXPIRED'],
  PENDING_REVIEW: ['LISTED', 'REJECTED', 'CANCELLED', 'EXPIRED'],
  REJECTED: ['PENDING_REVIEW', 'CANCELLED'],
  LISTED: ['PENDING_REVIEW', 'RESERVED', 'CANCELLED', 'EXPIRED'],
  RESERVED: ['LISTED', 'SOLD'],
  SOLD: ['DELIVERED', 'REFUNDED', 'DISPUTED'],
  DELIVERED: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['COMPLETED', 'REFUNDED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
});

// §4 Dispute
export const disputeMachine = machine('Dispute', {
  OPEN: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['RESOLVED_BUYER', 'RESOLVED_SELLER'],
  RESOLVED_BUYER: ['CLOSED'],
  RESOLVED_SELLER: ['CLOSED'],
  CLOSED: [],
});

// §4 KYC
export const kycMachine = machine('Kyc', {
  NONE: ['PENDING'],
  PENDING: ['APPROVED', 'REJECTED'],
  REJECTED: ['PENDING'],
  APPROVED: [],
});

// §4 Payout
export const payoutMachine = machine('Payout', {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PROCESSING'],
  PROCESSING: ['PAID', 'FAILED'],
  PAID: [],
  REJECTED: [],
  FAILED: [],
});

export const machines = {
  bookingRequest: bookingRequestMachine,
  eventListing: eventListingMachine,
  order: orderMachine,
  payment: paymentMachine,
  refund: refundMachine,
  ticket: ticketMachine,
  rental: rentalMachine,
  resale: resaleMachine,
  dispute: disputeMachine,
  kyc: kycMachine,
  payout: payoutMachine,
} as const;

export type StateOf<M extends { table: Record<string, readonly string[]> }> = keyof M['table'] & string;
export type BookingRequestStatus = StateOf<typeof bookingRequestMachine>;
export type ListingStatus = StateOf<typeof eventListingMachine>;

export class InvalidStateTransitionError extends Error {
  readonly code = 'INVALID_STATE_TRANSITION';
  constructor(
    readonly machine: string,
    readonly from: string,
    readonly to: string,
  ) {
    super(`${machine}: transition ${from} → ${to} is not allowed`);
    this.name = 'InvalidStateTransitionError';
  }
}

export function canTransition<M extends { name: string; table: Record<string, readonly string[]> }>(
  m: M,
  from: StateOf<M>,
  to: StateOf<M>,
): boolean {
  return (m.table[from] ?? []).includes(to);
}

export function assertTransition<M extends { name: string; table: Record<string, readonly string[]> }>(
  m: M,
  from: StateOf<M>,
  to: StateOf<M>,
): void {
  if (!canTransition(m, from, to)) throw new InvalidStateTransitionError(m.name, from, to);
}

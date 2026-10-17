import { z } from 'zod';

export const BookingMethod = z.enum(['COMPANY_ACCOUNT', 'CUSTOMER_ACCOUNT', 'PHYSICAL']);
export type BookingMethod = z.infer<typeof BookingMethod>;

export const DeliveryMethod = z.enum(['TRANSFER', 'IN_CUSTOMER_ACCOUNT', 'EFILE', 'PHYSICAL_SHIP', 'PHYSICAL_MEETUP']);
export type DeliveryMethod = z.infer<typeof DeliveryMethod>;

export const PreferenceInput = z
  .object({
    rank: z.number().int().min(1).max(4),
    showtimeId: z.string().min(1),
    /** null = โซนใดก็ได้ในช่วงราคา */
    zoneId: z.string().min(1).nullable(),
    quantity: z.number().int().min(1).max(10),
    maxPricePerTicketSatang: z.number().int().positive(),
    seatsTogether: z.boolean().default(true),
    allowPartial: z.boolean().default(false),
    minQuantity: z.number().int().min(1).nullable().optional(),
  })
  .refine((p) => !p.allowPartial || p.minQuantity == null || p.minQuantity <= p.quantity, {
    message: 'minQuantity ต้องไม่เกินจำนวนใบ',
    path: ['minQuantity'],
  });
export type PreferenceInput = z.infer<typeof PreferenceInput>;

const quoteFields = {
  listingId: z.string().min(1),
  bookingMethod: BookingMethod,
  preferences: z.array(PreferenceInput).min(1).max(4),
};
const ranksInOrder = (q: { preferences: { rank: number }[] }) =>
  q.preferences.map((p) => p.rank).sort().join() === q.preferences.map((_, i) => i + 1).join();
const ranksIssue = { message: 'rank ต้องเรียง 1..n ไม่ซ้ำ', path: ['preferences'] };

export const AgentQuoteRequest = z.object(quoteFields).refine(ranksInOrder, ranksIssue);
export type AgentQuoteRequest = z.infer<typeof AgentQuoteRequest>;

/** คืนส่วนต่าง/เงินคืนเข้า Wallet หรือช่องทางเดิม (docs/05 §1.3) */
export const RefundTo = z.enum(['WALLET', 'ORIGINAL']);
export type RefundTo = z.infer<typeof RefundTo>;

/** POST /agent/requests (Curated) — ยอดเงินคำนวณที่ server จากเงื่อนไข ไม่รับยอดจาก client */
export const AgentCreateRequest = z
  .object({ ...quoteFields, refundTo: RefundTo.default('WALLET') })
  .refine(ranksInOrder, ranksIssue);
export type AgentCreateRequest = z.infer<typeof AgentCreateRequest>;

export interface AgentCreateResponse {
  requestId: string;
  requestNo: string;
  orderId: string;
  orderNo: string;
  /** ต้องชำระก่อนเวลานี้ (agent.paymentHoldMinutes) ไม่เช่นนั้นคำขอหมดอายุและคืน capacity */
  holdExpiresAt: string;
  totalSatang: number;
}

/** POST /orders/:id/payments — ช่องทางชำระ (ใช้ร่วมทุกบริการ) */
export const PaymentMethod = z.enum(['PROMPTPAY', 'CARD', 'MOBILE_BANKING']);
export type PaymentMethod = z.infer<typeof PaymentMethod>;
export const OrderPaymentRequest = z.object({ method: PaymentMethod });
export type OrderPaymentRequest = z.infer<typeof OrderPaymentRequest>;

export interface AgentQuoteLine {
  rank: number;
  label: string;
  quantity: number;
  ticketSatang: number;
  platformFeeSatang: number;
  totalSatang: number;
}

export interface AgentQuoteResponse {
  lines: AgentQuoteLine[];
  /** ยอดค่าบัตรสูงสุดจากทุกเงื่อนไข (รวมค่าธรรมเนียมแพลตฟอร์มโดยประมาณ) */
  maxTicketSatang: number;
  feePercent: number;
  estFeeSatang: number;
  totalSatang: number;
  /** ยอดที่จะคืนถ้ากดไม่สำเร็จ = ค่าบัตรเต็มจำนวน (ไม่คืนค่าบริการ) */
  refundOnFailureSatang: number;
}

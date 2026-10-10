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

export const AgentQuoteRequest = z
  .object({
    listingId: z.string().min(1),
    bookingMethod: BookingMethod,
    preferences: z.array(PreferenceInput).min(1).max(4),
  })
  .refine((q) => q.preferences.map((p) => p.rank).sort().join() === q.preferences.map((_, i) => i + 1).join(), {
    message: 'rank ต้องเรียง 1..n ไม่ซ้ำ',
    path: ['preferences'],
  });
export type AgentQuoteRequest = z.infer<typeof AgentQuoteRequest>;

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

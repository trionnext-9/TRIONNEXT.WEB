import { applyPercent, assertSatang, max, mul, add, type Satang } from '../money/index.js';

export interface PricingPreference {
  rank: number;
  label: string;
  quantity: number;
  maxPricePerTicketSatang: Satang;
  /** ค่าธรรมเนียมแพลตฟอร์มต้นทางต่อใบ (ประมาณการ) */
  platformFeePerTicketSatang: Satang;
}

export interface PricingPolicy {
  feePercent: number;
  minFeeSatang: Satang;
}

/**
 * ยอดชำระล่วงหน้าของคำขอกดแทน (docs/05-business-rules.md §1.3)
 * ยอดชำระ = max ต่อเงื่อนไข (ราคาต่อใบสูงสุด × จำนวน + ค่าธรรมเนียมแพลตฟอร์ม × จำนวน) + ค่าบริการ
 * ค่าบริการ = feePercent × ยอดสูงสุด ขั้นต่ำ minFeeSatang (ปรับตามราคาจริงตอน SECURED)
 */
export function quoteAgentRequest(prefs: PricingPreference[], policy: PricingPolicy) {
  if (prefs.length === 0) throw new Error('at least one preference is required');
  const lines = [...prefs]
    .sort((a, b) => a.rank - b.rank)
    .map((p) => {
      const ticketSatang = mul(assertSatang(p.maxPricePerTicketSatang), p.quantity);
      const platformFeeSatang = mul(assertSatang(p.platformFeePerTicketSatang), p.quantity);
      return {
        rank: p.rank,
        label: p.label,
        quantity: p.quantity,
        ticketSatang,
        platformFeeSatang,
        totalSatang: add(ticketSatang, platformFeeSatang),
      };
    });
  const maxTicketSatang = max(...lines.map((l) => l.totalSatang));
  const percentFee = applyPercent(maxTicketSatang, policy.feePercent);
  const estFeeSatang = percentFee > policy.minFeeSatang ? percentFee : policy.minFeeSatang;
  return {
    lines,
    maxTicketSatang,
    feePercent: policy.feePercent,
    estFeeSatang,
    totalSatang: add(maxTicketSatang, estFeeSatang),
    refundOnFailureSatang: maxTicketSatang,
  };
}

export interface SettlementInput {
  /** ยอดที่ลูกค้าจ่ายไว้ใน escrow (ค่าบัตรสูงสุด + ค่าบริการ + ส่วนต่างทางเลือกที่จ่ายเพิ่ม) */
  paidTicketSatang: Satang;
  paidFeeSatang: Satang;
  /** ราคาจริงต่อใบ × จำนวน + ค่าธรรมเนียมแพลตฟอร์มจริง */
  actualTicketSatang: Satang;
}

/**
 * ปิดงานคำขอที่ SECURED: ตัดค่าบัตรจริง + ค่าบริการจริง แล้วคืนส่วนต่าง
 * ค่าบริการจริงคิดจากฐานเดียวกับตอนเสนอราคา (ค่าบัตรรวมค่าธรรมเนียมแพลตฟอร์ม) ขั้นต่ำ minFeeSatang
 * และไม่เกินค่าบริการที่ลูกค้าจ่ายไว้
 */
export function settleSecured(input: SettlementInput, policy: PricingPolicy) {
  const percentFee = applyPercent(assertSatang(input.actualTicketSatang), policy.feePercent);
  const fee = percentFee > policy.minFeeSatang ? percentFee : policy.minFeeSatang;
  const actualFeeSatang = fee < input.paidFeeSatang ? fee : input.paidFeeSatang;
  const refundSatang =
    input.paidTicketSatang + input.paidFeeSatang - input.actualTicketSatang - actualFeeSatang;
  return { actualTicketSatang: input.actualTicketSatang, actualFeeSatang, refundSatang: assertSatang(refundSatang) };
}

/** กดไม่สำเร็จ (FAILED): คืนค่าบัตรเต็มจำนวน ไม่คืนค่าบริการ (D15, agent.refundFeeOnFailure = false) */
export function settleFailed(input: Omit<SettlementInput, 'actualTicketSatang'>) {
  return { refundSatang: assertSatang(input.paidTicketSatang), keptFeeSatang: assertSatang(input.paidFeeSatang) };
}

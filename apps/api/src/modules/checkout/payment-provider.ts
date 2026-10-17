import { randomUUID } from 'node:crypto';

import { type PaymentMethod } from '@trionnext/shared';

export interface ChargeInput {
  orderId: string;
  amountSatang: number;
  method: PaymentMethod;
}

export interface ChargeResult {
  status: 'SUCCEEDED' | 'FAILED' | 'REQUIRES_ACTION';
  providerChargeId: string;
  failureCode?: string;
}

/** Payment Adapter (docs/02-architecture.md §4) — gateway จริงตัวแรกมาใน Prompt 07 */
export interface PaymentProvider {
  readonly name: string;
  charge(input: ChargeInput): Promise<ChargeResult>;
}

export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

/** dev/test เท่านั้น: ชำระสำเร็จทันที ไม่มีเงินจริง — เลือกผ่าน config `PAYMENT_PROVIDER_DEFAULT=mock` (CLAUDE.md §5) */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';

  async charge(): Promise<ChargeResult> {
    return { status: 'SUCCEEDED', providerChargeId: `mock_${randomUUID()}` };
  }
}

export const paymentProviderFactory = {
  provide: PAYMENT_PROVIDER,
  useFactory: (): PaymentProvider => {
    const name = process.env.PAYMENT_PROVIDER_DEFAULT ?? 'mock';
    if (name === 'mock') {
      if (process.env.NODE_ENV === 'production') throw new Error('MockPaymentProvider ห้ามใช้บน production');
      return new MockPaymentProvider();
    }
    throw new Error(`payment provider "${name}" ยังไม่รองรับ — มีแค่ mock (gateway จริงมาใน Prompt 07)`);
  },
};

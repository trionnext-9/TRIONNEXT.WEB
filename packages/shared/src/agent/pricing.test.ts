import { describe, expect, it } from 'vitest';

import { quoteAgentRequest } from './pricing.js';

const policy = { feePercent: 10, minFeeSatang: 20_000 };

describe('quoteAgentRequest', () => {
  it('charges the most expensive preference plus fee', () => {
    const q = quoteAgentRequest(
      [
        { rank: 1, label: 'VIP', quantity: 2, maxPricePerTicketSatang: 650_000, platformFeePerTicketSatang: 3_000 },
        { rank: 2, label: 'A', quantity: 2, maxPricePerTicketSatang: 450_000, platformFeePerTicketSatang: 3_000 },
      ],
      policy,
    );
    expect(q.maxTicketSatang).toBe(1_306_000);
    expect(q.estFeeSatang).toBe(130_600);
    expect(q.totalSatang).toBe(1_436_600);
    expect(q.refundOnFailureSatang).toBe(1_306_000); // ไม่คืนค่าบริการ
  });

  it('applies the minimum fee of 200 baht', () => {
    const q = quoteAgentRequest(
      [{ rank: 1, label: 'C', quantity: 1, maxPricePerTicketSatang: 150_000, platformFeePerTicketSatang: 0 }],
      policy,
    );
    expect(q.estFeeSatang).toBe(20_000);
    expect(q.totalSatang).toBe(170_000);
  });

  it('sorts lines by rank', () => {
    const q = quoteAgentRequest(
      [
        { rank: 2, label: 'B', quantity: 1, maxPricePerTicketSatang: 100_000, platformFeePerTicketSatang: 0 },
        { rank: 1, label: 'A', quantity: 1, maxPricePerTicketSatang: 200_000, platformFeePerTicketSatang: 0 },
      ],
      policy,
    );
    expect(q.lines.map((l) => l.rank)).toEqual([1, 2]);
  });
});

describe('settlement', () => {
  it('refunds the difference after SECURED', async () => {
    const { settleSecured } = await import('./pricing.js');
    // จ่ายไว้ 13,060 + ค่าบริการ 1,306 ได้จริง 2 × 5,200 + ค่าธรรมเนียม 60
    const s = settleSecured(
      { paidTicketSatang: 1_306_000, paidFeeSatang: 130_600, actualTicketSatang: 1_046_000 },
      policy,
    );
    expect(s.actualFeeSatang).toBe(104_600);
    expect(s.refundSatang).toBe(1_306_000 + 130_600 - 1_046_000 - 104_600);
  });

  it('never charges more fee than was paid', async () => {
    const { settleSecured } = await import('./pricing.js');
    const s = settleSecured({ paidTicketSatang: 100_000, paidFeeSatang: 20_000, actualTicketSatang: 100_000 }, policy);
    expect(s.actualFeeSatang).toBe(20_000);
    expect(s.refundSatang).toBe(0);
  });

  it('keeps the fee when FAILED', async () => {
    const { settleFailed } = await import('./pricing.js');
    expect(settleFailed({ paidTicketSatang: 2_092_000, paidFeeSatang: 209_200 })).toEqual({
      refundSatang: 2_092_000,
      keptFeeSatang: 209_200,
    });
  });
});

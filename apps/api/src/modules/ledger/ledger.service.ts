import { Injectable } from '@nestjs/common';
import { type LedgerAccountType, type Tx } from '@trionnext/db';

/** บัญชีฝั่งสินทรัพย์: ยอด = DR − CR · ที่เหลือ (หนี้สินต่อผู้ใช้/รายได้): ยอด = CR − DR (docs/03 §6) */
const ASSET: readonly LedgerAccountType[] = ['GATEWAY_CLEARING', 'PLATFORM_BANK', 'AGENT_TICKET_COST'];
/** หนี้สินต่อผู้ใช้ ห้ามติดลบ (docs/03 §6) */
const NON_NEGATIVE: readonly LedgerAccountType[] = [
  'USER_AVAILABLE',
  'USER_PENDING',
  'USER_DEPOSIT_HELD',
  'ESCROW',
  'PAYOUT_CLEARING',
  'REFUND_CLEARING',
];

export interface LedgerLine {
  type: LedgerAccountType;
  /** บัญชีของผู้ใช้ (USER_*) ใส่ userId · บัญชีบริษัทไม่ต้องใส่ (ownerKey = PLATFORM) */
  userId?: string;
  direction: 'DEBIT' | 'CREDIT';
  amountSatang: number;
}

export interface LedgerPosting {
  kind: string;
  referenceType: string;
  referenceId: string;
  /** กันลงซ้ำ เช่น `order.paid:<orderId>` (docs/05 §5) */
  idempotencyKey: string;
  memo?: string;
  lines: LedgerLine[];
}

export class LedgerImbalanceError extends Error {}

/**
 * ลงบัญชีแบบ double-entry (CLAUDE.md §2 เงิน): ΣDR = ΣCR, 1 เหตุการณ์ = 1 LedgerTransaction ที่มี idempotencyKey
 * ต้องเรียกใน transaction เดียวกับการเปลี่ยนสถานะ · ยอด cached ใน LedgerAccount ปรับตาม sign convention
 */
@Injectable()
export class LedgerService {
  /** @returns false ถ้าเหตุการณ์นี้เคยลงแล้ว (idempotencyKey ซ้ำ) */
  async post(tx: Tx, p: LedgerPosting): Promise<boolean> {
    if (p.lines.some((l) => !Number.isInteger(l.amountSatang) || l.amountSatang <= 0)) {
      throw new LedgerImbalanceError(`ledger ${p.idempotencyKey}: amount must be a positive integer satang`);
    }
    const sum = (d: LedgerLine['direction']) =>
      p.lines.filter((l) => l.direction === d).reduce((s, l) => s + l.amountSatang, 0);
    if (sum('DEBIT') !== sum('CREDIT')) {
      throw new LedgerImbalanceError(`ledger ${p.idempotencyKey}: debit ${sum('DEBIT')} ≠ credit ${sum('CREDIT')}`);
    }

    const done = await tx.ledgerTransaction.findUnique({ where: { idempotencyKey: p.idempotencyKey } });
    if (done) return false;

    const transaction = await tx.ledgerTransaction.create({
      data: {
        kind: p.kind,
        referenceType: p.referenceType,
        referenceId: p.referenceId,
        idempotencyKey: p.idempotencyKey,
        memo: p.memo,
      },
    });
    for (const l of p.lines) {
      const ownerKey = l.userId ?? 'PLATFORM';
      const sign = ASSET.includes(l.type) === (l.direction === 'DEBIT') ? 1n : -1n;
      const account = await tx.ledgerAccount.upsert({
        where: { type_ownerKey: { type: l.type, ownerKey } },
        create: { type: l.type, ownerKey, userId: l.userId ?? null },
        update: {},
      });
      await tx.ledgerEntry.create({
        data: { transactionId: transaction.id, accountId: account.id, direction: l.direction, amountSatang: BigInt(l.amountSatang) },
      });
      const updated = await tx.ledgerAccount.update({
        where: { id: account.id },
        data: { balanceSatang: { increment: sign * BigInt(l.amountSatang) }, version: { increment: 1 } },
      });
      if (NON_NEGATIVE.includes(l.type) && updated.balanceSatang < 0n) {
        throw new LedgerImbalanceError(`ledger ${p.idempotencyKey}: ${l.type}/${ownerKey} would go negative`);
      }
    }
    return true;
  }
}

import { describe, expect, it } from 'vitest';

import {
  assertTransition,
  bookingRequestMachine,
  canTransition,
  eventListingMachine,
  InvalidStateTransitionError,
  machines,
  orderMachine,
  resaleMachine,
} from './index.js';

type AnyMachine = { name: string; table: Record<string, readonly string[]> };

describe('state machines', () => {
  for (const [key, m] of Object.entries(machines) as [string, AnyMachine][]) {
    describe(key, () => {
      const states = Object.keys(m.table);

      it('every target is a declared state', () => {
        for (const targets of Object.values(m.table)) {
          for (const t of targets) expect(states).toContain(t);
        }
      });

      it('allows every listed transition', () => {
        for (const [from, targets] of Object.entries(m.table)) {
          for (const to of targets) expect(() => assertTransition(m, from, to)).not.toThrow();
        }
      });

      it('rejects every unlisted transition', () => {
        let rejected = 0;
        for (const from of states) {
          for (const to of states) {
            if (m.table[from]?.includes(to)) continue;
            expect(() => assertTransition(m, from, to)).toThrow(InvalidStateTransitionError);
            rejected++;
          }
        }
        expect(rejected).toBeGreaterThanOrEqual(3);
      });
    });
  }

  it('booking request business cases', () => {
    // จ่ายแล้วถึงจะได้ CONFIRMED ข้ามไป SECURED ไม่ได้
    expect(canTransition(bookingRequestMachine, 'PENDING_PAYMENT', 'SECURED')).toBe(false);
    // FAILED ต้องไปคืนเงินเท่านั้น
    expect(bookingRequestMachine.table.FAILED).toEqual(['REFUNDED']);
    // ยกเลิกได้เฉพาะตอน CONFIRMED (ก่อนปิดรับ) ไม่ใช่ตอนกำลังกด
    expect(canTransition(bookingRequestMachine, 'IN_PROGRESS', 'CANCELLED')).toBe(false);
    // Supervisor ตีกลับได้
    expect(canTransition(bookingRequestMachine, 'RESULT_SUBMITTED', 'IN_PROGRESS')).toBe(true);
  });

  it('listing, order and resale business cases', () => {
    expect(canTransition(eventListingMachine, 'ENDED', 'OPEN')).toBe(false);
    expect(canTransition(orderMachine, 'EXPIRED', 'PAID')).toBe(true); // webhook มาช้า
    expect(canTransition(resaleMachine, 'COMPLETED', 'REFUNDED')).toBe(false);
  });
});

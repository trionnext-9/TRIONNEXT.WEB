import { describe, expect, it } from 'vitest';

import {
  add,
  applyBps,
  applyPercent,
  bahtToSatang,
  formatTHB,
  max,
  MoneyError,
  sub,
  vatIncluded,
} from './index.js';

describe('money', () => {
  it('adds and subtracts integer satang', () => {
    expect(add(100, 250, 5)).toBe(355);
    expect(sub(1000, 1)).toBe(999);
    expect(sub(1, 1000)).toBe(-999);
  });

  it('rejects fractional values', () => {
    expect(() => add(1.5)).toThrow(MoneyError);
    expect(() => sub(10, 0.1)).toThrow(MoneyError);
    expect(() => bahtToSatang(12.5)).toThrow(MoneyError);
    expect(() => applyPercent(100, 7.5)).toThrow(MoneyError);
    expect(() => formatTHB(0.5)).toThrow(MoneyError);
  });

  it('applies percent with half-up rounding', () => {
    expect(applyPercent(1005, 10)).toBe(101); // 100.5 → 101
    expect(applyPercent(1004, 10)).toBe(100); // 100.4 → 100
    expect(applyPercent(-1005, 10)).toBe(-101);
    expect(applyBps(10_000, 750)).toBe(750); // 7.5%
    expect(applyBps(333, 5000)).toBe(167); // 166.5 → 167
  });

  it('computes VAT included in a VAT-inclusive price', () => {
    expect(vatIncluded(10_700)).toBe(700);
    expect(vatIncluded(100)).toBe(7); // 6.54 → 7
  });

  it('converts baht to satang without floats', () => {
    expect(bahtToSatang(1234)).toBe(123_400);
    expect(bahtToSatang('1,234.5')).toBe(123_450);
    expect(bahtToSatang('0.05')).toBe(5);
    expect(() => bahtToSatang('1.234')).toThrow(MoneyError);
  });

  it('formats Thai baht', () => {
    expect(formatTHB(123_400)).toBe('฿1,234.00');
    expect(formatTHB(5)).toBe('฿0.05');
    expect(formatTHB(-150_050)).toBe('-฿1,500.50');
    expect(formatTHB(250_000, { compact: true })).toBe('฿2,500');
  });

  it('returns max', () => {
    expect(max(5, 10, 3)).toBe(10);
  });
});

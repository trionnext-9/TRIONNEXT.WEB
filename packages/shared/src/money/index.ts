/**
 * Money helpers — เงินทุกจำนวนเป็น integer หน่วยสตางค์ (1 บาท = 100 สตางค์)
 * ห้ามรับค่าทศนิยม: ทุกฟังก์ชัน throw ถ้าได้ค่าที่ไม่ใช่ safe integer
 */
export type Satang = number;

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

export function assertSatang(value: number, label = 'amount'): Satang {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be an integer number of satang, got ${value}`);
  }
  return value;
}

export function add(...amounts: Satang[]): Satang {
  return assertSatang(amounts.reduce((sum, a) => sum + assertSatang(a), 0), 'sum');
}

export function sub(a: Satang, b: Satang): Satang {
  return assertSatang(assertSatang(a) - assertSatang(b), 'difference');
}

export function mul(amount: Satang, factor: number): Satang {
  if (!Number.isSafeInteger(factor)) throw new MoneyError(`factor must be an integer, got ${factor}`);
  return assertSatang(assertSatang(amount) * factor, 'product');
}

/** หารปัดแบบ half-up (ปัดออกจากศูนย์ที่ .5) ด้วย BigInt เพื่อไม่เสียความแม่นยำ */
export function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new MoneyError('division by zero');
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const q = (n * 2n + d) / (d * 2n);
  return negative ? -q : q;
}

/** amount × basisPoints / 10_000 ปัด half-up (10% = 1000 bps) */
export function applyBps(amount: Satang, bps: number): Satang {
  assertSatang(amount);
  if (!Number.isSafeInteger(bps)) throw new MoneyError(`bps must be an integer, got ${bps}`);
  return Number(divRoundHalfUp(BigInt(amount) * BigInt(bps), 10_000n));
}

/** amount × percent / 100 ปัด half-up (percent เป็นจำนวนเต็ม) */
export function applyPercent(amount: Satang, percent: number): Satang {
  if (!Number.isSafeInteger(percent)) throw new MoneyError(`percent must be an integer, got ${percent}`);
  return applyBps(amount, percent * 100);
}

/** VAT ที่รวมอยู่ในราคา (ราคารวม VAT) — 7% = vat = total × 7 / 107 ปัด half-up */
export function vatIncluded(total: Satang, vatPercent = 7): Satang {
  assertSatang(total);
  return Number(divRoundHalfUp(BigInt(total) * BigInt(vatPercent), BigInt(100 + vatPercent)));
}

export function max(...amounts: Satang[]): Satang {
  if (amounts.length === 0) throw new MoneyError('max of empty list');
  return amounts.map((a) => assertSatang(a)).reduce((m, a) => (a > m ? a : m));
}

/** แปลงบาทเป็นสตางค์จาก "จำนวนเต็มบาท" หรือ string เช่น "1234.50" (ไม่รับ float) */
export function bahtToSatang(baht: number | string): Satang {
  if (typeof baht === 'number') {
    if (!Number.isSafeInteger(baht)) {
      throw new MoneyError(`baht number must be an integer; pass a string for fractional baht, got ${baht}`);
    }
    return assertSatang(baht * 100);
  }
  const match = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(baht.trim().replace(/,/g, ''));
  if (!match) throw new MoneyError(`invalid baht string: "${baht}"`);
  const [, sign, whole = '0', frac = ''] = match;
  const value = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  return assertSatang(sign ? -value : value);
}

const thbFormatter = new Intl.NumberFormat('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const thbCompactFormatter = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 });

/** ฿1,234.00 */
export function formatTHB(amount: Satang, opts: { compact?: boolean } = {}): string {
  assertSatang(amount);
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const whole = Math.trunc(abs / 100);
  const frac = abs % 100;
  const body =
    opts.compact && frac === 0
      ? thbCompactFormatter.format(whole)
      : thbFormatter.format(whole).replace(/\.00$/, '') + '.' + String(frac).padStart(2, '0');
  return `${negative ? '-' : ''}฿${body}`;
}

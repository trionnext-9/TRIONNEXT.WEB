import { type PrismaClient } from '@prisma/client';

import { type Tx } from './client.js';

/** เลขที่เอกสาร (docs/03-data-model.md §5) — sequence แยกต่อประเภท */
const DOCS = {
  ORDER: { seq: 'order_no_seq', prefix: 'TN', date: 'YYMM', pad: 6 },
  BOOKING_REQUEST: { seq: 'booking_request_no_seq', prefix: 'AG', date: 'YYMM', pad: 5 },
  RENTAL_BOOKING: { seq: 'rental_booking_no_seq', prefix: 'RT', date: 'YYMM', pad: 5 },
  PAYOUT: { seq: 'payout_no_seq', prefix: 'PO', date: 'YYMMDD', pad: 4 },
} as const;

export type DocumentType = keyof typeof DOCS;

/** วันที่ในเลขเอกสารใช้เวลาไทย */
export function bangkokDatePart(at: Date, format: 'YYMM' | 'YYMMDD'): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return format === 'YYMM' ? `${get('year')}${get('month')}` : `${get('year')}${get('month')}${get('day')}`;
}

export function formatDocumentNo(type: DocumentType, at: Date, n: number): string {
  const d = DOCS[type];
  return `${d.prefix}-${bangkokDatePart(at, d.date)}-${String(n).padStart(d.pad, '0')}`;
}

export async function nextDocumentNo(db: PrismaClient | Tx, type: DocumentType, at: Date): Promise<string> {
  const rows = await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT nextval('${DOCS[type].seq}') AS n`);
  const n = rows[0]?.n;
  if (n === undefined) throw new Error(`sequence ${DOCS[type].seq} returned no value`);
  return formatDocumentNo(type, at, Number(n));
}

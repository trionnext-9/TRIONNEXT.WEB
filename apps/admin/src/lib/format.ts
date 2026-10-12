import { formatTHB } from '@trionnext/shared';

/** เงินเก็บเป็นสตางค์ (Int) — แปลงเป็นข้อความที่ชั้นแสดงผลเท่านั้น */
export const money = (satang: number | null | undefined) =>
  satang == null ? '–' : formatTHB(satang);

const tz = 'Asia/Bangkok';

/** เก็บ UTC แปลงเป็นเวลาไทยที่ชั้นแสดงผลเท่านั้น */
export function dateTime(iso: string | null | undefined) {
  if (!iso) return '–';
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function date(iso: string | null | undefined) {
  if (!iso) return '–';
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: tz,
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(new Date(iso));
}

import { type ListingSummary } from './types';

/**
 * ตัวกรองหน้า /upcoming (ผู้ใช้ขอ 2026-10-14) — server ดึงงานมาครบแล้ว กรองฝั่ง client ได้ทันที
 * ค่าที่เลือกเก็บใน query string เพื่อแชร์ลิงก์/รีเฟรชแล้วได้ผลเดิม
 */
export const UPCOMING_STATUSES = [
  'open',
  'nearly_full',
  'full',
  'coming_soon',
  'closed',
  'ended',
  'cancelled',
] as const;
export type UpcomingStatus = (typeof UPCOMING_STATUSES)[number];

export const UPCOMING_SORTS = ['soon', 'late', 'price'] as const;
export type UpcomingSort = (typeof UPCOMING_SORTS)[number];

export interface UpcomingFilter {
  q: string;
  status: UpcomingStatus | '';
  type: string;
  province: string;
  /** เดือนที่แสดงตามเวลาไทย รูปแบบ YYYY-MM */
  month: string;
  sort: UpcomingSort;
}

export const DEFAULT_UPCOMING_FILTER: UpcomingFilter = {
  q: '',
  status: '',
  type: '',
  province: '',
  month: '',
  sort: 'soon',
};

/** เฉพาะข้อมูลที่ตัวกรองใช้ — ส่งให้ client แทน ListingSummary ทั้งก้อน */
export interface UpcomingItem {
  id: string;
  status: ListingSummary['status'];
  nearlyFull: boolean;
  eventType: string;
  province: string;
  month: string | null;
  showAt: string | null;
  priceSatang: number | null;
  /** ชื่องาน ศิลปิน สถานที่ จังหวัด (ตัวพิมพ์เล็ก) สำหรับช่องค้นหา */
  text: string;
}

const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase().trim();

const monthFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: '2-digit',
});

/** เดือนตามเวลาไทย เช่น 2026-10-31T18:00Z → "2026-11" */
export const monthKey = (iso: string) => monthFormat.format(new Date(iso));

export function toUpcomingItem(l: ListingSummary): UpcomingItem {
  return {
    id: l.id,
    status: l.status,
    nearlyFull: l.nearlyFull,
    eventType: l.eventType,
    province: l.province,
    month: l.firstShowAt ? monthKey(l.firstShowAt) : null,
    showAt: l.firstShowAt,
    priceSatang: l.minFaceValueSatang,
    text: norm([l.title, l.titleEn ?? '', ...l.artists, l.venueName, l.province].join(' ')),
  };
}

/** "เปิดรับ" รวมงานใกล้เต็มด้วย — ความหมายเดียวกับ GET /v1/events?status=open */
export function matchesStatus(i: UpcomingItem, status: UpcomingStatus | ''): boolean {
  switch (status) {
    case '':
      return true;
    case 'open':
      return i.status === 'OPEN';
    case 'nearly_full':
      return i.status === 'OPEN' && i.nearlyFull;
    default:
      return i.status === status.toUpperCase();
  }
}

function matchesOthers(i: UpcomingItem, f: UpcomingFilter): boolean {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  return (
    words.every((w) => i.text.includes(w)) &&
    (!f.type || i.eventType === f.type) &&
    (!f.province || i.province === f.province) &&
    (!f.month || i.month === f.month)
  );
}

// งานที่ยังไม่มีวันแสดง/ราคา อยู่ท้ายสุดเสมอ
const LAST = '￿';
const soon = (a: UpcomingItem, b: UpcomingItem) =>
  (a.showAt ?? LAST).localeCompare(b.showAt ?? LAST);
const SORTERS: Record<UpcomingSort, (a: UpcomingItem, b: UpcomingItem) => number> = {
  soon,
  late: (a, b) => (b.showAt ?? '').localeCompare(a.showAt ?? ''),
  price: (a, b) =>
    (a.priceSatang ?? Number.MAX_SAFE_INTEGER) - (b.priceSatang ?? Number.MAX_SAFE_INTEGER) ||
    soon(a, b),
};

/** ผลลัพธ์ที่เรียงแล้ว + จำนวนงานต่อสถานะภายใต้ตัวกรองอื่น (ไม่นับตัวกรองสถานะเอง) */
export function filterUpcoming(items: UpcomingItem[], f: UpcomingFilter) {
  const pool = items.filter((i) => matchesOthers(i, f));
  const counts = Object.fromEntries(
    (['', ...UPCOMING_STATUSES] as const).map((s) => [
      s,
      pool.filter((i) => matchesStatus(i, s)).length,
    ]),
  ) as Record<UpcomingStatus | '', number>;
  const results = pool.filter((i) => matchesStatus(i, f.status)).sort(SORTERS[f.sort]);
  return { results, counts };
}

export const isFiltered = (f: UpcomingFilter) =>
  Boolean(f.q.trim() || f.status || f.type || f.province || f.month);

const pick = <T extends string>(list: readonly T[], v: string): T | undefined =>
  list.find((x) => x === v);

export function parseUpcomingFilter(
  sp: Record<string, string | string[] | undefined>,
): UpcomingFilter {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) ?? '';
  };
  return {
    q: one('q').slice(0, 100),
    status: pick(UPCOMING_STATUSES, one('status')) ?? '',
    type: one('type'),
    province: one('province'),
    month: /^\d{4}-\d{2}$/.test(one('month')) ? one('month') : '',
    sort: pick(UPCOMING_SORTS, one('sort')) ?? DEFAULT_UPCOMING_FILTER.sort,
  };
}

/** query string ของตัวกรอง — ไม่ใส่ค่าตั้งต้น ลิงก์จะได้สั้น */
export function upcomingQuery(f: UpcomingFilter): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  for (const k of ['status', 'type', 'province', 'month'] as const) if (f[k]) p.set(k, f[k]);
  if (f.sort !== DEFAULT_UPCOMING_FILTER.sort) p.set('sort', f.sort);
  return p.toString();
}

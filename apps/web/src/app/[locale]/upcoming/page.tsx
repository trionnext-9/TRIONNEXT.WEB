import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type FilterOption, UpcomingBrowser } from '@/components/upcoming-browser';
import { UpcomingEventCard } from '@/components/upcoming-event-card';
import { api } from '@/lib/api';
import { monthYear } from '@/lib/format';
import { type ListingSummary, type Page } from '@/lib/types';
import { parseUpcomingFilter, toUpcomingItem } from '@/lib/upcoming-filter';

// ลำดับตาม eventType ใน schema (CONCERT | FESTIVAL | SPORT | EXHIBITION | OTHER) — ค่าอื่นต่อท้าย
const EVENT_TYPES = ['CONCERT', 'FESTIVAL', 'SPORT', 'EXHIBITION', 'OTHER'];
const typeRank = (v: string) =>
  EVENT_TYPES.includes(v) ? EVENT_TYPES.indexOf(v) : EVENT_TYPES.length;

export async function generateMetadata() {
  const t = await getTranslations('home');
  return { title: t('upcomingTitle') };
}

/** ดึงงานทุกหน้า (API ให้ครั้งละไม่เกิน 50) — กันวนไม่จบด้วยจำนวนหน้าสูงสุด */
async function allEvents(): Promise<ListingSummary[]> {
  const out: ListingSummary[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < 20; i++) {
    const page: Page<ListingSummary> = await api<Page<ListingSummary>>(
      `/events?limit=50${cursor ? `&cursor=${cursor}` : ''}`,
    );
    out.push(...page.data);
    cursor = page.nextCursor;
    if (!cursor) break;
  }
  return out;
}

const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))];

/**
 * "ดูทั้งหมด" ของส่วนงานเร็วๆ นี้บนหน้าแรก — การ์ดแบบเดียวกัน (ผู้ใช้ขอ 2026-10-13)
 * มีตัวกรอง ค้นหา/สถานะ/ประเภท/จังหวัด/เดือน + เรียงลำดับ (ผู้ใช้ขอ 2026-10-14) ค่าตั้งต้นเรียงตามวันแสดง
 * งานที่ปิดรับแล้ว: โปสเตอร์สีเดิม ปุ่มสีเทา กดดูรายละเอียดได้ แต่จองไม่ได้
 */
export default async function UpcomingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tst = await getTranslations('status');
  const tty = await getTranslations('eventType');
  const listings = await allEvents();
  const items = listings.map(toUpcomingItem);

  const types: FilterOption[] = uniq(items.map((i) => i.eventType))
    .sort((a, b) => typeRank(a) - typeRank(b))
    .map((v) => ({ value: v, label: tty.has(v) ? tty(v) : v }));
  const provinces: FilterOption[] = uniq(items.map((i) => i.province))
    .sort((a, b) => a.localeCompare(b, 'th'))
    .map((v) => ({ value: v, label: v }));
  const months: FilterOption[] = uniq(items.map((i) => i.month))
    .sort()
    .map((v) => ({ value: v, label: monthYear(`${v}-15T12:00:00+07:00`, locale) }));

  // ค่าจากลิงก์ที่ไม่มีในตัวเลือกแล้ว (เช่นงานในจังหวัดนั้นจบไปแล้ว) ให้กลับเป็น "ทั้งหมด"
  const parsed = parseUpcomingFilter(await searchParams);
  const known = (opts: FilterOption[], v: string) => (opts.some((o) => o.value === v) ? v : '');
  const initial = {
    ...parsed,
    type: known(types, parsed.type),
    province: known(provinces, parsed.province),
    month: known(months, parsed.month),
  };

  const cards = Object.fromEntries(
    listings.map((l) => [
      l.id,
      <UpcomingEventCard
        key={l.id}
        listing={l}
        statusLabel={tst(l.status === 'OPEN' && l.nearlyFull ? 'NEARLY_FULL' : l.status)}
        fill
      />,
    ]),
  );

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('upcomingTitle')}</h1>
      </header>
      {listings.length === 0 ? (
        <EmptyState title={t('upcomingEmptyTitle')} description={t('upcomingEmptyBody')} />
      ) : (
        <UpcomingBrowser
          items={items}
          cards={cards}
          types={types}
          provinces={provinces}
          months={months}
          initial={initial}
        />
      )}
    </div>
  );
}

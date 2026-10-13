import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { UpcomingEventCard } from '@/components/upcoming-event-card';
import { api } from '@/lib/api';
import { type ListingSummary, type Page } from '@/lib/types';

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

/**
 * "ดูทั้งหมด" ของส่วนงานเร็วๆ นี้บนหน้าแรก — การ์ดแบบเดียวกัน เรียงตามวันแสดง (ผู้ใช้ขอ 2026-10-13)
 * งานที่ปิดรับแล้ว: โปสเตอร์สีเดิม ปุ่มสีเทา กดดูรายละเอียดได้ แต่จองไม่ได้
 */
export default async function UpcomingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tst = await getTranslations('status');
  const events = (await allEvents()).sort((a, b) =>
    (a.firstShowAt ?? '').localeCompare(b.firstShowAt ?? ''),
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('upcomingTitle')}</h1>
        <p className="text-muted">{t('upcomingSub')}</p>
      </header>
      {events.length === 0 ? (
        <EmptyState title={t('upcomingEmptyTitle')} description={t('upcomingEmptyBody')} />
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((l) => (
            <li key={l.id}>
              <UpcomingEventCard
                listing={l}
                statusLabel={tst(l.status === 'OPEN' && l.nearlyFull ? 'NEARLY_FULL' : l.status)}
                fill
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

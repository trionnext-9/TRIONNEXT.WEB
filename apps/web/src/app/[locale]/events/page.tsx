import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ListingCard } from '@/components/listing-card';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { type ListingSummary, type Page } from '@/lib/types';

// ทั้งหมด · เปิดรับ · ใกล้เต็ม · เร็วๆ นี้ · ปิดรับแล้ว — เอา "เต็ม · Waitlist" ออก งานที่เต็มดูได้ใน "ทั้งหมด" (ผู้ใช้ขอ 2026-10-26)
const FILTERS = [
  ['', 'filterAll'],
  ['open', 'filterOpen'],
  ['nearly_full', 'filterNearlyFull'],
  ['coming_soon', 'filterComingSoon'],
  ['closed', 'filterClosed'],
] as const;

export async function generateMetadata() {
  const t = await getTranslations('events');
  return { title: t('title') };
}

export default async function EventsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { status = '' } = await searchParams;
  const t = await getTranslations('events');
  const valid = FILTERS.some(([v]) => v === status) ? status : '';
  const page = await api<Page<ListingSummary>>(`/events${valid ? `?status=${valid}` : ''}`);
  const now = Date.now();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-[65ch] text-muted">{t('intro')}</p>
      </header>
      <nav aria-label={t('title')} className="-mx-1 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([value, key]) => {
          const active = value === valid;
          return (
            <Link
              key={key}
              href={value ? `/events?status=${value}` : '/events'}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
                active ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface hover:bg-surface-2'
              }`}
            >
              {t(key)}
            </Link>
          );
        })}
      </nav>
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {page.data.map((l) => (
            <ListingCard key={l.id} listing={l} now={now} />
          ))}
        </div>
      )}
    </div>
  );
}

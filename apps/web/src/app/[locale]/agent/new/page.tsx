import { EmptyState } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { RequestBuilder } from '@/components/request-builder';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { getMe } from '@/lib/session';
import { type ListingDetail } from '@/lib/types';

export async function generateMetadata() {
  const t = await getTranslations('builder');
  return { title: t('title') };
}

export default async function NewRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ listing?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { listing: slug } = await searchParams;
  if (!slug) notFound();
  const t = await getTranslations('builder');
  const tc = await getTranslations('countdown');
  const tcm = await getTranslations('common');
  const me = await getMe();
  let listing: ListingDetail;
  try {
    listing = await api<ListingDetail>(`/events/${encodeURIComponent(slug)}`, { revalidate: false });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        {/* ปุ่มย้อนกลับเป็นลูกศรสีฟ้าอย่างเดียว ไม่มีชื่องาน (ผู้ใช้ขอ 2026-10-14) — ชื่องานอยู่ใน aria-label ให้ screen reader */}
        <Link
          href={`/events/${listing.slug}`}
          aria-label={`${tcm('back')}: ${listing.title}`}
          className="-ml-2.5 grid size-11 place-items-center rounded-full text-primary hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-6"
          >
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        {/* ข้อความอธิบายการเรียงเงื่อนไข (builder.intro) ย้ายไปเป็น popup ตอนกด "ฝากกดบัตรงานนี้" ในหน้างาน (ผู้ใช้ขอ 2026-10-14) */}
        <p className="font-mono text-xs text-muted">
          {tc('onSaleAt')} {dateTime(listing.onSaleAt, locale)} · {tc('closesIn')} {dateTime(listing.requestCloseAt, locale)}
        </p>
      </header>
      {listing.status === 'OPEN' ? (
        <RequestBuilder listing={listing} viewer={{ signedIn: me != null, phoneVerified: me?.phoneVerified ?? false }} />
      ) : (
        <EmptyState title={listing.status === 'COMING_SOON' ? t('notOpenYet') : t('notAccepting')} />
      )}
    </div>
  );
}

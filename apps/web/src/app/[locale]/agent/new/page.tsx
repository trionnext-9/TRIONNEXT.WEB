import { EmptyState } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { RequestBuilder } from '@/components/request-builder';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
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
        <Link href={`/events/${listing.slug}`} className="text-sm text-muted hover:text-ink">
          ← {listing.title}
        </Link>
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-[65ch] text-muted">{t('intro')}</p>
        <p className="font-mono text-xs text-muted">
          {tc('onSaleAt')} {dateTime(listing.onSaleAt, locale)} · {tc('closesIn')} {dateTime(listing.requestCloseAt, locale)}
        </p>
      </header>
      {listing.status === 'OPEN' ? (
        <RequestBuilder listing={listing} />
      ) : (
        <EmptyState title={t('notAccepting')} />
      )}
    </div>
  );
}

import { EmptyState } from '@trionnext/ui';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';

import { ListingCard } from '@/components/listing-card';
import { RentalCard } from '@/components/rental-card';
import { ResaleCard } from '@/components/resale-card';
import { SearchForm } from '@/components/search-form';
import { Section } from '@/components/section';
import { api } from '@/lib/api';
import { type ListingSummary, type RentalItem, type ResaleItem } from '@/lib/types';

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { q = '' } = await searchParams;
  const t = await getTranslations('search');
  const term = q.trim().slice(0, 100);
  const res = term
    ? await api<{ events: ListingSummary[]; rentals: RentalItem[]; resale: ResaleItem[] }>(
        `/search?q=${encodeURIComponent(term)}`,
        { revalidate: false },
      )
    : null;
  const total = res ? res.events.length + res.rentals.length + res.resale.length : 0;
  const now = Date.now();
  const action = (await getLocale()) === 'th' ? '/search' : `/${locale}/search`;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-display text-3xl font-bold">{term ? t('title', { q: term }) : t('titleEmpty')}</h1>
      <SearchForm action={action} defaultValue={term} large />
      {!term ? (
        <p className="text-muted">{t('hint')}</p>
      ) : total === 0 ? (
        <EmptyState title={t('none')} />
      ) : (
        <>
          {res!.events.length > 0 ? (
            <Section title={t('events')}>
              <div className="grid gap-4 md:grid-cols-2">
                {res!.events.map((l) => (
                  <ListingCard key={l.id} listing={l} now={now} />
                ))}
              </div>
            </Section>
          ) : null}
          {res!.resale.length > 0 ? (
            <Section title={t('resale')}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {res!.resale.map((r) => (
                  <ResaleCard key={r.id} item={r} />
                ))}
              </div>
            </Section>
          ) : null}
          {res!.rentals.length > 0 ? (
            <Section title={t('rentals')}>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {res!.rentals.map((r) => (
                  <RentalCard key={r.id} item={r} />
                ))}
              </div>
            </Section>
          ) : null}
        </>
      )}
    </div>
  );
}

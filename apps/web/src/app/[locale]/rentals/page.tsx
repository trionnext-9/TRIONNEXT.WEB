import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { RentalCard } from '@/components/rental-card';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { type Page, type RentalItem } from '@/lib/types';

const TYPES = ['CAMERA', 'LENS', 'PHONE'] as const;

export async function generateMetadata() {
  const t = await getTranslations('rentals');
  return { title: t('title') };
}

export default async function RentalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { type } = await searchParams;
  const t = await getTranslations('rentals');
  const valid = TYPES.find((x) => x === type);
  const page = await api<Page<RentalItem>>(`/rentals/products${valid ? `?type=${valid}` : ''}`);
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-[65ch] text-muted">{t('intro')}</p>
      </header>
      <nav aria-label={t('title')} className="-mx-1 flex gap-2 overflow-x-auto pb-1">
        {[undefined, ...TYPES].map((x) => (
          <Link
            key={x ?? 'all'}
            href={x ? `/rentals?type=${x}` : '/rentals'}
            aria-current={x === valid ? 'page' : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
              x === valid ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface hover:bg-surface-2'
            }`}
          >
            {x ? t(x) : t('all')}
          </Link>
        ))}
      </nav>
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {page.data.map((r) => (
            <RentalCard key={r.id} item={r} />
          ))}
        </div>
      )}
    </div>
  );
}

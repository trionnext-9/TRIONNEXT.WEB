import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ResaleCard } from '@/components/resale-card';
import { api } from '@/lib/api';
import { type Page, type ResaleItem } from '@/lib/types';

export async function generateMetadata() {
  const t = await getTranslations('resale');
  return { title: t('title') };
}

export default async function ResalePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('resale');
  const page = await api<Page<ResaleItem>>('/resale/listings');
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-[65ch] text-muted">{t('intro')}</p>
      </header>
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {page.data.map((r) => (
            <ResaleCard key={r.id} item={r} />
          ))}
        </div>
      )}
    </div>
  );
}

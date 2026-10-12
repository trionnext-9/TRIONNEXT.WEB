import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type DataList, type MyWishlistItem } from '@/lib/account-types';
import { dateTime, hueOf } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton } from '../_components/account-ui';

export default async function WishlistPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.wishlist');
  const ts = await getTranslations('status');
  const tr = await getTranslations('rentals');
  const tp = await getTranslations('accountPages.pending');
  const page = await authedApi<DataList<MyWishlistItem>>(locale, '/account/wishlist', '/me/wishlist');
  const items = page.data.filter((w) => w.event || w.product);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      {items.length === 0 ? (
        <EmptyState
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/events"
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
              >
                {t('browseEvents')}
              </Link>
              <Link
                href="/rentals"
                className="inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-primary-soft"
              >
                {t('browseRentals')}
              </Link>
            </div>
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => {
            const seed = w.event?.slug ?? w.product?.brand ?? w.id;
            const h = hueOf(seed);
            return (
              <li key={w.id} className="relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
                <div
                  aria-hidden
                  className="flex h-20 items-end p-3"
                  style={{ background: `linear-gradient(135deg, hsl(${h} 30% 88%), hsl(${h} 35% 74%))` }}
                >
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-navy">
                    {w.event ? t('typeEvent') : t('typeRental')}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  {w.event ? (
                    <>
                      <Link href={`/events/${w.event.slug}`} className="font-semibold after:absolute after:inset-0 focus-visible:outline-none">
                        {w.event.title}
                      </Link>
                      <p className="text-xs text-muted">{w.event.venueName}</p>
                      <p className="text-xs">{t('onSale', { date: dateTime(w.event.onSaleAt, locale) })}</p>
                      {ts.has(w.event.status) ? (
                        <Badge tone="neutral" className="w-fit">
                          {ts(w.event.status)}
                        </Badge>
                      ) : null}
                    </>
                  ) : w.product ? (
                    <>
                      <Link href={`/rentals/${w.product.slug}`} className="font-semibold after:absolute after:inset-0 focus-visible:outline-none">
                        {w.product.name}
                      </Link>
                      <p className="text-xs text-muted">
                        {tr.has(w.product.type) ? tr(w.product.type) : w.product.type} · {w.product.brand}
                      </p>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <PendingButton id="manage-wishlist" label={t('manage')} note={tp('note', { prompt: '10' })} />
    </div>
  );
}

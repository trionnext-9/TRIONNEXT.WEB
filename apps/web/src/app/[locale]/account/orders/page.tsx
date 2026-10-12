import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type DataList, type MyOrder } from '@/lib/account-types';
import { date, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, TabNav } from '../_components/account-ui';

import { ORDER_TONE, REFUND_TONE } from './tones';

const TYPES = ['all', 'AGENT', 'RENTAL', 'RESALE'] as const;

export default async function MyOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tab: rawTab } = await searchParams;
  const t = await getTranslations('accountPages.orders');
  const ts = await getTranslations('accountPages.orderStatus');
  const tr = await getTranslations('accountPages.refundStatus');
  const tt = await getTranslations('accountPages.orderType');
  const page = await authedApi<DataList<MyOrder>>(locale, '/account/orders', '/me/orders');
  const tab = (TYPES as readonly string[]).includes(rawTab ?? '') ? (rawTab as (typeof TYPES)[number]) : 'all';
  const rows = tab === 'all' ? page.data : page.data.filter((o) => o.type === tab);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <TabNav
        label={t('title')}
        base="/account/orders"
        current={tab}
        tabs={TYPES.map((k) => ({
          key: k,
          label: k === 'all' ? t('tabAll') : tt(k),
          count: k === 'all' ? page.data.length : page.data.filter((o) => o.type === k).length,
        }))}
      />
      {rows.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((o) => (
            <li
              key={o.orderNo}
              className="relative grid gap-3 rounded-lg border border-line bg-surface p-4 transition-shadow focus-within:shadow-md hover:shadow-md sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-muted">{o.orderNo}</span>
                  <Badge tone="neutral">{tt(o.type)}</Badge>
                  <Badge tone={ORDER_TONE[o.status] ?? 'neutral'}>{ts(o.status)}</Badge>
                </div>
                <Link href={`/account/orders/${o.orderNo}`} className="font-semibold after:absolute after:inset-0 focus-visible:outline-none">
                  {o.title ?? t(`purpose.${o.purpose}`)}
                </Link>
                <p className="text-xs text-muted">
                  {t('createdAt', { date: date(o.createdAt, locale) })}
                  {o.requestNo ? ` · ${o.requestNo}` : ''}
                </p>
                {o.refund ? (
                  <p className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted">{t('refund')}</span>
                    <Badge tone={REFUND_TONE[o.refund.latestStatus] ?? 'neutral'}>{tr(o.refund.latestStatus)}</Badge>
                    <span className="font-mono tabular-nums">{money(o.refund.amountSatang)}</span>
                  </p>
                ) : null}
              </div>
              <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center">
                <span className="font-display text-lg font-bold tabular-nums">{money(o.totalSatang)}</span>
                <span aria-hidden className="text-sm font-semibold text-primary">
                  {t('view')} →
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

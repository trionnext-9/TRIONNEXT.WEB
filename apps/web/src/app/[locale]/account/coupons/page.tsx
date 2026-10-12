import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type DataList, type MyCoupon } from '@/lib/account-types';
import { date, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, TabNav } from '../_components/account-ui';

const TABS = { available: ['AVAILABLE', 'UPCOMING'], used: ['USED'], expired: ['EXPIRED'] } as const;
type Tab = keyof typeof TABS;

export default async function CouponsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tab: rawTab } = await searchParams;
  const t = await getTranslations('accountPages.coupons');
  const tt = await getTranslations('accountPages.orderType');
  const page = await authedApi<DataList<MyCoupon>>(locale, '/account/coupons', '/me/coupons');
  const inTab = (k: Tab) => page.data.filter((c) => (TABS[k] as readonly string[]).includes(c.state));
  const tab: Tab = rawTab && rawTab in TABS ? (rawTab as Tab) : 'available';
  const rows = inTab(tab);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <TabNav
        label={t('title')}
        base="/account/coupons"
        current={tab}
        tabs={(Object.keys(TABS) as Tab[]).map((k) => ({ key: k, label: t(`tab.${k}`), count: inTab(k).length }))}
      />
      {rows.length === 0 ? (
        <EmptyState title={t(`empty.${tab}`)} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {rows.map((c) => {
            const off = c.state === 'USED' || c.state === 'EXPIRED';
            return (
              <li
                key={c.code}
                className={`grid grid-cols-[6.5rem_minmax(0,1fr)] overflow-hidden rounded-lg border bg-surface ${off ? 'border-line opacity-80' : 'border-primary/40'}`}
              >
                <div className={`flex flex-col items-center justify-center gap-0.5 p-3 text-center ${off ? 'bg-surface-2 text-muted' : 'bg-primary text-primary-ink'}`}>
                  <span className="font-display text-xl font-bold leading-tight tabular-nums">
                    {c.type === 'PERCENT' ? `${c.value}%` : money(c.value, true)}
                  </span>
                  <span className="text-[11px] font-semibold">{t('off')}</span>
                </div>
                <div className="relative flex min-w-0 flex-col gap-1.5 border-l-2 border-dashed border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{c.code}</span>
                    <Badge tone={c.state === 'AVAILABLE' ? 'success' : c.state === 'UPCOMING' ? 'primary' : 'neutral'}>
                      {t(`state.${c.state}`)}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {c.appliesTo.length ? t('appliesTo', { types: c.appliesTo.map((x) => tt(x)).join(', ') }) : t('appliesAll')}
                  </p>
                  <p className="text-xs text-muted">
                    {c.minSpendSatang > 0 ? `${t('minSpend', { amount: money(c.minSpendSatang) })} · ` : ''}
                    {c.maxDiscountSatang ? t('maxDiscount', { amount: money(c.maxDiscountSatang) }) : ''}
                  </p>
                  <p className="text-xs">
                    {c.state === 'USED' && c.lastUsedAt
                      ? t('usedAt', { date: date(c.lastUsedAt, locale) })
                      : c.state === 'UPCOMING'
                        ? t('startsAt', { date: date(c.startsAt, locale) })
                        : t('endsAt', { date: date(c.endsAt, locale) })}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

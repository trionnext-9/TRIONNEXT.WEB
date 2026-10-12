import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type DataList, type MyResale } from '@/lib/account-types';
import { dateTime, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton, StatTile, TabNav } from '../_components/account-ui';

const ACTIVE = ['DRAFT', 'PENDING_REVIEW', 'LISTED', 'REJECTED', 'RESERVED', 'SOLD', 'DELIVERED', 'DISPUTED'];
type Tab = 'active' | 'history';

const TONE: Record<string, 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'marquee'> = {
  DRAFT: 'neutral',
  PENDING_REVIEW: 'warning',
  LISTED: 'primary',
  REJECTED: 'danger',
  RESERVED: 'marquee',
  SOLD: 'marquee',
  DELIVERED: 'primary',
  COMPLETED: 'success',
  DISPUTED: 'danger',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
  REFUNDED: 'neutral',
};

/** สถานะฝั่งผู้ซื้อ (ไม่เปิดเผยตัวตนผู้ซื้อ) */
function buyerKey(r: MyResale) {
  if (r.status === 'RESERVED') return 'buyerCheckout';
  if (r.status === 'COMPLETED') return r.buyerConfirmedAt ? 'buyerConfirmed' : 'buyerAuto';
  if (r.status === 'DISPUTED') return 'buyerDispute';
  if (r.status === 'DELIVERED') return 'buyerWaitConfirm';
  if (r.status === 'SOLD') return 'buyerPaid';
  if (r.status === 'REFUNDED') return 'buyerRefunded';
  return r.hasBuyer ? 'buyerPaid' : 'buyerNone';
}

export default async function MyResalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tab: rawTab } = await searchParams;
  const t = await getTranslations('accountPages.resales');
  const ts = await getTranslations('accountPages.resaleStatus');
  const tp = await getTranslations('accountPages.pending');
  const page = await authedApi<DataList<MyResale>>(locale, '/account/resales', '/me/resales');

  const active = page.data.filter((r) => ACTIVE.includes(r.status));
  const history = page.data.filter((r) => !ACTIVE.includes(r.status));
  const tab: Tab = rawTab === 'history' || rawTab === 'active' ? rawTab : active.length || !history.length ? 'active' : 'history';
  const rows = tab === 'active' ? active : history;
  const listed = page.data.filter((r) => r.status === 'LISTED').length;
  const inProgress = page.data
    .filter((r) => ['SOLD', 'DELIVERED', 'DISPUTED'].includes(r.status))
    .reduce((s, r) => s + r.payoutSatang, 0);
  const earned = page.data.filter((r) => r.status === 'COMPLETED').reduce((s, r) => s + r.payoutSatang, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        intro={t('intro')}
        aside={
          <Link
            href="/account/tickets"
            className="inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-primary-soft"
          >
            {t('fromTickets')}
          </Link>
        }
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={t('statListed')} value={String(listed)} />
        <StatTile label={t('statInProgress')} value={money(inProgress)} hint={t('statInProgressHint')} />
        <StatTile label={t('statEarned')} value={money(earned)} hint={t('statEarnedHint')} tone="primary" />
      </div>
      <TabNav
        label={t('title')}
        base="/account/resales"
        current={tab}
        tabs={[
          { key: 'active', label: t('tabActive'), count: active.length },
          { key: 'history', label: t('tabHistory'), count: history.length },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState title={tab === 'active' ? t('emptyTitle') : t('emptyHistoryTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((r) => {
            const diffPct = Math.round(((r.askPriceSatang - r.faceValueSatang) * 100) / r.faceValueSatang);
            const seat = [r.sectionLabel, r.rowLabel ? t('row', { row: r.rowLabel }) : null, r.seatLabel ? t('seat', { seat: r.seatLabel }) : null]
              .filter(Boolean)
              .join(' · ');
            const editable = r.status === 'PENDING_REVIEW' || r.status === 'LISTED' || r.status === 'REJECTED';
            return (
              <li key={r.id} className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_16rem]">
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={TONE[r.status] ?? 'neutral'}>{ts(r.status)}</Badge>
                    {r.source === 'VIA_TRION' ? (
                      <Badge tone="success">{t('verified')}</Badge>
                    ) : (
                      <Badge tone="neutral">{t('external')}</Badge>
                    )}
                    {r.quantity > 1 ? <span className="text-xs text-muted">{t('set', { n: r.quantity })}</span> : null}
                  </div>
                  <h2 className="font-display text-lg font-semibold leading-snug">
                    <Link href={`/events/${r.event.slug}`}>{r.event.title}</Link>
                  </h2>
                  <p className="text-sm text-muted">
                    {r.showtime.label ? `${r.showtime.label} · ` : ''}
                    {dateTime(r.showtime.startsAt, locale)} · {r.event.venueName}
                  </p>
                  <p className="font-mono text-xs">{seat}</p>
                  <p className="text-sm">
                    <span className="text-muted">{t('buyer')}: </span>
                    {t(buyerKey(r))}
                    {r.status === 'SOLD' && r.deliverBy ? ` · ${t('deliverBy', { at: dateTime(r.deliverBy, locale) })}` : ''}
                  </p>
                  {r.status === 'REJECTED' && r.rejectReason ? (
                    <p className="rounded-md border border-danger/40 bg-danger-soft p-3 text-sm">
                      <span className="font-semibold">{t('rejectReason')}: </span>
                      {r.rejectReason}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col gap-3 md:border-l md:border-dashed md:border-line md:pl-4">
                  <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
                    <dt className="text-muted">{t('face')}</dt>
                    <dd className="text-right font-mono tabular-nums">{money(r.faceValueSatang)}</dd>
                    <dt className="text-muted">{t('ask')}</dt>
                    <dd className="text-right font-mono font-semibold tabular-nums">{money(r.askPriceSatang)}</dd>
                    <dd className="col-span-2 text-right text-xs text-muted">
                      {t('vsFace', { sign: diffPct > 0 ? '+' : '', percent: diffPct })}
                    </dd>
                    <dt className="text-muted">{t('sellerFee')}</dt>
                    <dd className="text-right font-mono tabular-nums">−{money(r.sellerFeeSatang)}</dd>
                    <dt className="border-t border-line pt-1 font-semibold">{t('payout')}</dt>
                    <dd className="border-t border-line pt-1 text-right font-mono font-bold tabular-nums">{money(r.payoutSatang)}</dd>
                  </dl>
                  {editable ? (
                    <PendingButton id={`edit-${r.id}`} label={t('edit')} note={tp('note', { prompt: '13' })} />
                  ) : r.status === 'SOLD' ? (
                    <PendingButton id={`deliver-${r.id}`} variant="primary" label={t('deliver')} note={tp('note', { prompt: '13' })} />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type DataList, type MyRental } from '@/lib/account-types';
import { dateTime, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton, TabNav } from '../_components/account-ui';

const CURRENT = ['PENDING_PAYMENT', 'CONFIRMED', 'READY_FOR_PICKUP', 'ACTIVE', 'OVERDUE', 'RETURNED', 'INSPECTED', 'DAMAGE_CLAIM'];
type Tab = 'current' | 'history';

const TONE: Record<string, 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'marquee'> = {
  PENDING_PAYMENT: 'warning',
  CONFIRMED: 'primary',
  READY_FOR_PICKUP: 'primary',
  ACTIVE: 'marquee',
  OVERDUE: 'danger',
  RETURNED: 'primary',
  INSPECTED: 'primary',
  DAMAGE_CLAIM: 'danger',
  COMPLETED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'neutral',
};

/** ตำแหน่งบน timeline: ยืนยัน → พร้อมรับ → กำลังเช่า → คืนแล้ว → ตรวจสภาพ → คืนมัดจำ */
const STEP_OF: Record<string, number> = {
  CONFIRMED: 0,
  READY_FOR_PICKUP: 1,
  ACTIVE: 2,
  OVERDUE: 2,
  RETURNED: 3,
  DAMAGE_CLAIM: 4,
  INSPECTED: 4,
  COMPLETED: 6,
};
const STEPS = ['stepConfirmed', 'stepReady', 'stepActive', 'stepReturned', 'stepInspected', 'stepDeposit'] as const;

export default async function MyRentalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tab: rawTab } = await searchParams;
  const t = await getTranslations('accountPages.rentals');
  const ts = await getTranslations('accountPages.rentalStatus');
  const tp = await getTranslations('accountPages.pending');
  const page = await authedApi<DataList<MyRental>>(locale, '/account/rentals', '/me/rentals');

  const current = page.data.filter((r) => CURRENT.includes(r.status));
  const history = page.data.filter((r) => !CURRENT.includes(r.status));
  const tab: Tab = rawTab === 'history' || rawTab === 'current' ? rawTab : current.length || !history.length ? 'current' : 'history';
  const rows = tab === 'current' ? current : history;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <TabNav
        label={t('title')}
        base="/account/rentals"
        current={tab}
        tabs={[
          { key: 'current', label: t('tabCurrent'), count: current.length },
          { key: 'history', label: t('tabHistory'), count: history.length },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState
          title={tab === 'current' ? t('emptyTitle') : t('emptyHistoryTitle')}
          description={t('emptyBody')}
          action={
            <Link
              href="/rentals"
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
            >
              {t('browse')}
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((r) => {
            const step = STEP_OF[r.status];
            const stopped = r.status === 'CANCELLED' || r.status === 'EXPIRED' || r.status === 'PENDING_PAYMENT';
            return (
              <li key={r.bookingNo} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted">{r.bookingNo}</span>
                      <Badge tone={TONE[r.status] ?? 'neutral'}>{ts(r.status)}</Badge>
                    </div>
                    <h2 className="font-display text-lg font-semibold">
                      <Link href={`/rentals/${r.product.slug}`}>{r.product.name}</Link>
                    </h2>
                    <p className="text-sm text-muted">
                      {t('period', { start: dateTime(r.startAt, locale), end: dateTime(r.endAt, locale) })}
                    </p>
                    <p className="text-xs text-muted">
                      {r.deliveryMethod === 'MESSENGER' ? t('messenger') : t('pickup', { branch: r.branchName })}
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-0.5 text-sm sm:items-end">
                    <span className="font-mono tabular-nums">{money(r.order.totalSatang)}</span>
                    <span className="text-xs text-muted">{t('deposit', { amount: money(r.order.depositSatang) })}</span>
                    <Link href={`/account/orders/${r.order.orderNo}`} className="text-xs font-semibold text-primary">
                      {r.order.orderNo} →
                    </Link>
                  </div>
                </div>
                {stopped ? null : (
                  <ol aria-label={t('timeline')} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {STEPS.map((key, i) => {
                      const done = step != null && i < step;
                      const active = step === i;
                      return (
                        <li
                          key={key}
                          aria-current={active ? 'step' : undefined}
                          className={`flex flex-col gap-0.5 rounded-md border p-2.5 text-xs ${
                            active ? 'border-marquee bg-marquee-soft' : done ? 'border-line bg-surface-2' : 'border-dashed border-line text-muted'
                          }`}
                        >
                          <span className="font-mono">{done ? '✓' : String(i + 1).padStart(2, '0')}</span>
                          <span className="font-semibold">{t(key)}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
                {r.lateFeeSatang + r.damageFeeSatang > 0 || r.depositRefundSatang != null ? (
                  <p className="text-xs text-muted">
                    {r.lateFeeSatang > 0 ? `${t('lateFee', { amount: money(r.lateFeeSatang) })} · ` : ''}
                    {r.damageFeeSatang > 0 ? `${t('damageFee', { amount: money(r.damageFeeSatang) })} · ` : ''}
                    {r.depositRefundSatang != null
                      ? t('depositRefund', {
                          amount: money(r.depositRefundSatang),
                          to: r.depositRefundTo === 'WALLET' ? t('toWallet') : t('toOriginal'),
                        })
                      : ''}
                  </p>
                ) : null}
                {r.status === 'ACTIVE' || r.status === 'CONFIRMED' || r.status === 'READY_FOR_PICKUP' ? (
                  <PendingButton id={`extend-${r.bookingNo}`} label={t('extend')} note={tp('note', { prompt: '11' })} />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

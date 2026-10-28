import { Badge } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/api';
import { type MyOrderDetail } from '@/lib/account-types';
import { dateTime, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { InfoList, Notice, PendingButton, SectionCard } from '../../_components/account-ui';
import { ORDER_TONE, PAYMENT_TONE, REFUND_TONE } from '../tones';

export default async function OrderDetailPage({ params }: { params: Promise<{ locale: string; orderNo: string }> }) {
  const { locale, orderNo } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.orders');
  const ts = await getTranslations('accountPages.orderStatus');
  const tr = await getTranslations('accountPages.refundStatus');
  const tps = await getTranslations('accountPages.paymentStatus');
  const tm = await getTranslations('accountPages.paymentMethod');
  const tt = await getTranslations('accountPages.orderType');
  const tp = await getTranslations('accountPages.pending');
  const tc = await getTranslations('common');
  let o: MyOrderDetail;
  try {
    o = await authedApi<MyOrderDetail>(locale, `/account/orders/${orderNo}`, `/me/orders/${encodeURIComponent(orderNo)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const agent = o.type === 'AGENT';
  const lines: { label: string; amount: number; minus?: boolean }[] = [
    { label: agent ? t('lineTicketBudget') : t('lineSubtotal'), amount: o.subtotalSatang },
    { label: agent ? t('lineServiceFee') : t('lineFee'), amount: o.feeSatang },
    { label: t('lineDeposit'), amount: o.depositSatang },
    { label: t('lineShipping'), amount: o.shippingSatang },
    { label: o.couponCode ? t('lineCoupon', { code: o.couponCode }) : t('lineDiscount'), amount: o.discountSatang, minus: true },
  ].filter((l) => l.amount > 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        {/* ปุ่มย้อนกลับสีน้ำเงิน เว้นห่างจากข้อมูลคำขอ (ผู้ใช้ขอ 2026-10-28) — สูง 44px ตามขนาดปุ่มขั้นต่ำ */}
        <Link
          href="/account/orders"
          className="mb-2 inline-flex min-h-11 w-fit items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          <span aria-hidden>←</span>
          {tc('back')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md border border-dashed border-line px-2 py-1 font-mono text-sm">{o.orderNo}</span>
          <Badge tone="neutral">{tt(o.type)}</Badge>
          <Badge tone={ORDER_TONE[o.status] ?? 'neutral'}>{ts(o.status)}</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{o.title ?? t(`purpose.${o.purpose}`)}</h1>
        <p className="text-sm text-muted">
          {t('createdAt', { date: dateTime(o.createdAt, locale) })}
          {o.paidAt ? ` · ${t('paidAt', { date: dateTime(o.paidAt, locale) })}` : ''}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          <SectionCard id="summary" title={t('summary')}>
            {o.items.length > 0 ? (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-3 py-2">
                    <span className="min-w-0">
                      {i.description}
                      {i.quantity > 1 ? <span className="text-muted"> × {i.quantity}</span> : null}
                    </span>
                    <span className="font-mono tabular-nums">{money(i.totalSatang)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
              {lines.map((l) => (
                <div key={l.label} className="contents">
                  <dt className="text-muted">{l.label}</dt>
                  <dd className="text-right font-mono tabular-nums">
                    {l.minus ? '−' : ''}
                    {money(l.amount)}
                  </dd>
                </div>
              ))}
              {o.walletUsedSatang > 0 ? (
                <>
                  <dt className="text-muted">{t('lineWallet')}</dt>
                  <dd className="text-right font-mono tabular-nums">−{money(o.walletUsedSatang)}</dd>
                </>
              ) : null}
              <dt className="border-t border-line pt-2 font-semibold">{t('lineTotal')}</dt>
              <dd className="border-t border-line pt-2 text-right font-display text-lg font-bold tabular-nums">{money(o.totalSatang)}</dd>
            </dl>
            {o.requestNo ? (
              <Link href={`/account/requests/${o.requestNo}`} className="text-sm font-semibold text-primary">
                {t('viewRequest', { no: o.requestNo })} →
              </Link>
            ) : null}
            {o.rentalBookingNo ? (
              <Link href="/account/rentals" className="text-sm font-semibold text-primary">
                {t('viewRental', { no: o.rentalBookingNo })} →
              </Link>
            ) : null}
          </SectionCard>

          <SectionCard id="payments" title={t('payments')}>
            {o.payments.length === 0 ? (
              <p className="text-sm text-muted">{t('noPayments')}</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {o.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line p-3">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{tm.has(p.method) ? tm(p.method) : p.method}</span>
                      <Badge tone={PAYMENT_TONE[p.status] ?? 'neutral'}>{tps(p.status)}</Badge>
                      <span className="text-xs text-muted">{dateTime(p.paidAt ?? p.createdAt, locale)}</span>
                    </span>
                    <span className="font-mono tabular-nums">{money(p.amountSatang)}</span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="flex flex-col gap-6">
          <SectionCard id="refunds" title={t('refunds')}>
            {o.refunds.length === 0 ? (
              <p className="text-sm text-muted">{t('noRefunds')}</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {o.refunds.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1 rounded-md border border-line p-3">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={REFUND_TONE[r.status] ?? 'neutral'}>{tr(r.status)}</Badge>
                      <span className="font-mono tabular-nums">{money(r.amountSatang)}</span>
                    </span>
                    <span className="text-xs text-muted">
                      {r.toWallet ? t('refundToWallet') : t('refundToOriginal')} · {dateTime(r.updatedAt, locale)}
                    </span>
                    <span className="text-xs">{r.reason}</span>
                  </li>
                ))}
              </ul>
            )}
            {agent ? <Notice title={t('agentPolicyTitle')}>{t('agentPolicyBody')}</Notice> : null}
          </SectionCard>

          <SectionCard id="documents" title={t('documents')}>
            <InfoList
              rows={[
                { label: t('receipt'), value: o.paidAt ? t('receiptReady') : t('receiptAfterPay') },
                { label: t('taxInvoice'), value: o.hasTaxInvoiceInfo ? t('taxInvoiceRequested') : t('taxInvoiceNone') },
              ]}
            />
            <div className="flex flex-col gap-3">
              <PendingButton id="receipt" label={t('downloadReceipt')} note={tp('note', { prompt: '07' })} />
              <PendingButton id="tax" label={t('requestTaxInvoice')} note={tp('note', { prompt: '07' })} />
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

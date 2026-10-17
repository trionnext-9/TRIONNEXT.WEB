import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { PayForm } from '@/components/pay-form';
import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/api';
import { date, dateTime, money, time } from '@/lib/format';
import { authedApi } from '@/lib/session';

interface CheckoutOrder {
  id: string;
  orderNo: string;
  status: string;
  subtotalSatang: number;
  feeSatang: number;
  totalSatang: number;
  holdExpiresAt: string;
  paymentProvider: string;
  items: { kind: string; description: string; totalSatang: number }[];
  request: {
    requestNo: string;
    refundOnFailureSatang: number;
    listing: { slug: string; title: string; venueName: string } | null;
    preferences: {
      rank: number;
      showtimeLabel: string | null;
      showtimeStartsAt: string | null;
      zoneName: string | null;
      quantity: number;
      maxPricePerTicketSatang: number;
    }[];
  } | null;
}

export async function generateMetadata() {
  const t = await getTranslations('checkout');
  return { title: t('title') };
}

/**
 * Checkout (docs/01 `/checkout/[orderId]`, ใช้ร่วมทุกบริการ) — ตอนนี้รองรับคำขอฝากกด: สรุปเงื่อนไข, ยอด, นโยบายคืนเงิน,
 * เลือกช่องทาง + ชำระ · ไม่มีนับถอยหลัง แสดงเวลาที่ต้องชำระก่อน (เวลาไทย) ตามแนวที่ผู้ใช้ขอในหน้างาน
 */
export default async function CheckoutPage({ params }: { params: Promise<{ locale: string; orderId: string }> }) {
  const { locale, orderId } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('checkout');
  const tb = await getTranslations('builder');
  let o: CheckoutOrder;
  try {
    o = await authedApi<CheckoutOrder>(locale, `/checkout/${orderId}`, `/orders/${encodeURIComponent(orderId)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const r = o.request;
  const card = 'rounded-lg border border-line bg-surface p-5';

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        {r?.listing ? <p className="text-lg font-semibold">{r.listing.title}</p> : null}
        <p className="font-mono text-xs text-muted">
          {r ? `${t('requestNo', { requestNo: r.requestNo })} · ` : ''}
          {t('orderNo', { orderNo: o.orderNo })}
        </p>
      </header>

      {o.paymentProvider === 'mock' && o.status === 'PENDING_PAYMENT' ? (
        <p className="rounded-md bg-warning-soft p-3 text-sm text-warning">{t('mock')}</p>
      ) : null}

      {o.status === 'PAID' ? (
        <section className={`${card} flex flex-col items-start gap-3`}>
          <h2 className="font-display text-xl font-bold text-success">{t('paidTitle')}</h2>
          <p className="text-sm">{t('paidBody')}</p>
          {r ? (
            <Link
              href={`/account/requests/${r.requestNo}`}
              className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
            >
              {t('viewRequest')}
            </Link>
          ) : null}
        </section>
      ) : o.status === 'EXPIRED' ? (
        <section className={`${card} flex flex-col items-start gap-3`}>
          <h2 className="font-display text-xl font-bold">{t('expiredTitle')}</h2>
          <p className="text-sm text-muted">{t('expiredBody')}</p>
          {r?.listing ? (
            <Link href={`/events/${r.listing.slug}`} className="inline-flex min-h-11 items-center font-semibold text-primary">
              {t('backToEvent')}
            </Link>
          ) : null}
        </section>
      ) : o.status !== 'PENDING_PAYMENT' ? (
        <p className={card}>{t('otherStatus', { status: o.status })}</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-4">
            {r ? (
              <section aria-labelledby="prefs-title" className={`${card} flex flex-col gap-3`}>
                <h2 id="prefs-title" className="text-sm font-semibold">
                  {t('prefs')}
                </h2>
                <ol className="flex flex-col gap-3">
                  {r.preferences.map((p) => (
                    <li key={p.rank} className="flex items-start gap-3 text-sm">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-mono text-sm text-primary-ink">
                        {p.rank}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">
                          {t('prefLine', {
                            showtime: p.showtimeLabel ?? '',
                            zone: p.zoneName ?? t('anyZone'),
                            quantity: p.quantity,
                          })}
                        </span>
                        <span className="text-muted">
                          {p.showtimeStartsAt ? `${date(p.showtimeStartsAt, locale)} · ${time(p.showtimeStartsAt, locale)} · ` : ''}
                          {t('perTicket', { price: money(p.maxPricePerTicketSatang, true) })}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
            {r ? (
              <section aria-labelledby="policy-title" className={`${card} flex flex-col gap-2 text-sm`}>
                <h2 id="policy-title" className="font-semibold">
                  {t('policyTitle')}
                </h2>
                {/* ต้องแจ้งชัดว่ากดไม่สำเร็จคืนค่าบัตรเต็มแต่ไม่คืนค่าบริการ (docs/05 §1.3) */}
                <p>{t('policyFail', { amount: money(r.refundOnFailureSatang) })}</p>
                <p className="text-muted">{t('policyDiff')}</p>
              </section>
            ) : null}
          </div>

          <aside className={`${card} flex h-fit flex-col gap-4 lg:sticky lg:top-24`}>
            <dl className="flex flex-col gap-1.5 text-sm">
              {o.items.map((i) => (
                <div key={i.kind} className="flex justify-between gap-3">
                  <dt>{i.kind === 'AGENT_TICKET_BUDGET' ? tb('maxTicket') : i.description}</dt>
                  <dd className="font-mono tabular-nums">{money(i.totalSatang)}</dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-3 border-t border-dashed border-line pt-2 text-base font-bold">
                <dt>{t('total')}</dt>
                <dd className="font-mono tabular-nums">{money(o.totalSatang)}</dd>
              </div>
            </dl>
            <p className="text-sm font-semibold">{t('payBy', { time: dateTime(o.holdExpiresAt, locale) })}</p>
            <PayForm orderId={o.id} amountLabel={money(o.totalSatang)} />
          </aside>
        </div>
      )}
    </div>
  );
}

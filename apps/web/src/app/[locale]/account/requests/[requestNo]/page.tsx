import { Badge } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ComingSoonAction } from '@/components/coming-soon';
import { Countdown } from '@/components/countdown';
import { RequestStatusBadge } from '@/components/status-badge';
import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/api';
import { date, dateTime, money } from '@/lib/format';
import { authedApi } from '@/lib/session';
import { type RequestDetail } from '@/lib/types';

const STEP_OF: Record<string, number> = {
  CONFIRMED: 0,
  ASSIGNED: 1,
  IN_PROGRESS: 2,
  NEEDS_CUSTOMER_DECISION: 2,
  RESULT_SUBMITTED: 2,
  FAILED: 2,
  SECURED: 3,
  DISPUTED: 3,
  DELIVERED: 4,
  COMPLETED: 5,
};

export default async function RequestDetailPage({ params }: { params: Promise<{ locale: string; requestNo: string }> }) {
  const { locale, requestNo } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('request');
  const tts = await getTranslations('ticketStatus');
  const tc = await getTranslations('common');
  const tr = await getTranslations('requests');
  let r: RequestDetail;
  try {
    r = await authedApi<RequestDetail>(locale, `/account/requests/${requestNo}`, `/me/requests/${encodeURIComponent(requestNo)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const now = Date.now();
  const failed = r.status === 'FAILED' || r.settlement?.kind === 'FAILED';
  const current = STEP_OF[r.status] ?? (failed ? 2 : 0);
  const steps = [t('stepConfirmed'), t('stepAssigned'), t('stepOnSale'), failed ? t('stepFailed') : t('stepSecured'), t('stepDelivered'), t('stepCompleted')];
  const visibleSteps = failed ? steps.slice(0, 4) : steps;
  const alt = r.alternative as
    | { showtimeLabel?: string; zoneLabel?: string; quantity?: number; ticketPriceSatang?: number; platformFeeSatang?: number; note?: string }
    | null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link href="/account/requests" className="text-sm text-muted hover:text-ink">
          ← {tc('back')}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-md border border-dashed border-line px-2 py-1 font-mono text-sm">{r.requestNo}</span>
          <RequestStatusBadge status={r.status} />
          {r.queuePosition ? <span className="text-xs text-muted">{t('queue', { n: r.queuePosition })}</span> : null}
        </div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">
          {r.listing ? <Link href={`/events/${r.listing.slug}`}>{r.listing.title}</Link> : r.requestNo}
        </h1>
        {r.listing ? (
          <p className="text-sm text-muted">
            {r.listing.venueName} · {r.listing.platformName} · {dateTime(r.listing.onSaleAt, locale)}
          </p>
        ) : null}
      </header>

      {r.status === 'NEEDS_CUSTOMER_DECISION' && alt ? (
        <section aria-labelledby="decision" className="flex flex-col gap-4 rounded-lg border-2 border-danger bg-danger-soft p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex max-w-[60ch] flex-col gap-1">
              <h2 id="decision" className="font-display text-xl font-bold">
                {t('decisionTitle')}
              </h2>
              <p className="text-sm">{t('decisionBody')}</p>
            </div>
            {r.decisionDeadline ? <Countdown to={r.decisionDeadline} label={tr('decide')} serverNow={now} tone="marquee" /> : null}
          </div>
          <div className="rounded-md bg-surface p-4 text-sm">
            <p className="font-semibold">
              {alt.showtimeLabel} · {alt.zoneLabel} · {tc('tickets', { count: alt.quantity ?? 0 })}
            </p>
            {alt.ticketPriceSatang != null ? (
              <p className="font-mono">
                {money(alt.ticketPriceSatang)}
                {tc('perTicket')}
              </p>
            ) : null}
            {alt.note ? <p className="mt-2 text-muted">{alt.note}</p> : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ComingSoonAction label={t('accept')} note={tc('comingSoon')} />
            <ComingSoonAction label={t('decline')} note={tc('comingSoon')} />
          </div>
        </section>
      ) : null}

      <section aria-labelledby="timeline" className="flex flex-col gap-3">
        <h2 id="timeline" className="font-display text-xl font-bold">
          {t('timeline')}
        </h2>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {visibleSteps.map((label, i) => {
            const done = i < current || (i === current && ['COMPLETED'].includes(r.status));
            const active = i === current && !done;
            const bad = failed && i === 3;
            return (
              <li
                key={label}
                aria-current={active ? 'step' : undefined}
                className={`flex flex-col gap-1 rounded-md border p-3 text-sm ${
                  bad
                    ? 'border-danger bg-danger-soft text-danger'
                    : active
                      ? 'border-marquee bg-marquee-soft'
                      : done
                        ? 'border-line bg-surface'
                        : 'border-dashed border-line text-muted'
                }`}
              >
                <span className="font-mono text-xs">{done ? '✓' : String(i + 1).padStart(2, '0')}</span>
                <span className="font-semibold">{label}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="prefs" className="flex flex-col gap-3">
          <h2 id="prefs" className="font-display text-xl font-bold">
            {t('preferences')}
          </h2>
          <ol className="flex flex-col gap-2">
            {r.preferences.map((p) => {
              const matched = r.result?.matchedRank === p.rank;
              return (
                <li
                  key={p.rank}
                  className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border p-3 text-sm ${
                    matched ? 'border-success bg-success-soft' : 'border-line bg-surface'
                  }`}
                >
                  <span className="grid size-7 place-items-center rounded-full bg-ink font-mono text-xs text-bg">{p.rank}</span>
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {p.showtimeLabel ?? '—'} · {p.zoneName ?? '*'} · {tc('tickets', { count: p.quantity })}
                    </p>
                    <p className="text-xs text-muted">
                      ≤ {money(p.maxPricePerTicketSatang)}
                      {tc('perTicket')}
                      {p.seatsTogether ? ` · ${t('together')}` : ''}
                      {p.allowPartial ? ` · ${t('partial', { n: p.minQuantity ?? 1 })}` : ''}
                    </p>
                  </div>
                  {matched ? <Badge tone="success">{t('matched')}</Badge> : null}
                </li>
              );
            })}
          </ol>

          {r.result ? (
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4 text-sm">
              <h3 className="font-display font-semibold">{t('result')}</h3>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
                <dt className="text-muted">{t('seats')}</dt>
                <dd>
                  {r.result.showtimeLabel} · {r.result.zoneLabel} · {r.result.seatsInfo}
                </dd>
                <dt className="text-muted">{t('actualPrice')}</dt>
                <dd className="font-mono">
                  {r.result.ticketPriceSatang != null ? money(r.result.ticketPriceSatang) : '—'}
                  {tc('perTicket')} × {r.result.quantity}
                </dd>
                <dt className="text-muted">{t('platformOrder')}</dt>
                <dd className="font-mono">{r.result.platformOrderRef}</dd>
              </dl>
              <p className="text-xs text-muted">{t('evidence', { n: r.result.evidenceCount })}</p>
            </div>
          ) : null}
        </section>

        <aside className="flex flex-col gap-6">
          <section aria-labelledby="payment" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
            <h2 id="payment" className="font-display text-lg font-bold">
              {t('payment')}
            </h2>
            <dl className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3">
                <dt>{t('paidTicket')}</dt>
                <dd className="font-mono tabular-nums">{money(r.payment.paidTicketSatang)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{t('paidFee')}</dt>
                <dd className="font-mono tabular-nums">{money(r.payment.paidFeeSatang)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-dashed border-line pt-1.5 font-bold">
                <dt>{t('paidTotal')}</dt>
                <dd className="font-mono tabular-nums">{money(r.payment.paidTotalSatang)}</dd>
              </div>
            </dl>
            {r.settlement?.kind === 'SECURED' ? (
              <div className="rounded-md bg-success-soft p-3">
                <p className="text-xs">
                  {t('settleSecured', { ticket: money(r.settlement.ticketSatang ?? 0), fee: money(r.settlement.feeSatang) })}
                </p>
                <p className="mt-1 flex justify-between gap-3 font-semibold text-success">
                  <span>{t('refundDiff')}</span>
                  <span className="font-mono tabular-nums">{money(r.settlement.refundSatang)}</span>
                </p>
              </div>
            ) : r.settlement?.kind === 'FAILED' ? (
              <div className="flex flex-col gap-1 rounded-md bg-surface-2 p-3">
                <p className="flex justify-between gap-3 font-semibold">
                  <span>{t('refundFailed')}</span>
                  <span className="font-mono tabular-nums">{money(r.settlement.refundSatang)}</span>
                </p>
                <p className="flex justify-between gap-3 text-muted">
                  <span>{t('feeKept')}</span>
                  <span className="font-mono tabular-nums">{money(r.settlement.feeSatang)}</span>
                </p>
              </div>
            ) : null}
          </section>

          {r.tickets.length > 0 ? (
            <section aria-labelledby="tix" className="flex flex-col gap-2">
              <h2 id="tix" className="font-display text-lg font-bold">
                {t('myTickets')}
              </h2>
              <ul className="flex flex-col gap-2 text-sm">
                {r.tickets.map((tk) => (
                  <li key={tk.id} className="flex justify-between gap-3 rounded-md border border-line bg-surface p-3">
                    <span>
                      {tk.zoneLabel}
                      {tk.seatLabel ? ` · ${tk.seatLabel}` : ''}
                    </span>
                    <span className="text-xs text-muted">{tts(tk.status as 'DELIVERED')}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {r.messages.length > 0 ? (
            <section aria-labelledby="msgs" className="flex flex-col gap-2">
              <h2 id="msgs" className="font-display text-lg font-bold">
                {t('messages')}
              </h2>
              <ul className="flex flex-col gap-2">
                {r.messages.map((m) => (
                  <li key={m.id} className="rounded-md border border-line bg-surface p-3 text-sm">
                    <p className="mb-1 text-xs font-semibold text-muted">
                      {t(`from_${m.senderType}`)} · {date(m.createdAt, locale)}
                    </p>
                    <p>{m.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

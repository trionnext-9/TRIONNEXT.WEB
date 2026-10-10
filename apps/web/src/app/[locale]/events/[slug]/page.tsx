import { quoteAgentRequest } from '@trionnext/shared';
import { Button, EmptyState } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { CapacityMeter } from '@/components/capacity-meter';
import { Countdown } from '@/components/countdown';
import { Poster } from '@/components/poster';
import { ResaleCard } from '@/components/resale-card';
import { ListingStatusBadge } from '@/components/status-badge';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { date, dateTime, money, time } from '@/lib/format';
import { type ListingDetail, type Page, type ResaleItem } from '@/lib/types';

async function load(slug: string) {
  try {
    return await api<ListingDetail>(`/events/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = await load(slug);
  return { title: l.title, description: l.description.slice(0, 160) };
}

export default async function EventDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const [l, resale] = await Promise.all([
    load(slug),
    api<Page<ResaleItem>>(`/resale/listings?event=${encodeURIComponent(slug)}`),
  ]);
  const t = await getTranslations('event');
  const tc = await getTranslations('countdown');
  const tl = await getTranslations('listing');
  const now = Date.now();
  const accepting = l.status === 'OPEN';

  // ตัวอย่างยอด: โซนถูกที่สุด 2 ใบ คำนวณด้วยสูตรเดียวกับ /agent/quote
  const cheapest = [...l.zones].sort((a, b) => a.faceValueSatang - b.faceValueSatang)[0];
  const example = cheapest
    ? quoteAgentRequest(
        [
          {
            rank: 1,
            label: cheapest.name,
            quantity: 2,
            maxPricePerTicketSatang: cheapest.faceValueSatang,
            platformFeePerTicketSatang: cheapest.platformFeeSatang,
          },
        ],
        { feePercent: l.feePercent, minFeeSatang: l.minFeeSatang },
      )
    : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: l.title,
    startDate: l.firstShowAt,
    eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: l.venueName, address: l.province },
    performer: l.artists.map((name) => ({ '@type': 'PerformingGroup', name })),
  };

  return (
    <div className="flex flex-col gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <header className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="aspect-[4/5] max-w-full overflow-hidden rounded-lg">
          <Poster
            seed={l.slug}
            headline={l.artists[0] ?? l.title}
            sub={l.firstShowAt ? date(l.firstShowAt, locale) : undefined}
            label={tl('posterAlt', { title: l.title })}
            size="lg"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <ListingStatusBadge status={l.status} nearlyFull={l.nearlyFull} />
            <span className="text-sm text-muted">{tl('platform', { name: l.platform.name })}</span>
          </div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{l.title}</h1>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{t('artists')}</dt>
              <dd>{l.artists.join(', ')}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{t('venue')}</dt>
              <dd>
                {l.venueName} · {l.province}
              </dd>
            </div>
          </dl>

          <div className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
            {accepting ? (
              <Countdown to={l.requestCloseAt} label={tc('closesIn')} serverNow={now} tone="marquee" />
            ) : (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{tc('closedAt')}</span>
                <span className="font-mono text-sm font-semibold">{dateTime(l.requestCloseAt, locale)}</span>
              </div>
            )}
            <div className="flex flex-col gap-1">
              <Countdown to={l.onSaleAt} label={tc('onSaleIn')} serverNow={now} />
              <span className="font-mono text-xs text-muted">{dateTime(l.onSaleAt, locale)}</span>
            </div>
            {l.status === 'OPEN' || l.status === 'FULL' ? (
              <div className="sm:col-span-2">
                <CapacityMeter remaining={l.remainingCapacity} capacity={l.capacity} />
              </div>
            ) : null}
          </div>

          {accepting ? (
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href={`/agent/new?listing=${l.slug}`}>{t('ctaRequest')}</Link>
            </Button>
          ) : l.status === 'FULL' ? (
            <div className="flex flex-col gap-2">
              <Button size="lg" variant="secondary" disabled className="w-full sm:w-auto" aria-describedby="waitlist-note">
                {t('ctaWaitlist')}
              </Button>
              <p id="waitlist-note" className="text-sm text-muted">
                {t('waitlistNote')}
              </p>
            </div>
          ) : (
            <p className="rounded-md bg-surface-2 p-3 text-sm">{t('closedNote')}</p>
          )}
        </div>
      </header>

      <section aria-labelledby="prices" className="flex flex-col gap-3">
        <h2 id="prices" className="font-display text-2xl font-bold">
          {t('pricesTitle')}
        </h2>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                <th scope="col" className="p-3 font-semibold">{t('colShow')}</th>
                <th scope="col" className="p-3 font-semibold">{t('colZone')}</th>
                <th scope="col" className="p-3 text-right font-semibold">{t('colFace')}</th>
                <th scope="col" className="p-3 text-right font-semibold">{t('colPlatformFee')}</th>
              </tr>
            </thead>
            <tbody>
              {l.showtimes.map((s) =>
                l.zones.map((z, zi) => (
                  <tr key={`${s.id}-${z.id}`} className={zi === 0 ? 'border-t border-line' : ''}>
                    {zi === 0 ? (
                      <th scope="rowgroup" rowSpan={l.zones.length} className="p-3 text-left align-top font-semibold">
                        {s.label}
                        <span className="block font-mono text-xs font-normal text-muted">
                          {date(s.startsAt, locale)} · {time(s.startsAt, locale)}
                        </span>
                      </th>
                    ) : null}
                    <td className="p-3">
                      {z.name}{' '}
                      <span className="text-xs text-muted">· {z.isSeated ? t('seated') : t('standing')}</span>
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums">{money(z.faceValueSatang)}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-muted">{money(z.platformFeeSatang)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">{t('pricesNote')}</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="fees" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
          <h2 id="fees" className="font-display text-xl font-bold">
            {t('feeTitle')}
          </h2>
          <p className="font-semibold">{t('feeLine', { percent: l.feePercent, min: money(l.minFeeSatang, true) })}</p>
          <ul className="flex flex-col gap-2 text-sm">
            <li className="flex gap-2"><span aria-hidden className="text-success">●</span>{t('ruleSuccess')}</li>
            <li className="flex gap-2"><span aria-hidden className="text-danger">●</span>{t('ruleFail')}</li>
            <li className="flex gap-2"><span aria-hidden className="text-muted">●</span>{t('ruleCancel')}</li>
          </ul>
          {example && cheapest ? (
            <p className="rounded-md bg-surface-2 p-3 font-mono text-xs">
              {t('example', {
                zone: cheapest.name,
                total: money(example.totalSatang),
                ticket: money(example.maxTicketSatang),
                fee: money(example.estFeeSatang),
              })}
            </p>
          ) : null}
        </section>

        <section aria-labelledby="methods" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
          <h2 id="methods" className="font-display text-xl font-bold">
            {t('howItWorks')}
          </h2>
          <ul className="flex flex-col gap-2 text-sm">
            {l.allowedMethods.map((m) => (
              <li key={m} className="flex gap-2">
                <span aria-hidden className="text-primary">→</span>
                {t(`method${m}` as 'methodPHYSICAL')}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t('limit', { count: l.platformLimitPerAccount })}</p>
          <p className="text-sm">{l.description}</p>
          <a
            href={l.sourceUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t('openSource', { name: l.platform.name })} ↗
          </a>
        </section>
      </div>

      <section aria-labelledby="resale" className="flex flex-col gap-4">
        <h2 id="resale" className="font-display text-2xl font-bold">
          {t('resaleTitle')}
        </h2>
        {resale.data.length === 0 ? (
          <EmptyState title={t('resaleEmpty')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {resale.data.map((r) => (
              <ResaleCard key={r.id} item={r} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

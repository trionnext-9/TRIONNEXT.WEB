import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date, money } from '@/lib/format';
import { type ListingSummary } from '@/lib/types';

import { CapacityMeter } from './capacity-meter';
import { Countdown } from './countdown';
import { Poster } from './poster';
import { ListingStatusBadge } from './status-badge';

/** การ์ดงานแบบ "ต้นขั้วบัตร": โปสเตอร์ | รอยปรุ | ข้อมูล */
export async function ListingCard({ listing, now }: { listing: ListingSummary; now: number }) {
  const t = await getTranslations('listing');
  const tc = await getTranslations('countdown');
  const locale = await getLocale();
  const accepting = listing.status === 'OPEN' || listing.status === 'FULL';
  // ประกาศล่วงหน้า (เร็วๆ นี้): ยังไม่นับถอยหลังปิดรับ แสดงวันปิดรับคำขอแทน และไม่มีแถบจำนวนคำขอ
  const comingSoon = listing.status === 'COMING_SOON';
  return (
    <article className="group relative grid grid-cols-[minmax(0,7fr)_minmax(0,10fr)] overflow-hidden rounded-lg border border-line bg-surface transition-shadow hover:shadow-lg focus-within:shadow-lg">
      <Poster
        seed={listing.slug}
        headline={listing.artists[0] ?? listing.title}
        sub={listing.firstShowAt ? date(listing.firstShowAt, locale) : undefined}
        label={t('posterAlt', { title: listing.title })}
      />
      <div className="relative flex min-w-0 flex-col gap-3 border-l-2 border-dashed border-line p-4">
        <span aria-hidden className="absolute -left-[9px] -top-2 size-4 rounded-full border border-line bg-bg" />
        <span aria-hidden className="absolute -bottom-2 -left-[9px] size-4 rounded-full border border-line bg-bg" />
        <div className="flex flex-wrap items-center gap-2">
          <ListingStatusBadge status={listing.status} nearlyFull={listing.nearlyFull} />
          <span className="text-xs text-muted">{t('platform', { name: listing.platformName })}</span>
        </div>
        <h3 className="font-display text-base font-semibold leading-snug text-balance">
          <Link href={`/events/${listing.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {listing.title}
          </Link>
        </h3>
        <p className="text-xs text-muted">
          {listing.venueName} · {listing.province}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {accepting ? (
            <Countdown to={listing.requestCloseAt} label={tc('closesIn')} serverNow={now} tone="marquee" />
          ) : (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {comingSoon ? tc('closesAt') : tc('closedAt')}
              </span>
              <span className="font-mono text-sm font-semibold">{date(listing.requestCloseAt, locale)}</span>
            </div>
          )}
          <Countdown to={listing.onSaleAt} label={tc('onSaleIn')} serverNow={now} />
        </div>
        {accepting ? <CapacityMeter remaining={listing.remainingCapacity} capacity={listing.capacity} /> : null}
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-2 text-xs">
          {listing.minFaceValueSatang != null ? (
            <span className="font-semibold">{t('fromPrice', { price: money(listing.minFaceValueSatang, true) })}</span>
          ) : null}
          <span className="text-muted">{t('fee', { percent: listing.feePercent })}</span>
        </div>
      </div>
    </article>
  );
}

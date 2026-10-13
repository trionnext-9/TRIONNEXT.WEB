import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date, money, time } from '@/lib/format';
import { type ListingSummary } from '@/lib/types';

import { CountdownTiles } from './countdown';
import { Poster } from './poster';

/**
 * การ์ด "งานเร็วๆ นี้" บนหน้าแรก: โปสเตอร์ (วันเปิดขาย + ชื่องาน) · คิวที่เหลือ · แพลตฟอร์ม
 * · สถานที่/วันแสดง/ราคาเริ่ม · นับถอยหลังถึงเวลาเปิดรอบกดจริง (onSaleAt) · ปุ่มไปหน้างาน
 * ทั้งการ์ดกดได้ (ลิงก์ที่ปุ่มขยายเต็มการ์ด)
 */
export async function UpcomingEventCard({
  listing: l,
  statusLabel,
  now,
}: {
  listing: ListingSummary;
  statusLabel: string;
  now: number;
}) {
  const t = await getTranslations('listing');
  const tc = await getTranslations('countdown');
  const locale = await getLocale();
  const open = l.status === 'OPEN' && l.remainingCapacity > 0;
  const onSale = `${date(l.onSaleAt, locale)} · ${time(l.onSaleAt, locale)}`;
  return (
    <article className="relative flex h-full w-[19rem] flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface transition-shadow focus-within:shadow-lg hover:shadow-lg sm:w-[22rem]">
      <div className="relative aspect-[16/9]">
        <Poster
          seed={l.slug}
          size="sm"
          headline={l.title}
          kicker={t('onSaleLine', { when: onSale })}
          label={t('posterAlt', { title: l.title })}
        />
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-navy/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
          {open ? (
            <>
              <span aria-hidden className="size-1.5 rounded-full bg-marquee" />
              {t('queueLeft', { left: l.remainingCapacity, total: l.capacity })}
            </>
          ) : (
            statusLabel
          )}
        </span>
        <span className="absolute right-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-navy shadow-sm">
          {l.platformName}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="flex items-start justify-between gap-3 text-sm">
          <div className="flex min-w-0 flex-col gap-1 text-muted">
            <span className="flex items-start gap-1.5">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="mt-0.5 size-4 shrink-0"
              >
                <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
                <circle cx="12" cy="9.5" r="2.5" />
              </svg>
              <span className="line-clamp-2">
                {l.venueName} · {l.province}
              </span>
            </span>
            {l.firstShowAt ? (
              <span className="flex items-center gap-1.5">
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="size-4 shrink-0"
                >
                  <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
                  <path d="M3.5 10h17M8 3v4M16 3v4" />
                </svg>
                {t('showOn', {
                  when: `${date(l.firstShowAt, locale)} · ${time(l.firstShowAt, locale)}`,
                })}
              </span>
            ) : null}
          </div>
          {l.minFaceValueSatang != null ? (
            <span className="shrink-0 font-semibold text-primary">
              {t('fromPrice', { price: money(l.minFaceValueSatang, true) })}
            </span>
          ) : null}
        </div>

        <CountdownTiles
          to={l.onSaleAt}
          serverNow={now}
          label={tc('realRoundIn')}
          endedLabel={tc('realRoundOpened')}
          endedAt={onSale}
        />

        <Link
          href={`/events/${l.slug}`}
          className={`mt-auto flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-colors after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            open
              ? 'bg-primary text-white hover:bg-primary/90'
              : 'border border-line bg-surface-2 text-navy hover:bg-primary-soft'
          }`}
        >
          {open ? (
            <>
              {t('requestCta')}
              <span className="font-normal opacity-90">
                · {t('fee', { percent: l.feePercent })}
              </span>
            </>
          ) : (
            t('viewDetails')
          )}
          <span className="sr-only">: {l.title}</span>
        </Link>
      </div>
    </article>
  );
}

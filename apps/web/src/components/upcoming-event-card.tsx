import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date } from '@/lib/format';
import { type ListingSummary } from '@/lib/types';

import { Poster } from './poster';

/**
 * การ์ด "งานเร็วๆ นี้" บนหน้าแรก: โปสเตอร์ (มีแค่ป้ายสถานะ/คิวที่เหลือ — ผู้ใช้ขอ 2026-10-13)
 * · ชื่องาน (ใต้โปสเตอร์) · สถานที่/วันแสดง · ปุ่มไปหน้างาน (เอานับถอยหลังออกตามที่ผู้ใช้ขอ 2026-10-13)
 * ทั้งการ์ดกดได้ (ลิงก์ที่ปุ่มขยายเต็มการ์ด) · งานที่ปิดรับแล้ว = โปสเตอร์สีเดิม ปุ่มสีเทา ดูรายละเอียดได้แต่จองไม่ได้
 */
export async function UpcomingEventCard({
  listing: l,
  statusLabel,
  fill = false,
}: {
  listing: ListingSummary;
  statusLabel: string;
  /** เต็มความกว้างคอลัมน์ (หน้า /upcoming แบบ grid) แทนความกว้างคงที่ในแถวเลื่อนของหน้าแรก */
  fill?: boolean;
}) {
  const t = await getTranslations('listing');
  const locale = await getLocale();
  const open = l.status === 'OPEN' && l.remainingCapacity > 0;
  const closed = l.status === 'CLOSED';
  return (
    <article
      className={`relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface transition-[scale,box-shadow] duration-300 ease-[cubic-bezier(0.2,1,0.3,1)] focus-within:shadow-lg hover:shadow-lg motion-safe:focus-within:scale-[1.03] motion-safe:hover:scale-[1.03] ${
        fill ? 'w-full' : 'w-[19rem] sm:w-[22rem]'
      }`}
    >
      <div className="relative aspect-[16/9]">
        <Poster seed={l.slug} label={t('posterAlt', { title: l.title })} />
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
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4">
        {/* จองความสูง 2 บรรทัดเสมอ (leading-snug = 1.375em) ให้สถานที่/กล่อง/ปุ่มของทุกการ์ดอยู่ระดับเดียวกัน */}
        <h3
          title={l.title}
          className="line-clamp-2 min-h-[2.75em] font-display text-lg font-semibold leading-snug text-navy"
        >
          {l.title}
        </h3>
        <div className="flex flex-col gap-1 text-sm text-muted">
          <span className="flex items-center gap-1.5" title={l.venueName}>
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="size-4 shrink-0"
            >
              <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
            <span className="min-w-0 truncate">{l.venueName}</span>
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
              {date(l.firstShowAt, locale)}
            </span>
          ) : null}
        </div>

        {/* ปุ่มงานที่ไม่เปิดรับ = น้ำเงินตามตัวอักษร TRION NEXT ในโลโก้ (#031971); ปิดรับแล้ว = เทา #6B7280 (ผู้ใช้ขอ 2026-10-13)
            ลิงก์ขยายเต็มการ์ด (after:inset-0) — ซูมที่ span ข้างใน ไม่ซูมตัวลิงก์
            เพราะ scale ทำให้ ::after ย่อตามปุ่ม แล้ว hover จะหลุด-ติดสลับกัน (ปุ่มกระพริบ) */}
        <Link
          href={`/events/${l.slug}`}
          className="group/cta mt-auto rounded-2xl after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span
            className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-12px_rgba(15,23,42,0.6)] transition-[scale,box-shadow] duration-300 ease-[cubic-bezier(0.2,1,0.3,1)] group-hover/cta:shadow-[0_18px_34px_-14px_rgba(15,23,42,0.7)] group-focus-visible/cta:shadow-[0_18px_34px_-14px_rgba(15,23,42,0.7)] motion-safe:group-hover/cta:scale-[1.03] motion-safe:group-focus-visible/cta:scale-[1.03] ${
              open ? 'bg-primary' : closed ? 'bg-[#6B7280]' : 'bg-[#031971]'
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
          </span>
          <span className="sr-only">: {l.title}</span>
        </Link>
      </div>
    </article>
  );
}

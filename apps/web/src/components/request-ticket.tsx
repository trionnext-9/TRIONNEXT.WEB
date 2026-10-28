import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date, dayMonth, daysUntil, hueOf, money, year } from '@/lib/format';
import { type RequestListItem } from '@/lib/types';

import { Countdown } from './countdown';
import { Poster } from './poster';
import { REQUEST_TONE } from './status-badge';

/** สีบนพื้นตั๋ว — พื้นเข้มทั้งธีมสว่างและมืด จึงใช้ชุดสีของ dark theme เสมอ */
const ON_DARK = {
  neutral: 'rgba(255,255,255,0.55)',
  primary: '#60a5fa',
  marquee: '#f87171',
  success: '#5fcf8f',
  warning: '#f0a750',
  danger: '#f07a83',
} as const;

const VOID = ['FAILED', 'REFUNDED', 'CANCELLED', 'EXPIRED', 'REJECTED'];
const SECURED = ['SECURED', 'DELIVERED', 'COMPLETED', 'DISPUTED'];
const BEFORE_SALE = ['CONFIRMED', 'ASSIGNED'];

/** รอยเว้าครึ่งวงกลมบน-ล่างตรงรอยปรุ (mask จึงเว้าจริงบนพื้นทุกสี) */
const NOTCHES =
  'radial-gradient(circle 9px at calc(100% - var(--stub)) 0, #0000 98%, #000), radial-gradient(circle 9px at calc(100% - var(--stub)) 100%, #0000 98%, #000)';

/**
 * การ์ดคำขอฝากกดแบบตั๋วคอนเสิร์ต (ผู้ใช้ขอ 2026-10-28): โปสเตอร์ · ชื่องาน + สถานะ · รอยปรุ · ต้นขั้ววันแสดง
 * พื้นตั๋วย้อมสีประจำงาน (hueOf เดียวกับโปสเตอร์), คำขอที่ไม่ได้บัตร = ตั๋วสีเทา ไม่มีป้ายนับวัน
 * ป้ายใต้วันที่ = นับวันถึงวันแสดง (อีก N วัน / วันนี้ / จบแล้ว) — ทั้งการ์ดกดไปหน้ารายละเอียดคำขอ
 */
export async function RequestTicket({ request: r, locale, now }: { request: RequestListItem; locale: string; now: number }) {
  const t = await getTranslations('requests');
  const ts = await getTranslations('requestStatus');
  const tc = await getTranslations('countdown');
  const tl = await getTranslations('listing');
  const title = r.listing?.title ?? r.requestNo;
  const h = hueOf(r.listing?.slug ?? r.requestNo);
  const voided = VOID.includes(r.status);
  const days = r.showAt ? daysUntil(r.showAt, now) : null;
  const pill =
    voided || days == null
      ? null
      : days > 0
        ? { text: t('daysLeft', { n: days }), color: ON_DARK.warning }
        : days === 0
          ? { text: t('today'), color: ON_DARK.warning }
          : { text: t('ended'), color: SECURED.includes(r.status) ? ON_DARK.success : ON_DARK.neutral };
  const dm = r.showAt ? dayMonth(r.showAt, locale) : null;
  const statusColor = ON_DARK[REQUEST_TONE[r.status] ?? 'neutral'];

  return (
    <article
      className="relative isolate grid min-h-24 grid-cols-[auto_minmax(0,1fr)_var(--stub)] items-center overflow-hidden rounded-2xl py-3 pl-3 text-white transition-transform duration-300 ease-[cubic-bezier(0.2,1,0.3,1)] [--stub:5.25rem] focus-within:ring-2 focus-within:ring-white/70 focus-within:ring-inset motion-safe:hover:-translate-y-0.5 sm:min-h-30 sm:py-4 sm:pl-4 sm:[--stub:7.5rem]"
      style={{
        background: voided
          ? `linear-gradient(105deg, hsl(${h} 6% 30%), hsl(${h} 5% 38%))`
          : `linear-gradient(105deg, hsl(${h} 32% 14%), hsl(${h} 30% 21%) 60%, hsl(${(h + 24) % 360} 34% 25%))`,
        WebkitMaskImage: NOTCHES,
        maskImage: NOTCHES,
        WebkitMaskComposite: 'source-in',
        maskComposite: 'intersect',
      }}
    >
      {/* ลายจุดจางทั้งใบ */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1.3px)', backgroundSize: '12px 12px' }}
      />
      {/* รอยปรุ: จุดเรียงแนวตั้งระหว่างตัวตั๋วกับต้นขั้ว สีตามป้ายใต้วันที่ */}
      <span
        aria-hidden
        className="absolute inset-y-3 right-(--stub) w-1 translate-x-1/2"
        style={{
          backgroundImage: `radial-gradient(circle, ${pill?.color ?? ON_DARK.neutral} 1.4px, transparent 1.9px)`,
          backgroundSize: '4px 9px',
          backgroundPosition: 'center',
        }}
      />

      <div
        className={`size-16 shrink-0 overflow-hidden rounded-xl shadow-[0_8px_18px_-10px_rgba(0,0,0,0.8)] ring-1 ring-white/15 sm:size-22 ${voided ? 'grayscale' : ''}`}
      >
        <Poster
          seed={r.listing?.slug ?? r.requestNo}
          headline={r.listing?.artist ?? title.split(' ')[0]}
          size="xs"
          label={tl('posterAlt', { title })}
          className="min-h-0 p-2"
        />
      </div>

      <div className="flex min-w-0 flex-col gap-1 px-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="font-mono text-[11px] text-white/50">{r.requestNo}</span>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/85">
            <span aria-hidden className="size-1.5 rounded-full" style={{ background: statusColor }} />
            {ts(r.status as 'CONFIRMED')}
          </span>
        </div>
        <Link
          href={`/account/requests/${r.requestNo}`}
          title={title}
          className={`line-clamp-2 font-display text-[15px] font-bold leading-snug after:absolute after:inset-0 focus-visible:outline-none sm:text-lg ${voided ? 'text-white/80' : ''}`}
        >
          {title}
        </Link>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-xs text-white/65">
          {BEFORE_SALE.includes(r.status) && r.listing ? (
            <Countdown to={r.listing.onSaleAt} label={tc('onSaleIn')} serverNow={now} layout="inline" />
          ) : r.listing ? (
            <span className="min-w-0 truncate">{r.listing.venueName}</span>
          ) : null}
          {r.paidSatang != null ? (
            <span className="hidden whitespace-nowrap text-white/50 sm:inline">{t('paid', { amount: money(r.paidSatang) })}</span>
          ) : null}
        </div>
        {r.showAt ? (
          <span className="sr-only">
            {t('showDate', { date: date(r.showAt, locale) })}
            {pill ? ` · ${pill.text}` : ''}
          </span>
        ) : null}
      </div>

      {/* ต้นขั้ว: เดือน · วัน · ป้ายนับวัน + ปีแนวตั้งชิดขอบขวา */}
      <div aria-hidden className="relative flex h-full flex-col items-center justify-center pr-3.5 pl-1 text-center sm:pr-5">
        {dm && r.showAt ? (
          <>
            {/* ระยะห่างตัวอักษรเฉพาะเดือนภาษาอังกฤษ — ตัวย่อไทย (พ.ย.) ห่างแล้วอ่านยาก */}
            <span
              className={`text-[11px] font-bold uppercase text-white/70 sm:text-xs ${locale === 'th' ? '' : 'tracking-[0.18em]'}`}
            >
              {dm.month}
            </span>
            <span
              className={`font-display text-[2rem] font-bold leading-none tabular-nums sm:text-[2.6rem] ${voided || (days != null && days < 0) ? 'text-white/50' : ''}`}
            >
              {dm.day}
            </span>
            <span className="mt-1.5 h-0.5 w-7 rounded-full bg-white/25" />
            {pill ? (
              <span
                className="mt-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-semibold sm:text-[11px]"
                style={{ color: pill.color, background: `color-mix(in srgb, ${pill.color} 18%, transparent)` }}
              >
                {pill.text}
              </span>
            ) : null}
            <span className="absolute top-1/2 right-1 -translate-y-1/2 rotate-180 text-[9.5px] font-semibold tracking-[0.25em] text-white/35 [writing-mode:vertical-rl] sm:right-1.5 sm:text-[10px]">
              {year(r.showAt, locale)}
            </span>
          </>
        ) : (
          <span className="font-display text-2xl font-bold text-white/40">—</span>
        )}
      </div>
    </article>
  );
}

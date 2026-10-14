import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date, money } from '@/lib/format';
import { type ResaleItem } from '@/lib/types';

import { Poster } from './poster';

/**
 * การ์ดบัตรฝากขาย: โปสเตอร์ของงาน (สีเดียวกับการ์ดงานเร็วๆ นี้ — seed = slug) · ชื่องาน · วันแสดง
 * · โซน/ที่นั่ง/จำนวน · ราคาขาย — ทั้งการ์ดกดได้ (ลิงก์ที่ชื่อขยายเต็มการ์ด)
 * ไม่มีป้ายที่มา (Verified/ผู้ขายซื้อเอง), ชื่อรอบ, ราคาหน้าบัตร และ % ส่วนต่าง — ผู้ใช้ขอ 2026-10-14 (ยังดูได้ในหน้ารายละเอียด)
 */
export async function ResaleCard({ item }: { item: ResaleItem }) {
  const tc = await getTranslations('common');
  const tl = await getTranslations('listing');
  const locale = await getLocale();
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface transition-shadow hover:shadow-md focus-within:shadow-md">
      <div className="relative aspect-[16/9]">
        <Poster seed={item.event.slug} label={tl('posterAlt', { title: item.event.title })} />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="font-display text-sm font-semibold leading-snug text-balance">
          <Link
            href={`/resale/${item.id}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {item.event.title}
          </Link>
        </h3>
        <p className="text-xs text-muted">{date(item.showtime.startsAt, locale)}</p>
        <p className="font-mono text-xs">
          {item.sectionLabel}
          {item.rowLabel ? ` · ${item.rowLabel}` : ''}
          {item.seatLabel ? `${item.seatLabel}` : ''} · {tc('tickets', { count: item.quantity })}
        </p>
        <span className="mt-auto font-display text-lg font-bold tabular-nums">
          {money(item.askPriceSatang)}
        </span>
      </div>
    </article>
  );
}

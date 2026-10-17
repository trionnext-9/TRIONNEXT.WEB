'use client';

import { formatTHB } from '@trionnext/shared';
import { useTranslations } from 'next-intl';
import { type CSSProperties } from 'react';

import { type ListingDetail } from '@/lib/types';

// สีแต่ละแถว (ใกล้เวที → ไกล) — ตัวอักษรผ่าน contrast AA ทุกแถว
const TIERS = [
  'bg-primary text-white',
  'bg-[#93C5FD] text-navy',
  'bg-primary-soft text-navy',
  'border border-line bg-surface text-ink',
];

/**
 * ผังโซนแบบวาดอัตโนมัติจากข้อมูลโซน (ผู้ใช้เลือก 2026-10-16) — ไม่ใช่ผังจริงของสถานที่:
 * เวทีด้านบน แล้วเรียงโซนจากราคาสูง (ใกล้เวที) ไปต่ำ แถวกว้างขึ้นเรื่อยๆ แบบอัฒจันทร์
 * ไม่มีลิงก์ไปผังจริงบนเว็บผู้จัด (ผู้ใช้ขอเอาออก 2026-10-16) · โซนที่เลือกในเงื่อนไขขึ้นเลขข้อ (วงกลมเดียวกับหัวเงื่อนไข)
 * เป็นรูปภาพประกอบเท่านั้น ไม่ใช่ผังที่นั่งให้เลือก (CLAUDE.md: ห้ามสร้างผังที่นั่ง)
 */
export function ZoneMap({
  listing,
  picks,
}: {
  listing: Pick<ListingDetail, 'zones'>;
  /** zoneId → เลขเงื่อนไขที่เลือกโซนนี้ */
  picks: Record<string, number[]>;
}) {
  const t = useTranslations('zoneMap');
  const zones = [...listing.zones].sort((a, b) => b.faceValueSatang - a.faceValueSatang);
  if (zones.length === 0) return null;

  return (
    // ไม่แสดงหัวข้อ "ผังโซน · โดยประมาณ เรียงตามราคา" (ผู้ใช้ขอ 2026-10-16) — screen reader ยังได้ยินผ่าน aria-label
    <section aria-label={`${t('title')} · ${t('approx')}`} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">

      <div className="flex flex-col items-center gap-2 rounded-md bg-surface-2 px-3 pb-4 pt-3">
        <div aria-hidden className="mb-2 w-1/2 rounded-b-[1.5rem] rounded-t-sm bg-ink py-2 text-center text-sm font-semibold text-white">
          {t('stage')}
        </div>
        <ul className="flex w-full flex-col items-center gap-2">
          {zones.map((z, i) => {
            const ranks = picks[z.id] ?? [];
            return (
              <li
                key={z.id}
                // กว้างขึ้นทีละแถวแบบอัฒจันทร์: มือถือเริ่ม 82% ทีละ 6% (ชื่อ+ราคายังพอดี) · จอใหญ่เริ่ม 70% ทีละ 10%
                style={{ '--tier': i } as CSSProperties}
                className={`flex min-h-11 w-[calc(82%_+_var(--tier)_*_6%)] max-w-full items-center gap-2 rounded-md px-3 py-2 text-sm sm:w-[calc(70%_+_var(--tier)_*_10%)] ${TIERS[Math.min(i, TIERS.length - 1)]}`}
              >
                {ranks.length ? (
                  <span className="flex shrink-0 gap-1" aria-label={t('picked', { ranks: ranks.join(', ') })}>
                    {ranks.map((r) => (
                      <span
                        key={r}
                        aria-hidden
                        className="grid size-6 place-items-center rounded-full bg-white font-mono text-xs font-semibold text-primary ring-1 ring-primary"
                      >
                        {r}
                      </span>
                    ))}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 truncate font-semibold" title={z.name}>
                  {z.name}
                </span>
                <span className="shrink-0 font-mono tabular-nums">{formatTHB(z.faceValueSatang, { compact: true })}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

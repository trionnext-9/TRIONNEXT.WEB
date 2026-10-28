import { Button, EmptyState } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Fragment } from 'react';

import { Poster } from '@/components/poster';
import { RequestCta } from '@/components/request-cta';
import { ResaleCard } from '@/components/resale-card';
import { api, ApiError } from '@/lib/api';
import { date, dateRange, dateTime, money, time } from '@/lib/format';
import { type ListingDetail, type Page, type ResaleItem } from '@/lib/types';

/** หัวข้อข้อมูลงานทุกจุดบนหน้านี้ (วันที่แสดง, ปิดรับเมื่อ, ผู้จัดเปิดขายใน ฯลฯ) ใช้ขนาดและสีเดียวกัน */
const INFO_LABEL = 'text-sm font-semibold text-ink';
/** เยื้องข้อมูลงานและปุ่มเข้าเท่าระยะในกรอบวันที่ (p-4 + เส้นขอบ 1px) ให้ตัวอักษรตรงคอลัมน์กับในกรอบ — กรอบกว้างเต็มคอลัมน์ (ผู้ใช้ขอ 2026-10-16) */
const INFO_INSET = 'px-[17px]';

/**
 * ตัดบรรทัดที่เว้นวรรคก่อน: เบราว์เซอร์ตัดคำไทยด้วยพจนานุกรม ชื่อที่ไม่รู้จักจึงขาดกลางคำ (เช่น "ยูเนี่ยนม | อลล์")
 * — แต่ละคำขึ้นบรรทัดใหม่ทั้งคำถ้าพอดีคอลัมน์ ถ้าคำยาวเกินคอลัมน์ค่อยตัดในคำตามปกติ (มือถือ 2 คอลัมน์, ผู้ใช้ขอ 2026-10-16)
 */
function KeepWords({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <Fragment key={i}>
      {i > 0 ? ' ' : null}
      <span className="inline-block max-w-full">{word}</span>
    </Fragment>
  ));
}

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
  const accepting = l.status === 'OPEN';
  // ประกาศล่วงหน้า (เร็วๆ นี้): เห็นรอบ/โซน/วันเปิดขายได้ แต่ปุ่มฝากกดยังกดไม่ได้ (ผู้ใช้ขอ 2026-10-26)
  const comingSoon = l.status === 'COMING_SOON';

  // ข้อมูลงาน: วันที่แสดง · สถานที่แสดง · วันเปิดจำหน่าย · ราคาบัตร (ผู้ใช้ขอ 2026-10-14)
  const starts = l.showtimes.map((s) => s.startsAt).sort();
  const firstShow = starts[0] ?? l.firstShowAt;
  const lastShow = starts.at(-1) ?? l.lastShowAt ?? firstShow;
  const prices = [...new Set(l.zones.map((z) => z.faceValueSatang))].sort((a, b) => b - a);
  const info = [
    { key: 'showDate', value: firstShow && lastShow ? dateRange(firstShow, lastShow, locale) : null },
    { key: 'venue', value: `${l.venueName} · ${l.province}` },
    { key: 'onSale', value: dateTime(l.onSaleAt, locale) },
    { key: 'ticketPrices', value: prices.length ? prices.map((p) => money(p, true)).join(' / ') : null },
  ] as const;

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
          {/* โปสเตอร์เปล่า ไม่มีชื่อศิลปิน/วันที่บนรูป — ชื่องานอยู่ที่หัวข้อด้านข้างแล้ว (ผู้ใช้ขอ 2026-10-16) */}
          <Poster seed={l.slug} label={tl('posterAlt', { title: l.title })} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {/* ไม่มีป้ายสถานะและ "กดบน {แพลตฟอร์ม}" เหนือชื่องาน (ผู้ใช้ขอ 2026-10-14) */}
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{l.title}</h1>
          {/* ระยะห่างแนวนอน gap-x-4 เท่ากับในกรอบวันที่ คอลัมน์ขวาจึงตรงกัน */}
          <dl className={`grid gap-x-4 gap-y-3 text-sm grid-cols-2 ${INFO_INSET}`}>
            {info.map(({ key, value }) =>
              value ? (
                // หัวข้อกับข้อมูลขนาดเท่ากัน: หัวข้อสีดำ ข้อมูลสีเทา (ผู้ใช้ขอ 2026-10-14)
                <div key={key}>
                  <dt className={INFO_LABEL}>{t(key)}</dt>
                  <dd className="text-muted tabular-nums">
                    <KeepWords text={value} />
                  </dd>
                </div>
              ) : null,
            )}
          </dl>

          {/* กรอบวันที่: หัวข้อขนาด/สีเดียวกับหัวข้อด้านบน (text-sm ตัวหนา สีดำ) ไม่มีนับถอยหลัง — แสดงวันและเวลาตามเวลาไทย
              Asia/Bangkok (`dateTime` ใน lib/format) ทั้งปิดรับคำขอและผู้จัดเปิดขาย (ผู้ใช้ขอ 2026-10-16) */}
          <div className="grid gap-4 rounded-lg border border-line bg-surface p-4 grid-cols-2">
            <div className="flex flex-col gap-1">
              <span className={INFO_LABEL}>{accepting || comingSoon ? tc('closesAt') : tc('closedAt')}</span>
              <span className="font-mono text-sm font-semibold">{dateTime(l.requestCloseAt, locale)}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className={INFO_LABEL}>{tc('onSaleAt')}</span>
              <span className="font-mono text-sm font-semibold">{dateTime(l.onSaleAt, locale)}</span>
            </div>
            {/* เอาแถบจำนวนคำขอ (รับได้อีก N / จาก M) ออกตามที่ผู้ใช้ขอ 2026-10-14 */}
          </div>

          {accepting ? (
            <div className={INFO_INSET}>
              <RequestCta slug={l.slug} />
            </div>
          ) : comingSoon ? (
            <div className={`flex flex-col gap-2 ${INFO_INSET}`}>
              <Button size="lg" variant="secondary" disabled className="w-full" aria-describedby="coming-soon-note">
                {t('ctaComingSoon')}
              </Button>
              <p id="coming-soon-note" className="text-center text-sm text-muted">
                {t('comingSoonNote')}
              </p>
            </div>
          ) : l.status === 'FULL' ? (
            <div className={`flex flex-col gap-2 ${INFO_INSET}`}>
              <Button size="lg" variant="secondary" disabled className="w-full" aria-describedby="waitlist-note">
                {t('ctaWaitlist')}
              </Button>
              {/* ข้อความใต้ปุ่มอยู่กึ่งกลางใต้คำว่า "ฝากกดบัตร" (ผู้ใช้ขอ 2026-10-16) */}
              <p id="waitlist-note" className="text-center text-sm text-muted">
                {t('waitlistNote')}
              </p>
            </div>
          ) : (
            <p className="rounded-md bg-surface-2 p-3 text-sm">{t('closedNote')}</p>
          )}
        </div>
      </header>

      {/* รอบ × โซน — ไม่แสดงราคาหน้าบัตร/ค่าธรรมเนียมแพลตฟอร์มและหมายเหตุราคา (ผู้ใช้ขอ 2026-10-14) */}
      <section aria-labelledby="showtimes" className="flex flex-col gap-3">
        <h2 id="showtimes" className="font-display text-2xl font-bold">
          {t('showtimesTitle')}
        </h2>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full text-sm">
            {/* หัวตารางพื้นน้ำเงินโลโก้ #031971 ตัวอักษรขาว · เนื้อหาในตาราง 14px เท่าข้อมูลงานด้านบน (ผู้ใช้ขอ 2026-10-14)
                หัวตาราง "รอบ / โซน" 16px (ผู้ใช้ขอ 2026-10-16) */}
            <thead>
              <tr className="bg-[#031971] text-left text-base text-white">
                <th scope="col" className="p-3 font-semibold">{t('colShow')}</th>
                <th scope="col" className="p-3 font-semibold">{t('colZone')}</th>
              </tr>
            </thead>
            <tbody>
              {l.showtimes.map((s) =>
                l.zones.map((z, zi) => (
                  <tr key={`${s.id}-${z.id}`} className={zi === 0 ? 'border-t border-line' : ''}>
                    {zi === 0 ? (
                      <th scope="rowgroup" rowSpan={l.zones.length} className="p-3 text-left align-top font-semibold">
                        {s.label}
                        <span className="block font-normal text-muted">
                          {date(s.startsAt, locale)} · {time(s.startsAt, locale)}
                        </span>
                      </th>
                    ) : null}
                    {/* ชื่อโซนอย่างเดียว ไม่มี "· ที่นั่ง / บัตรยืน" (ผู้ใช้ขอ 2026-10-14) */}
                    <td className="p-3">{z.name}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* เอากล่อง "ค่าบริการและการคืนเงิน" และ "วิธีกดและส่งมอบ" ออกตามที่ผู้ใช้ขอ 2026-10-14
          (เงื่อนไขคืนเงินยังแสดงในฟอร์มฝากกด /agent/new และขั้นที่ 4 บนหน้าแรก) */}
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

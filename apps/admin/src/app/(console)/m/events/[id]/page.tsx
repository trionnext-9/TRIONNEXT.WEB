import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  DetailList,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { ListingStatusActions } from '@/components/listing-status-actions';
import {
  BOOKING_METHOD,
  DELIVERY_METHOD,
  EVENT_TYPE,
  LISTING_STATUS,
  Note,
  REQUEST_STATUS,
  StatusPill,
} from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface EventDetail {
  id: string;
  slug: string;
  kind: string;
  title: string;
  titleEn: string | null;
  eventType: string;
  artists: string[];
  venue: string;
  sourceUrl: string;
  status: string;
  onSaleAt: string;
  requestCloseAt: string;
  platformLimitPerAccount: number;
  capacity: number;
  confirmedCount: number;
  remaining: number;
  feePercent: number;
  feePercentIsDefault: boolean;
  allowedMethods: string[];
  resaleEnabled: boolean;
  resalePriceCapPct: number | null;
  platform: { id: string; name: string; deliveryMethods: string[] };
  waitlist: number;
  requestsByStatus: Record<string, number>;
  showtimes: { id: string; label: string | null; startsAt: string }[];
  zones: {
    id: string;
    name: string;
    faceValueSatang: number;
    platformFeeSatang: number;
    isSeated: boolean;
  }[];
  matrix: {
    showtimeId: string;
    cells: { zoneId: string | null; preferences: number; quantity: number }[];
  }[];
}

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('events');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const e = await adminApi<EventDetail>(`/admin/events/${encodeURIComponent(id)}`).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  const full = ctx.level === 'full';
  const totalRequests = Object.values(e.requestsByStatus).reduce((a, b) => a + b, 0);
  const cellOf = (showtimeId: string, zoneId: string | null) =>
    e.matrix.find((m) => m.showtimeId === showtimeId)?.cells.find((c) => c.zoneId === zoneId);

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <Link href="/m/events" className="w-fit text-sm font-semibold text-primary hover:underline">
        ← งานทั้งหมด
      </Link>
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="แก้ไขงาน" prompt="04" variant="secondary" />
            {full ? (
              <>
                <PendingAction label="ปรับ capacity" prompt="04" variant="secondary" />
                <PendingAction label="ยกเลิกงาน" prompt="04" variant="danger" />
              </>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col items-start gap-3 rounded-[1.5rem] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs font-semibold text-muted">
            {EVENT_TYPE[e.eventType] ?? e.eventType}
            {e.kind === 'CUSTOM' ? ' · Custom (ไม่แสดงสาธารณะ)' : ''}
          </span>
          <span className="text-xl font-bold">{e.title}</span>
          <span className="text-sm text-muted">
            {e.artists.join(', ') || '–'} · {e.venue}
          </span>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <StatusPill map={LISTING_STATUS} value={e.status} />
          {full ? <ListingStatusActions listingId={e.id} status={e.status} /> : null}
        </div>
      </div>

      {e.status === 'COMING_SOON' ? (
        <Note>
          ประกาศล่วงหน้าแล้ว ลูกค้าเห็นงานนี้ในหมวด &ldquo;เร็วๆ นี้&rdquo; แต่ยังส่งคำขอไม่ได้ กด &ldquo;เปิดรับฝากกด&rdquo;
          เมื่อพร้อม — ถ้าเลยเวลาปิดรับคำขอแล้วยังไม่เปิด ระบบจะปิดรับงานนี้เอง
        </Note>
      ) : null}

      {!full ? (
        <Note>ทีม Content ดูจำนวนรับคำขอได้ แต่ปรับ capacity และยกเลิกงานไม่ได้</Note>
      ) : null}

      <StatGrid
        items={[
          {
            label: 'รับคำขอแล้ว / capacity',
            value: `${e.confirmedCount}/${e.capacity}`,
            hint: `ใช้ไป ${e.capacity ? Math.round((e.confirmedCount / e.capacity) * 100) : 0}%`,
          },
          { label: 'เหลือรับได้', value: e.remaining, tone: e.remaining ? 'primary' : 'danger' },
          { label: 'Waitlist', value: e.waitlist },
          { label: 'คำขอทั้งหมด', value: totalRequests },
        ]}
      />

      <DetailList
        items={[
          { label: 'แพลตฟอร์มต้นทาง', value: e.platform.name },
          {
            label: 'ลิงก์หน้าขาย',
            value: (
              <a
                href={e.sourceUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="break-all text-primary hover:underline"
              >
                {e.sourceUrl}
              </a>
            ),
          },
          { label: 'เปิดขาย', value: dateTime(e.onSaleAt) },
          { label: 'ปิดรับคำขอ', value: dateTime(e.requestCloseAt) },
          {
            label: 'ค่าบริการ',
            value: `${e.feePercent}%${e.feePercentIsDefault ? ' (ค่าตั้งต้นของระบบ)' : ''}`,
          },
          { label: 'Limit ใบต่อบัญชีของแพลตฟอร์ม', value: `${e.platformLimitPerAccount} ใบ` },
          {
            label: 'วิธีกดที่รองรับ',
            value: (
              <span className="flex flex-wrap gap-1">
                {e.allowedMethods.map((m) => (
                  <Pill key={m}>{BOOKING_METHOD[m] ?? m}</Pill>
                ))}
              </span>
            ),
          },
          {
            label: 'ช่องทางส่งมอบ',
            value: (
              <span className="flex flex-wrap gap-1">
                {e.platform.deliveryMethods.map((m) => (
                  <Pill key={m}>{DELIVERY_METHOD[m] ?? m}</Pill>
                ))}
              </span>
            ),
          },
          {
            label: 'ฝากขายต่อ',
            value: e.resaleEnabled
              ? `เปิด${e.resalePriceCapPct ? ` · เพดาน ${e.resalePriceCapPct}% ของราคาหน้าบัตร` : ''}`
              : 'ปิด',
          },
        ]}
      />

      <Section
        title="ตารางรอบ × โซน"
        sub="ตัวเลขในช่อง = จำนวนเงื่อนไขที่ลูกค้าเลือก (รวมกี่ใบ) จากคำขอที่ยังไม่ยกเลิก — ใช้วางแผนบัญชีและทีมงาน"
      >
        {e.showtimes.length === 0 || e.zones.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            งานนี้ยังไม่มีรอบหรือโซน
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">ความต้องการต่อรอบและโซน</caption>
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-left font-semibold">
                    โซน (ราคาหน้าบัตร)
                  </th>
                  {e.showtimes.map((s) => (
                    <th
                      key={s.id}
                      scope="col"
                      className="whitespace-nowrap px-4 py-3 text-center font-semibold"
                    >
                      <span className="flex flex-col">
                        <span className="text-ink">{s.label ?? 'รอบ'}</span>
                        <span>{dateTime(s.startsAt)}</span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...e.zones, null].map((z) => (
                  <tr key={z?.id ?? 'any'} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 text-left font-normal">
                      {z ? (
                        <span className="flex flex-col">
                          <span className="font-semibold">{z.name}</span>
                          <span className="text-xs tabular-nums text-muted">
                            {money(z.faceValueSatang)}
                            {z.platformFeeSatang ? ` + ${money(z.platformFeeSatang)}` : ''}
                            {z.isSeated ? ' · นั่ง' : ' · ยืน'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted">โซนใดก็ได้ในช่วงราคา</span>
                      )}
                    </th>
                    {e.showtimes.map((s) => {
                      const c = cellOf(s.id, z?.id ?? null);
                      const n = c?.preferences ?? 0;
                      return (
                        <td key={s.id} className="px-4 py-3 text-center tabular-nums">
                          {n ? (
                            <span className="inline-flex flex-col items-center rounded-xl bg-primary-soft px-3 py-1">
                              <span className="font-semibold text-primary">{n}</span>
                              <span className="text-[11px] text-muted">{c?.quantity} ใบ</span>
                            </span>
                          ) : (
                            <span className="text-muted">–</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="คำขอตามสถานะ"
        sub="ตัวเลขรวมเท่านั้น — รายละเอียดคำขอดูได้ที่เมนูคำขอฝากกด (ตามสิทธิ์)"
      >
        {totalRequests === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
            ยังไม่มีคำขอสำหรับงานนี้
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {Object.keys(REQUEST_STATUS)
              .filter((k) => e.requestsByStatus[k])
              .map((k) => (
                <li
                  key={k}
                  className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3"
                >
                  <StatusPill map={REQUEST_STATUS} value={k} />
                  <span className="text-sm font-semibold tabular-nums">
                    {e.requestsByStatus[k]}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

import Link from 'next/link';

import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { EVENT_TYPE, LISTING_STATUS, Meter, Note, StatusPill } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface EventRow {
  id: string;
  slug: string;
  kind: string;
  title: string;
  eventType: string;
  venue: string;
  status: string;
  platform: { id: string; name: string };
  onSaleAt: string;
  requestCloseAt: string;
  firstShowAt: string | null;
  capacity: number;
  confirmedCount: number;
  remaining: number;
  feePercent: number;
  showtimesCount: number;
  zonesCount: number;
  minFaceSatang: number | null;
  maxFaceSatang: number | null;
  requestsCount: number;
}

interface EventsRes {
  filter: string;
  stats: { total: number; byStatus: Record<string, number>; upcomingOnSale: number };
  data: EventRow[];
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('events');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<EventsRes>(
    `/admin/events${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );
  const s = res.stats.byStatus;
  const full = ctx.level === 'full';

  const columns: Column<EventRow>[] = [
    {
      key: 'title',
      label: 'งาน',
      render: (e) => (
        <Link href={`/m/events/${e.id}`} className="flex flex-col hover:underline">
          <span className="font-semibold">{e.title}</span>
          <span className="text-xs text-muted">
            {EVENT_TYPE[e.eventType] ?? e.eventType} · {e.venue}
          </span>
          {e.kind === 'CUSTOM' ? (
            <span className="pt-1">
              <Pill>Custom (ไม่แสดงสาธารณะ)</Pill>
            </span>
          ) : null}
        </Link>
      ),
    },
    {
      key: 'dates',
      label: 'เปิดขาย / ปิดรับคำขอ',
      wide: true,
      render: (e) => (
        <span className="flex flex-col text-xs">
          <span>
            <span className="text-muted">เปิดขาย</span> {dateTime(e.onSaleAt)}
          </span>
          <span>
            <span className="text-muted">ปิดรับ</span> {dateTime(e.requestCloseAt)}
          </span>
          {e.firstShowAt ? (
            <span>
              <span className="text-muted">วันงาน</span> {date(e.firstShowAt)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'shape',
      label: 'รอบ / โซน',
      align: 'center',
      wide: true,
      render: (e) => (
        <span className="flex flex-col tabular-nums">
          <span>
            {e.showtimesCount} รอบ · {e.zonesCount} โซน
          </span>
          <span className="text-xs text-muted">
            {e.minFaceSatang != null ? `${money(e.minFaceSatang)}–${money(e.maxFaceSatang)}` : '–'}
          </span>
        </span>
      ),
    },
    {
      key: 'cap',
      label: 'รับคำขอ',
      render: (e) => (
        <Meter used={e.confirmedCount} total={e.capacity} label={`จำนวนคำขอที่รับของ ${e.title}`} />
      ),
    },
    {
      key: 'platform',
      label: 'แพลตฟอร์ม / ค่าบริการ',
      wide: true,
      render: (e) => (
        <span className="flex flex-col">
          <span>{e.platform.name}</span>
          <span className="text-xs text-muted">{e.feePercent}%</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (e) => <StatusPill map={LISTING_STATUS} value={e.status} />,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="สร้างงาน" prompt="04" />
            {full ? <PendingAction label="ยกเลิกงาน" prompt="04" variant="danger" /> : null}
          </>
        }
      />
      {!full ? (
        <Note>
          ทีม Content แก้รายละเอียดงานได้ แต่ไม่รวมการปรับจำนวนรับคำขอ (capacity) และการยกเลิกงาน —
          ให้ OPS ดำเนินการ
        </Note>
      ) : null}
      <StatGrid
        items={[
          { label: 'งานทั้งหมด', value: res.stats.total, tone: 'primary' },
          { label: 'เปิดรับคำขอ', value: s.OPEN ?? 0 },
          { label: 'เต็ม (Waitlist)', value: s.FULL ?? 0, tone: s.FULL ? 'danger' : 'navy' },
          { label: 'กำลังจะเปิดขาย', value: res.stats.upcomingOnSale },
        ]}
      />
      <Section
        title="งานที่รับฝากกด"
        sub="คลิกชื่องานเพื่อดูตารางรอบ × โซน และความต้องการของลูกค้า"
      >
        <FilterTabs
          base="/m/events"
          param="status"
          current={res.filter}
          options={[
            { value: '', label: 'ทั้งหมด', count: res.stats.total },
            ...Object.keys(LISTING_STATUS).map((k) => ({
              value: k,
              label: LISTING_STATUS[k]!.label,
              count: s[k] ?? 0,
            })),
          ]}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(e) => e.id}
          empty={
            res.filter
              ? 'ไม่มีงานในสถานะนี้'
              : 'ยังไม่มีงาน — สร้างงานที่เปิดรับฝากกดได้ใน Prompt 04'
          }
        />
      </Section>
    </div>
  );
}

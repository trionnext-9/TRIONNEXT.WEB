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
import {
  GuidedEmpty,
  PolicyNote,
  RENTAL_STATUS,
  StatusPill,
  statusOptions,
} from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface BookingRow {
  id: string;
  bookingNo: string;
  status: string;
  startAt: string;
  endAt: string;
  deliveryMethod: string;
  pickedUpAt: string | null;
  returnedAt: string | null;
  lateFeeSatang: number;
  damageFeeSatang: number;
  createdAt: string;
  customer: { id: string; displayName: string };
  product: string;
  serialNo: string;
  branch: string;
  inspections: number;
}

type CalendarItem = BookingRow & { kind: 'PICKUP' | 'RETURN'; at: string };

interface Res {
  stats: {
    byStatus: Record<string, number>;
    total: number;
    upcomingPickups: number;
    returnsDue: number;
    overdue: number;
  };
  calendar: CalendarItem[];
  data: BookingRow[];
}

const TZ = 'Asia/Bangkok';
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
const dayLabel = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', {
    timeZone: TZ,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(iso));
const time = (iso: string) =>
  new Intl.DateTimeFormat('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  );

const DELIVERY: Record<string, string> = { PICKUP: 'รับที่สาขา', MESSENGER: 'ส่งแมสเซนเจอร์' };

export default async function RentalBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('rental-bookings');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<Res>(
    `/admin/rental-bookings${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );

  // จัดกลุ่มปฏิทินตามวัน (เวลาไทย)
  const days = new Map<string, CalendarItem[]>();
  for (const c of res.calendar) {
    const k = dayKey(c.at);
    days.set(k, [...(days.get(k) ?? []), c]);
  }

  const columns: Column<BookingRow>[] = [
    {
      key: 'no',
      label: 'เลขที่จอง',
      render: (b) => (
        <span className="flex flex-col">
          <span className="font-mono text-xs font-semibold">{b.bookingNo}</span>
          <span className="text-xs text-muted">{b.customer.displayName}</span>
        </span>
      ),
    },
    {
      key: 'unit',
      label: 'เครื่อง',
      render: (b) => (
        <span className="flex flex-col">
          <span>{b.product}</span>
          <span className="font-mono text-xs text-muted">{b.serialNo}</span>
        </span>
      ),
    },
    {
      key: 'period',
      label: 'รับ – คืน',
      wide: true,
      render: (b) => (
        <span className="flex flex-col text-xs">
          <span>{dateTime(b.startAt)}</span>
          <span className="text-muted">ถึง {dateTime(b.endAt)}</span>
        </span>
      ),
    },
    {
      key: 'delivery',
      label: 'รับเครื่อง',
      wide: true,
      render: (b) => (
        <span className="flex flex-col text-xs">
          <span>{DELIVERY[b.deliveryMethod] ?? b.deliveryMethod}</span>
          <span className="text-muted">{b.branch}</span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (b) => <StatusPill map={RENTAL_STATUS} value={b.status} />,
    },
    {
      key: 'fees',
      label: 'ค่าปรับ / เสียหาย',
      align: 'right',
      wide: true,
      render: (b) =>
        b.lateFeeSatang || b.damageFeeSatang ? (
          <span className="tabular-nums text-danger">
            {money(b.lateFeeSatang)} / {money(b.damageFeeSatang)}
          </span>
        ) : (
          <span className="text-muted">–</span>
        ),
    },
    {
      key: 'inspect',
      label: 'ตรวจสภาพ',
      align: 'center',
      wide: true,
      render: (b) => <span className="tabular-nums">{b.inspections}</span>,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="Check-out ส่งมอบเครื่อง" prompt="11" />
            <PendingAction label="Check-in ตรวจสภาพ" prompt="11" variant="secondary" />
          </>
        }
      />
      <StatGrid
        items={[
          { label: 'นัดรับเครื่อง (14 วัน)', value: res.stats.upcomingPickups, tone: 'primary' },
          { label: 'ครบกำหนดคืน (14 วัน)', value: res.stats.returnsDue },
          {
            label: 'เลยกำหนดคืน',
            value: res.stats.overdue,
            tone: res.stats.overdue ? 'danger' : 'navy',
          },
          { label: 'การจองทั้งหมด', value: res.stats.total },
        ]}
      />

      <Section title="ปฏิทินรับ-คืน" sub="14 วันข้างหน้า · เวลาไทย">
        {days.size === 0 ? (
          <GuidedEmpty
            title="ยังไม่มีนัดรับหรือคืนเครื่องใน 14 วันข้างหน้า"
            points={[
              'นัดรับเครื่อง: การจองที่ชำระแล้ว (ยืนยันแล้ว / พร้อมรับเครื่อง) เรียงตามเวลารับ',
              'กำหนดคืน: เครื่องที่ลูกค้ากำลังเช่า พร้อมไฮไลต์รายการที่เลยกำหนด',
              'แต่ละรายการแสดงเลขที่จอง ลูกค้า รุ่น/serial และสาขา',
            ]}
          />
        ) : (
          <ol className="flex flex-col gap-4">
            {[...days.entries()].map(([k, items]) => (
              <li key={k} className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">{dayLabel(items[0]!.at)}</h3>
                <ul className="flex flex-col gap-2">
                  {items.map((c) => (
                    <li
                      key={`${c.kind}-${c.id}`}
                      className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm"
                    >
                      <span className="w-12 font-semibold tabular-nums">{time(c.at)}</span>
                      <Pill tone={c.kind === 'PICKUP' ? 'primary' : 'navy'}>
                        {c.kind === 'PICKUP' ? 'รับเครื่อง' : 'คืนเครื่อง'}
                      </Pill>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">
                          {c.product}{' '}
                          <span className="font-mono text-xs text-muted">{c.serialNo}</span>
                        </span>
                        <span className="text-xs text-muted">
                          {c.bookingNo} · {c.customer.displayName} · {c.branch}
                        </span>
                      </span>
                      <StatusPill map={RENTAL_STATUS} value={c.status} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="การจองทั้งหมด" sub="ล่าสุดก่อน · แสดงสูงสุด 100 รายการ">
        <FilterTabs
          base="/m/rental-bookings"
          param="status"
          current={status}
          options={statusOptions(RENTAL_STATUS, res.stats.byStatus, status)}
        />
        {res.data.length === 0 ? (
          <GuidedEmpty
            title={status ? 'ไม่มีการจองในสถานะนี้' : 'ยังไม่มีการจองเช่ากล้อง'}
            points={[
              'เมื่อลูกค้าจองและชำระเงิน การจองจะเข้ามาที่นี่พร้อมเครื่องที่ระบบ assign ให้',
              'ทีมงานทำ check-out (ส่งมอบ) และ check-in (รับคืน + ตรวจสภาพพร้อมรูป) จากหน้านี้',
              'ค่าปรับคืนช้าและค่าเสียหายจะแสดงในคอลัมน์ค่าปรับ',
            ]}
          />
        ) : (
          <DataTable columns={columns} rows={res.data} rowKey={(b) => b.id} />
        )}
      </Section>

      <PolicyNote title="การตรวจสภาพ (Inspection)">
        ตรวจสภาพตอนส่งมอบและรับคืนพร้อมรูปถ่าย · ค่าเสียหายหักจากมัดจำก่อน ส่วนเกินออกบิลเพิ่ม ·
        ลูกค้าโต้แย้งได้ภายใน 7 วันผ่านข้อพิพาท (เปิดใช้ใน Prompt 11)
      </PolicyNote>
    </div>
  );
}

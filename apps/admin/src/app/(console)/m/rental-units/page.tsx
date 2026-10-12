import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import {
  PRODUCT_TYPE,
  RENTAL_STATUS,
  StatusPill,
  UNIT_STATUS,
  statusOptions,
} from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { date } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface UnitRow {
  id: string;
  serialNo: string;
  condition: string;
  status: string;
  notes: string | null;
  product: { id: string; name: string; brand: string; type: string };
  branch: { id: string; name: string };
  totalBookings: number;
  nextBooking: { bookingNo: string; status: string; startAt: string; endAt: string } | null;
}

export default async function RentalUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('rental-units');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<{
    stats: { AVAILABLE: number; MAINTENANCE: number; RETIRED: number; onRent: number };
    data: UnitRow[];
  }>(`/admin/rental-units${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  const { onRent, ...byStatus } = res.stats;

  const columns: Column<UnitRow>[] = [
    {
      key: 'serial',
      label: 'Serial',
      render: (u) => <span className="font-mono text-xs font-semibold">{u.serialNo}</span>,
    },
    {
      key: 'product',
      label: 'รุ่น',
      render: (u) => (
        <span className="flex flex-col">
          <span className="font-semibold">{u.product.name}</span>
          <span className="text-xs text-muted">
            {u.product.brand} · {PRODUCT_TYPE[u.product.type] ?? u.product.type}
          </span>
        </span>
      ),
    },
    {
      key: 'condition',
      label: 'สภาพ',
      wide: true,
      render: (u) => (
        <span className="flex flex-col">
          <span>เกรด {u.condition}</span>
          {u.notes ? <span className="text-xs text-muted">{u.notes}</span> : null}
        </span>
      ),
    },
    { key: 'branch', label: 'สาขา', wide: true, render: (u) => u.branch.name },
    {
      key: 'status',
      label: 'สถานะ',
      render: (u) => <StatusPill map={UNIT_STATUS} value={u.status} />,
    },
    {
      key: 'next',
      label: 'การจองถัดไป',
      wide: true,
      render: (u) =>
        u.nextBooking ? (
          <span className="flex flex-col gap-0.5">
            <span className="font-mono text-xs">{u.nextBooking.bookingNo}</span>
            <span className="text-xs text-muted">
              {date(u.nextBooking.startAt)} – {date(u.nextBooking.endAt)}
            </span>
            <StatusPill map={RENTAL_STATUS} value={u.nextBooking.status} />
          </span>
        ) : (
          <span className="text-muted">ว่าง</span>
        ),
    },
    {
      key: 'count',
      label: 'ถูกเช่า (ครั้ง)',
      align: 'center',
      wide: true,
      render: (u) => <span className="tabular-nums">{u.totalBookings}</span>,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="เพิ่มเครื่อง" prompt="11" />
            <PendingAction label="ส่งซ่อม / ปลดระวาง" prompt="11" variant="secondary" />
          </>
        }
      />
      <StatGrid
        items={[
          { label: 'พร้อมให้เช่า', value: byStatus.AVAILABLE, tone: 'primary' },
          { label: 'กำลังถูกเช่า', value: onRent, hint: 'การจองสถานะกำลังเช่า/เลยกำหนด' },
          {
            label: 'ซ่อมบำรุง',
            value: byStatus.MAINTENANCE,
            tone: byStatus.MAINTENANCE ? 'danger' : 'navy',
          },
          { label: 'ปลดระวาง', value: byStatus.RETIRED },
        ]}
      />
      <Section title="เครื่องในสต็อก" sub="เรียงตามรุ่นและ serial · แสดงสูงสุด 100 เครื่อง">
        <FilterTabs
          base="/m/rental-units"
          param="status"
          current={status}
          options={statusOptions(UNIT_STATUS, byStatus, status)}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(u) => u.id}
          empty="ไม่มีเครื่องในสถานะนี้"
        />
      </Section>
    </div>
  );
}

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
  DISPUTE_KIND,
  DISPUTE_STATUS,
  GuidedEmpty,
  PolicyNote,
  StatusPill,
  statusOptions,
} from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface DisputeRow {
  id: string;
  kind: 'RESALE' | 'RENTAL' | 'BOOKING' | 'OTHER';
  reference: string | null;
  reason: string;
  details: string;
  status: string;
  resolution: string | null;
  openedBy: { id: string; displayName: string | null };
  createdAt: string;
  resolvedAt: string | null;
}

export default async function DisputesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('disputes');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<{
    stats: { byStatus: Record<string, number>; open: number; total: number };
    data: DisputeRow[];
  }>(`/admin/disputes${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  const s = res.stats.byStatus;

  const columns: Column<DisputeRow>[] = [
    {
      key: 'kind',
      label: 'เรื่อง',
      render: (d) => (
        <span className="flex flex-col gap-1">
          <StatusPill map={DISPUTE_KIND} value={d.kind} />
          <span className="text-xs text-muted">{d.reference ?? '–'}</span>
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'เหตุผล',
      render: (d) => (
        <span className="flex max-w-md flex-col">
          <span className="font-semibold">{d.reason}</span>
          <span className="line-clamp-2 text-xs text-muted">{d.details}</span>
        </span>
      ),
    },
    {
      key: 'by',
      label: 'ผู้แจ้ง',
      wide: true,
      render: (d) => d.openedBy.displayName ?? '–',
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (d) => <StatusPill map={DISPUTE_STATUS} value={d.status} />,
    },
    {
      key: 'at',
      label: 'แจ้งเมื่อ / ปิดเมื่อ',
      wide: true,
      render: (d) => (
        <span className="flex flex-col text-xs">
          <span>{dateTime(d.createdAt)}</span>
          {d.resolvedAt ? <span className="text-muted">{dateTime(d.resolvedAt)}</span> : null}
        </span>
      ),
    },
    {
      key: 'act',
      label: '',
      align: 'right',
      render: (d) =>
        d.status === 'OPEN' || d.status === 'UNDER_REVIEW' ? (
          <PendingAction label="ตัดสิน" prompt="13" variant="secondary" />
        ) : null,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          { label: 'รอดำเนินการ', value: res.stats.open, tone: res.stats.open ? 'danger' : 'navy' },
          { label: 'เปิดใหม่', value: s.OPEN ?? 0 },
          { label: 'กำลังพิจารณา', value: s.UNDER_REVIEW ?? 0 },
          { label: 'ทั้งหมด', value: res.stats.total, tone: 'primary' },
        ]}
      />
      <Section title="ข้อพิพาท" sub="รวมทุกบริการ: ฝากขาย · เช่ากล้อง · ฝากกดบัตร — ล่าสุดก่อน">
        <FilterTabs
          base="/m/disputes"
          param="status"
          current={status}
          options={statusOptions(DISPUTE_STATUS, s, status)}
        />
        {res.data.length === 0 ? (
          <GuidedEmpty
            title={status ? 'ไม่มีข้อพิพาทในสถานะนี้' : 'ยังไม่มีข้อพิพาท'}
            points={[
              'ฝากขาย: ผู้ซื้อแจ้งปัญหาก่อนหมดเวลา (เริ่มงาน + 2 ชม.) เงินจะค้างใน escrow จนกว่าจะตัดสิน',
              'เช่ากล้อง: ลูกค้าโต้แย้งค่าเสียหายได้ภายใน 7 วันหลังตรวจสภาพ',
              'ฝากกดบัตร: ลูกค้าแจ้งปัญหาก่อนคำขอเสร็จสิ้น',
              'แต่ละเรื่องแสดงเหตุผล ผู้แจ้ง และหลักฐานสองฝ่ายเพื่อตัดสิน',
            ]}
          />
        ) : (
          <DataTable columns={columns} rows={res.data} rowKey={(d) => d.id} />
        )}
      </Section>
      <PolicyNote title="ลำดับสถานะ">
        เปิดใหม่ → กำลังพิจารณา → ตัดสินให้ผู้ซื้อ/ลูกค้า หรือ ตัดสินให้ผู้ขาย → ปิด ·
        การตัดสินที่มีการคืนเงินต้องผ่าน maker–checker และบันทึก audit (เปิดใช้ใน Prompt 13)
      </PolicyNote>
    </div>
  );
}

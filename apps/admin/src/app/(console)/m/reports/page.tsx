import {
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import {
  BOOKING_STATUS,
  EmptyExplain,
  Note,
  pct,
  RateBar,
  RENTAL_STATUS,
  RESALE_STATUS,
  type StatusMap,
  StatusPill,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface ListingRow {
  listingId: string | null;
  title: string;
  total: number;
  secured: number;
  failed: number;
  successRatePct: number | null;
}

interface ReportsRes {
  scope: 'FULL' | 'OPS_REPORTS';
  financial: {
    agentFeeSatang: number;
    agentOrders: number;
    rentalRevenueSatang: number;
    resaleGmvSatang: number;
    resaleSold: number;
    resaleFeeSatang: number;
    serviceFeeRevenueSatang: number;
  } | null;
  booking: {
    total: number;
    secured: number;
    failed: number;
    successRatePct: number | null;
    byStatus: Record<string, number>;
    byListing: ListingRow[];
  };
  rental: {
    units: number;
    unitsByStatus: Record<string, number>;
    unitsBooked30d: number;
    utilizationPct: number | null;
    bookingsByStatus: Record<string, number>;
  };
  resale: { listingsByStatus: Record<string, number> };
}

/** นับตามสถานะ เรียงตามลำดับใน map (สถานะที่เป็น 0 ไม่แสดง) */
function StatusCounts({
  map,
  counts,
  empty,
}: {
  map: StatusMap;
  counts: Record<string, number>;
  empty: string;
}) {
  const rows = Object.keys(map).filter((k) => (counts[k] ?? 0) > 0);
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {rows.map((k) => (
        <li
          key={k}
          className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3"
        >
          <StatusPill map={map} value={k} />
          <span className="text-sm font-semibold tabular-nums">{counts[k]}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function ReportsPage() {
  const ctx = await moduleContext('reports');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<ReportsRes>('/admin/reports');
  const f = res.financial;
  const b = res.booking;

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={<PendingAction label="Export CSV" prompt="14" variant="secondary" />}
      />

      {f ? (
        <Section
          title="รายได้"
          sub="คำนวณจากออเดอร์และรายการฝากขายในระบบ (ยอดสตางค์จาก server) — ledger จะเป็นแหล่งหลักเมื่อเปิดใช้"
        >
          <StatGrid
            items={[
              {
                label: 'รายได้ค่าบริการรวม',
                value: money(f.serviceFeeRevenueSatang),
                hint: 'ค่าบริการกดแทน + ค่าธรรมเนียมฝากขาย',
                tone: 'primary',
              },
              {
                label: 'ค่าบริการกดแทน',
                value: money(f.agentFeeSatang),
                hint: `${f.agentOrders} ออเดอร์ · หักส่วนลดแล้ว`,
              },
              {
                label: 'Resale GMV',
                value: money(f.resaleGmvSatang),
                hint: `ขายแล้ว ${f.resaleSold} รายการ · ค่าธรรมเนียม ${money(f.resaleFeeSatang)}`,
              },
              { label: 'รายได้ค่าเช่า', value: money(f.rentalRevenueSatang) },
            ]}
          />
          <p className="text-xs text-muted">
            ค่าบริการกดแทนนับคำขอที่กดไม่สำเร็จด้วย (คืนเฉพาะค่าบัตร ไม่คืนค่าบริการ) ·
            ไม่นับออเดอร์ที่คืนเงินเต็มจำนวน
          </p>
        </Section>
      ) : (
        <Note title="รายงานฝั่งปฏิบัติการ">
          <p>
            สิทธิ์ของคุณเห็นเฉพาะตัวเลขปฏิบัติการ — รายได้ ค่าบริการ และ GMV แสดงเฉพาะ Finance และ
            Super Admin (server ไม่ส่งตัวเลขเหล่านี้มาให้)
          </p>
        </Note>
      )}

      <Section
        title="บริการกดบัตรแทน"
        sub="อัตราสำเร็จ = ได้บัตร ÷ (ได้บัตร + ไม่สำเร็จ) · งานที่ยังไม่จบไม่นับ"
      >
        <StatGrid
          items={[
            { label: 'คำขอทั้งหมด', value: b.total, tone: 'primary' },
            { label: 'ได้บัตร', value: b.secured },
            { label: 'กดไม่สำเร็จ', value: b.failed, tone: b.failed ? 'danger' : 'navy' },
            { label: 'อัตราสำเร็จรวม', value: pct(b.successRatePct) },
          ]}
        />
        {b.byListing.length === 0 ? (
          <EmptyExplain title="ยังไม่มีคำขอฝากกด">
            เมื่อมีคำขอ จะแสดงอัตราสำเร็จแยกตามงาน
          </EmptyExplain>
        ) : (
          <DataTable
            rows={b.byListing}
            rowKey={(r) => r.listingId ?? 'custom'}
            columns={[
              {
                key: 'title',
                label: 'งาน',
                render: (r) => <span className="font-semibold">{r.title}</span>,
              },
              { key: 'total', label: 'คำขอ', align: 'center', render: (r) => r.total },
              {
                key: 'ok',
                label: 'ได้ / ไม่ได้',
                align: 'center',
                wide: true,
                render: (r) => `${r.secured} / ${r.failed}`,
              },
              {
                key: 'rate',
                label: 'อัตราสำเร็จ',
                render: (r) => <RateBar pct={r.successRatePct} label={`อัตราสำเร็จ ${r.title}`} />,
              },
            ]}
          />
        )}
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <span className="text-xs font-semibold text-muted">คำขอตามสถานะ</span>
          <StatusCounts map={BOOKING_STATUS} counts={b.byStatus} empty="ยังไม่มีคำขอ" />
        </div>
      </Section>

      <Section
        title="เช่ากล้อง"
        sub="Utilization = เครื่องที่มีการจอง (ช่วง 30 วัน) ÷ เครื่องที่ใช้งานได้"
      >
        <StatGrid
          items={[
            { label: 'เครื่องที่ใช้งานได้', value: res.rental.units, tone: 'primary' },
            { label: 'ถูกจองใน 30 วัน', value: res.rental.unitsBooked30d },
            { label: 'Utilization', value: pct(res.rental.utilizationPct) },
            {
              label: 'ซ่อมบำรุง',
              value: res.rental.unitsByStatus.MAINTENANCE ?? 0,
            },
          ]}
        />
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <span className="text-xs font-semibold text-muted">การเช่าตามสถานะ</span>
          <StatusCounts
            map={RENTAL_STATUS}
            counts={res.rental.bookingsByStatus}
            empty="ยังไม่มีการจองเช่า — เมื่อลูกค้าจองเครื่องจะนับที่นี่"
          />
        </div>
      </Section>

      <Section title="ฝากขายบัตร">
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <span className="text-xs font-semibold text-muted">รายการฝากขายตามสถานะ</span>
          <StatusCounts
            map={RESALE_STATUS}
            counts={res.resale.listingsByStatus}
            empty="ยังไม่มีรายการฝากขาย"
          />
        </div>
      </Section>
    </div>
  );
}

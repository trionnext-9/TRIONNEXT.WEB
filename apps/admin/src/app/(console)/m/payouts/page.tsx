import {
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import {
  EmptyExplain,
  Note,
  PAYOUT_STATUS,
  StatusPill,
  statusOptions,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface PayoutRow {
  id: string;
  payoutNo: string;
  seller: { id: string; displayName: string };
  bank: { code: string; last4: string; verified: boolean };
  amountSatang: number;
  feeSatang: number;
  netSatang: number;
  status: string;
  batchId: string | null;
  approvedBy: string | null;
  paidBy: string | null;
  hasSlip: boolean;
  failureReason: string | null;
  createdAt: string;
}

interface BatchRow {
  id: string;
  createdBy: string | null;
  count: number;
  totalSatang: number;
  paid: number;
  exportedAt: string | null;
  createdAt: string;
}

interface PayoutsRes {
  stats: {
    total: number;
    byStatus: Record<string, number>;
    requested: number;
    outstandingSatang: number;
    paidSatang: number;
    batches: number;
  };
  data: PayoutRow[];
  batches: BatchRow[];
}

export default async function PayoutsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('payouts');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<PayoutsRes>(
    `/admin/payouts${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="อนุมัติเป็น batch" prompt="12" />
            <PendingAction label="Export ไฟล์โอน" prompt="12" variant="secondary" />
            <PendingAction label="Upload สลิป" prompt="12" variant="secondary" />
          </>
        }
      />
      <Note title="ผู้อนุมัติ ≠ ผู้โอน">
        <p>
          คำขอถอนเงินของผู้ขายต้องอนุมัติก่อน แล้วจึงโอนและแนบสลิปโดยอีกคน · เลขบัญชีแสดงเฉพาะ 4
          ตัวท้าย (เลขเต็มเข้ารหัสไว้)
        </p>
      </Note>
      <StatGrid
        items={[
          { label: 'คำขอถอนทั้งหมด', value: res.stats.total, tone: 'primary' },
          {
            label: 'รออนุมัติ',
            value: res.stats.requested,
            tone: res.stats.requested ? 'danger' : 'navy',
          },
          {
            label: 'ยอดค้างจ่าย',
            value: money(res.stats.outstandingSatang),
            hint: 'รออนุมัติ + อนุมัติแล้ว + กำลังโอน',
          },
          { label: 'โอนแล้ว', value: money(res.stats.paidSatang) },
        ]}
      />

      <Section title="คำขอถอนเงิน" sub="ล่าสุด 100 รายการ">
        <FilterTabs
          base="/m/payouts"
          param="status"
          current={status}
          options={statusOptions(PAYOUT_STATUS, res.stats.byStatus, res.stats.total, status)}
        />
        {res.data.length === 0 ? (
          <EmptyExplain title={status ? 'ไม่มีคำขอในสถานะนี้' : 'ยังไม่มีคำขอถอนเงิน'}>
            เมื่อผู้ขายบัตรฝากขายได้รับเงินเข้า Wallet และกดถอน คำขอจะแสดงที่นี่พร้อมธนาคาร (4
            ตัวท้าย) ยอด และสถานะ เพื่อรวมเป็น batch อนุมัติและโอน
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.data}
            rowKey={(p) => p.id}
            columns={[
              {
                key: 'no',
                label: 'เลขที่ / ผู้ขาย',
                render: (p) => (
                  <span className="flex flex-col">
                    <span className="font-mono text-xs font-semibold">{p.payoutNo}</span>
                    <span className="text-xs text-muted">{p.seller.displayName}</span>
                  </span>
                ),
              },
              {
                key: 'bank',
                label: 'บัญชีปลายทาง',
                wide: true,
                render: (p) => (
                  <span className="flex flex-col">
                    <span className="font-mono">
                      {p.bank.code} •••• {p.bank.last4}
                    </span>
                    <span
                      className={`text-xs ${p.bank.verified ? 'text-success' : 'text-warning'}`}
                    >
                      {p.bank.verified ? 'ชื่อตรง KYC' : 'ยังไม่ยืนยันชื่อบัญชี'}
                    </span>
                  </span>
                ),
              },
              {
                key: 'amount',
                label: 'ยอด',
                align: 'right',
                render: (p) => (
                  <span className="flex flex-col items-end">
                    <span className="tabular-nums font-semibold">{money(p.amountSatang)}</span>
                    {p.feeSatang ? (
                      <span className="text-xs text-muted">
                        ค่าธรรมเนียม {money(p.feeSatang)} · สุทธิ {money(p.netSatang)}
                      </span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'status',
                label: 'สถานะ',
                render: (p) => (
                  <span className="flex flex-col gap-1">
                    <StatusPill map={PAYOUT_STATUS} value={p.status} />
                    {p.failureReason ? (
                      <span className="text-xs text-danger">{p.failureReason}</span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'who',
                label: 'อนุมัติ / โอน',
                wide: true,
                render: (p) => (
                  <span className="text-xs">
                    {p.approvedBy ?? '–'} / {p.paidBy ?? '–'}
                    {p.hasSlip ? ' · มีสลิป' : ''}
                  </span>
                ),
              },
              { key: 'at', label: 'ขอเมื่อ', wide: true, render: (p) => dateTime(p.createdAt) },
            ]}
          />
        )}
      </Section>

      <Section title="Batch การโอน" sub="ล่าสุด 30 batch">
        {res.batches.length === 0 ? (
          <EmptyExplain title="ยังไม่มี batch">
            Finance จะรวมคำขอที่อนุมัติแล้วเป็น batch เพื่อ export ไฟล์โอนของธนาคาร แล้ว upload
            สลิปกลับ (เปิดใช้ใน Prompt 12)
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.batches}
            rowKey={(b) => b.id}
            columns={[
              {
                key: 'id',
                label: 'Batch',
                render: (b) => (
                  <span className="flex flex-col">
                    <span className="font-mono text-xs">{b.id.slice(-8)}</span>
                    <span className="text-xs text-muted">{date(b.createdAt)}</span>
                  </span>
                ),
              },
              {
                key: 'count',
                label: 'รายการ (โอนแล้ว)',
                align: 'center',
                render: (b) => `${b.count} (${b.paid})`,
              },
              {
                key: 'total',
                label: 'ยอดรวม',
                align: 'right',
                render: (b) => <span className="tabular-nums">{money(b.totalSatang)}</span>,
              },
              { key: 'by', label: 'สร้างโดย', wide: true, render: (b) => b.createdBy ?? '–' },
              {
                key: 'export',
                label: 'Export เมื่อ',
                wide: true,
                render: (b) => dateTime(b.exportedAt),
              },
            ]}
          />
        )}
      </Section>
    </div>
  );
}

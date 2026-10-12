import Link from 'next/link';

import {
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
  EmptyExplain,
  Note,
  ORDER_TYPE,
  REFUND_STATUS,
  StatusPill,
  statusOptions,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface RefundRow {
  id: string;
  order: { id: string; orderNo: string; type: string };
  customer: string;
  channel: string;
  amountSatang: number;
  reason: string;
  status: string;
  requestedByType: string;
  maker: string | null;
  checker: string | null;
  makerIsChecker: boolean;
  createdAt: string;
  updatedAt: string;
}

interface RefundsRes {
  access: { canCreate: boolean; canApprove: boolean };
  stats: {
    total: number;
    byStatus: Record<string, number>;
    awaitingApproval: number;
    pendingSatang: number;
    refundedSatang: number;
  };
  data: RefundRow[];
}

const REQUESTER: Record<string, string> = {
  USER: 'ลูกค้า',
  ADMIN: 'ทีมงาน',
  SYSTEM: 'ระบบ',
};

export default async function RefundsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('refunds');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<RefundsRes>(
    `/admin/refunds${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );
  const { canCreate, canApprove } = res.access;

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            {canCreate ? <PendingAction label="สร้างคำขอคืนเงิน" prompt="08" /> : null}
            {canApprove ? (
              <PendingAction label="อนุมัติคืนเงิน" prompt="12" variant="secondary" />
            ) : null}
          </>
        }
      />
      <Note tone="warning" title="ผู้สร้าง ≠ ผู้อนุมัติ (Maker–Checker)">
        <p>
          ทีม Ops / Support / Finance สร้างคำขอคืนเงินได้ (maker) แต่อนุมัติได้เฉพาะ Finance
          (checker) — และอนุมัติคำขอที่ตัวเองสร้างไม่ได้ รวมถึง Super Admin
        </p>
        <p>
          กดไม่สำเร็จ: คืนค่าบัตรเต็มจำนวน แต่ไม่คืนค่าบริการ · งานถูกยกเลิกก่อนได้บัตร
          หรือลูกค้ายกเลิกก่อนปิดรับคำขอ: คืนเต็มจำนวนรวมค่าบริการ
        </p>
      </Note>
      <StatGrid
        items={[
          { label: 'คำขอคืนเงินทั้งหมด', value: res.stats.total, tone: 'primary' },
          {
            label: 'รออนุมัติ',
            value: res.stats.awaitingApproval,
            tone: res.stats.awaitingApproval ? 'danger' : 'navy',
          },
          {
            label: 'ยอดที่กำลังดำเนินการ',
            value: money(res.stats.pendingSatang),
            hint: 'รออนุมัติ + อนุมัติแล้ว + กำลังคืน',
          },
          { label: 'คืนสำเร็จแล้ว', value: money(res.stats.refundedSatang) },
        ]}
      />
      <Section title="รายการคืนเงิน" sub="ล่าสุด 100 รายการ">
        <FilterTabs
          base="/m/refunds"
          param="status"
          current={status}
          options={statusOptions(REFUND_STATUS, res.stats.byStatus, res.stats.total, status)}
        />
        {res.data.length === 0 ? (
          <EmptyExplain title={status ? 'ไม่มีคำขอในสถานะนี้' : 'ยังไม่มีคำขอคืนเงิน'}>
            คำขอคืนเงินจะเกิดเมื่อกดบัตรไม่สำเร็จ (คืนค่าบัตร), ลูกค้ายกเลิก/งานยกเลิก, คืนมัดจำเช่า
            หรือข้อพิพาทฝากขาย — แต่ละรายการจะแสดงผู้สร้างและผู้อนุมัติแยกกัน
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.data}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'order',
                label: 'ออเดอร์',
                render: (r) => (
                  <Link href={`/m/orders/${r.order.id}`} className="flex flex-col hover:underline">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {r.order.orderNo}
                    </span>
                    <span className="text-xs text-muted">
                      {r.customer} · {ORDER_TYPE[r.order.type] ?? r.order.type}
                    </span>
                  </Link>
                ),
              },
              {
                key: 'amount',
                label: 'ยอดคืน',
                align: 'right',
                render: (r) => (
                  <span className="flex flex-col items-end">
                    <span className="tabular-nums font-semibold">{money(r.amountSatang)}</span>
                    <span className="text-xs text-muted">
                      {r.channel === 'WALLET' ? 'เข้า Wallet' : r.channel}
                    </span>
                  </span>
                ),
              },
              { key: 'reason', label: 'เหตุผล', wide: true, render: (r) => r.reason },
              {
                key: 'status',
                label: 'สถานะ',
                render: (r) => <StatusPill map={REFUND_STATUS} value={r.status} />,
              },
              {
                key: 'maker',
                label: 'ผู้สร้าง (maker)',
                wide: true,
                render: (r) => (
                  <span className="flex flex-col">
                    <span>{r.maker ?? REQUESTER[r.requestedByType] ?? r.requestedByType}</span>
                    <span className="text-xs text-muted">{dateTime(r.createdAt)}</span>
                  </span>
                ),
              },
              {
                key: 'checker',
                label: 'ผู้อนุมัติ (checker)',
                wide: true,
                render: (r) =>
                  r.makerIsChecker ? (
                    <Pill tone="danger">ผิดกฎ: ผู้สร้าง = ผู้อนุมัติ</Pill>
                  ) : (
                    (r.checker ?? <span className="text-muted">ยังไม่อนุมัติ</span>)
                  ),
              },
            ]}
          />
        )}
      </Section>
    </div>
  );
}

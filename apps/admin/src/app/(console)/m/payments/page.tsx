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
  EVENT_PROCESSING,
  PAYMENT_STATUS,
  StatusPill,
  statusOptions,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface PaymentRow {
  id: string;
  order: { id: string; orderNo: string };
  customer: string;
  provider: string;
  method: string;
  chargeRef: string | null;
  amountSatang: number;
  status: string;
  failureCode: string | null;
  paidAt: string | null;
  createdAt: string;
}

interface EventRow {
  id: string;
  provider: string;
  eventRef: string | null;
  type: string;
  amountSatang: number | null;
  chargeStatus: string | null;
  order: { id: string; orderNo: string } | null;
  signatureValid: boolean;
  processing: 'PROCESSED' | 'PENDING' | 'ERROR';
  error: string | null;
  processedAt: string | null;
  receivedAt: string;
}

interface PaymentsRes {
  stats: {
    total: number;
    byStatus: Record<string, number>;
    succeededSatang: number;
    failed: number;
    events: number;
    eventErrors: number;
  };
  data: PaymentRow[];
  events: EventRow[];
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('payments');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<PaymentsRes>(
    `/admin/payments${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={<PendingAction label="Retry ประมวลผล webhook" prompt="07" variant="secondary" />}
      />
      <StatGrid
        items={[
          { label: 'รายการชำระทั้งหมด', value: res.stats.total, tone: 'primary' },
          { label: 'ชำระสำเร็จ', value: money(res.stats.succeededSatang) },
          {
            label: 'ชำระไม่สำเร็จ',
            value: res.stats.failed,
            tone: res.stats.failed ? 'danger' : 'navy',
          },
          {
            label: 'Webhook events',
            value: res.stats.events,
            hint: res.stats.eventErrors
              ? `ผิดพลาด/ลายเซ็นไม่ถูกต้อง ${res.stats.eventErrors}`
              : 'ไม่มีรายการผิดพลาด',
            tone: res.stats.eventErrors ? 'danger' : 'navy',
          },
        ]}
      />

      <Section
        title="รายการชำระเงิน"
        sub="ล่าสุด 100 รายการ · ไม่แสดงข้อมูลบัตร · เลขอ้างอิง gateway แสดงเฉพาะท้าย 6 ตัว"
      >
        <FilterTabs
          base="/m/payments"
          param="status"
          current={status}
          options={statusOptions(PAYMENT_STATUS, res.stats.byStatus, res.stats.total, status)}
        />
        {res.data.length === 0 ? (
          <EmptyExplain title={status ? 'ไม่มีรายการในสถานะนี้' : 'ยังไม่มีรายการชำระเงิน'}>
            เมื่อเชื่อม payment gateway แล้ว (Prompt 07) ทุกครั้งที่ลูกค้าชำระ — บัตร, PromptPay,
            mobile banking — จะแสดงที่นี่พร้อมช่องทาง ยอด สถานะ และออเดอร์ที่เกี่ยวข้อง
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.data}
            rowKey={(p) => p.id}
            columns={[
              {
                key: 'order',
                label: 'ออเดอร์',
                render: (p) => (
                  <Link href={`/m/orders/${p.order.id}`} className="flex flex-col hover:underline">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {p.order.orderNo}
                    </span>
                    <span className="text-xs text-muted">{p.customer}</span>
                  </Link>
                ),
              },
              {
                key: 'provider',
                label: 'ช่องทาง',
                wide: true,
                render: (p) => (
                  <span className="flex flex-col">
                    <span>
                      {p.provider} · {p.method}
                    </span>
                    <span className="font-mono text-xs text-muted">{p.chargeRef ?? '–'}</span>
                  </span>
                ),
              },
              {
                key: 'status',
                label: 'สถานะ',
                render: (p) => (
                  <span className="flex flex-col gap-1">
                    <StatusPill map={PAYMENT_STATUS} value={p.status} />
                    {p.failureCode ? (
                      <span className="text-xs text-danger">{p.failureCode}</span>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'amount',
                label: 'ยอด',
                align: 'right',
                render: (p) => (
                  <span className="tabular-nums font-semibold">{money(p.amountSatang)}</span>
                ),
              },
              {
                key: 'at',
                label: 'สร้าง / ชำระเมื่อ',
                wide: true,
                render: (p) => (
                  <span className="flex flex-col text-xs">
                    <span>{dateTime(p.createdAt)}</span>
                    <span className="text-muted">{dateTime(p.paidAt)}</span>
                  </span>
                ),
              },
            ]}
          />
        )}
      </Section>

      <Section
        title="Raw webhook events"
        sub="ล่าสุด 50 รายการ · แสดงเฉพาะประเภท ยอด และสถานะที่อ่านจาก payload — ไม่แสดง payload ดิบ (อาจมีข้อมูลบัตร)"
      >
        {res.events.length === 0 ? (
          <EmptyExplain title="ยังไม่มี webhook จาก gateway">
            เมื่อ gateway ส่ง webhook มา ระบบจะตรวจลายเซ็น บันทึกลง PaymentEvent และประมวลผลแบบ
            idempotent — รายการที่ลายเซ็นไม่ถูกต้องหรือประมวลผลผิดพลาดจะแสดงเป็นสีแดง และสั่ง retry
            ได้เมื่อเปิดใช้ใน Prompt 07
          </EmptyExplain>
        ) : (
          <DataTable
            rows={res.events}
            rowKey={(e) => e.id}
            columns={[
              {
                key: 'type',
                label: 'ประเภท event',
                render: (e) => (
                  <span className="flex flex-col">
                    <span className="font-mono text-xs font-semibold">{e.type}</span>
                    <span className="text-xs text-muted">
                      {e.provider} · {e.eventRef ?? '–'}
                    </span>
                  </span>
                ),
              },
              {
                key: 'amount',
                label: 'ยอด',
                align: 'right',
                render: (e) => <span className="tabular-nums">{money(e.amountSatang)}</span>,
              },
              {
                key: 'charge',
                label: 'สถานะ charge',
                wide: true,
                render: (e) => (
                  <span className="flex flex-col">
                    <span>{e.chargeStatus ?? '–'}</span>
                    {e.order ? (
                      <Link
                        href={`/m/orders/${e.order.id}`}
                        className="font-mono text-xs text-primary hover:underline"
                      >
                        {e.order.orderNo}
                      </Link>
                    ) : null}
                  </span>
                ),
              },
              {
                key: 'proc',
                label: 'ประมวลผล',
                render: (e) => (
                  <span className="flex flex-col gap-1">
                    <StatusPill map={EVENT_PROCESSING} value={e.processing} />
                    {!e.signatureValid ? <Pill tone="danger">ลายเซ็นไม่ถูกต้อง</Pill> : null}
                    {e.error ? <span className="text-xs text-danger">{e.error}</span> : null}
                  </span>
                ),
              },
              {
                key: 'at',
                label: 'รับเมื่อ',
                wide: true,
                render: (e) => dateTime(e.receivedAt),
              },
            ]}
          />
        )}
      </Section>
    </div>
  );
}

import Link from 'next/link';

import {
  type Column,
  DataTable,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { ORDER_STATUS, ORDER_TYPE, StatusPill, statusOptions } from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface OrderRow {
  id: string;
  orderNo: string;
  type: string;
  purpose: string;
  status: string;
  customer: { id: string; displayName: string; email: string | null };
  itemCount: number;
  firstItem: string | null;
  requestNo: string | null;
  paymentCount: number;
  totalSatang: number;
  paidAt: string | null;
  createdAt: string;
}

interface OrdersRes {
  stats: {
    total: number;
    byStatus: Record<string, number>;
    paidCount: number;
    paidTotalSatang: number;
    pendingPayment: number;
    refundRequested: number;
  };
  data: OrderRow[];
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const ctx = await moduleContext('orders');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '', q = '' } = await searchParams;
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  if (q) qs.set('q', q);
  const res = await adminApi<OrdersRes>(`/admin/orders${qs.size ? `?${qs}` : ''}`);

  const columns: Column<OrderRow>[] = [
    {
      key: 'no',
      label: 'เลขที่ออเดอร์',
      render: (o) => (
        <Link href={`/m/orders/${o.id}`} className="flex flex-col hover:underline">
          <span className="font-mono text-xs font-semibold text-primary">{o.orderNo}</span>
          <span className="text-xs text-muted md:hidden">{o.customer.displayName}</span>
        </Link>
      ),
    },
    {
      key: 'customer',
      label: 'ลูกค้า',
      wide: true,
      render: (o) => (
        <span className="flex flex-col">
          <span className="font-semibold">{o.customer.displayName}</span>
          <span className="text-xs text-muted">{o.customer.email ?? '–'}</span>
        </span>
      ),
    },
    {
      key: 'type',
      label: 'ประเภท / รายการ',
      wide: true,
      render: (o) => (
        <span className="flex flex-col">
          <span>{ORDER_TYPE[o.type] ?? o.type}</span>
          <span className="text-xs text-muted">
            {o.firstItem
              ? `${o.firstItem}${o.itemCount > 1 ? ` +${o.itemCount - 1}` : ''}`
              : o.requestNo
                ? `คำขอ ${o.requestNo}`
                : `${o.itemCount} รายการ`}
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (o) => <StatusPill map={ORDER_STATUS} value={o.status} />,
    },
    {
      key: 'total',
      label: 'ยอดรวม',
      align: 'right',
      render: (o) => <span className="tabular-nums font-semibold">{money(o.totalSatang)}</span>,
    },
    { key: 'paid', label: 'ชำระเมื่อ', wide: true, render: (o) => dateTime(o.paidAt) },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          { label: 'ออเดอร์ทั้งหมด', value: res.stats.total, tone: 'primary' },
          {
            label: 'รับชำระแล้ว',
            value: money(res.stats.paidTotalSatang),
            hint: `${res.stats.paidCount} ออเดอร์ (รวมที่คืนเงินภายหลัง)`,
          },
          { label: 'รอชำระ', value: res.stats.pendingPayment },
          {
            label: 'ขอคืนเงิน',
            value: res.stats.refundRequested,
            tone: res.stats.refundRequested ? 'danger' : 'navy',
          },
        ]}
      />
      <Section
        title="รายการออเดอร์"
        sub="แสดงล่าสุด 100 รายการ · คลิกเลขที่ออเดอร์เพื่อดูรายการ การชำระ การคืนเงิน และ timeline"
      >
        <form className="flex max-w-md gap-2">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <label htmlFor="q" className="sr-only">
            ค้นหาออเดอร์
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="เลขที่ออเดอร์ ชื่อ หรืออีเมลลูกค้า"
            className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm focus-visible:outline-2 focus-visible:outline-primary"
          />
          <button
            type="submit"
            className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
          >
            ค้นหา
          </button>
        </form>
        <FilterTabs
          base="/m/orders"
          param="status"
          current={status}
          options={statusOptions(ORDER_STATUS, res.stats.byStatus, res.stats.total, status)}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(o) => o.id}
          empty={
            q || status
              ? 'ไม่พบออเดอร์ตามเงื่อนไขนี้'
              : 'ยังไม่มีออเดอร์ — ออเดอร์จะเกิดเมื่อลูกค้าชำระค่าฝากกด เช่ากล้อง หรือซื้อบัตรฝากขาย'
          }
        />
      </Section>
    </div>
  );
}

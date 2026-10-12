import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can } from '@trionnext/shared';

import {
  DataTable,
  DetailList,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Section,
} from '@/components/admin-ui';
import {
  ORDER_PURPOSE,
  ORDER_STATUS,
  ORDER_TYPE,
  PAYMENT_STATUS,
  REFUND_STATUS,
  StatusPill,
} from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface OrderDetail {
  id: string;
  orderNo: string;
  type: string;
  purpose: string;
  status: string;
  customer: { id: string; displayName: string; email: string | null };
  subtotalSatang: number;
  feeSatang: number;
  discountSatang: number;
  depositSatang: number;
  shippingSatang: number;
  walletUsedSatang: number;
  totalSatang: number;
  couponCode: string | null;
  holdExpiresAt: string;
  paidAt: string | null;
  createdAt: string;
  request: { id: string; requestNo: string; status: string } | null;
  rental: { id: string; bookingNo: string; status: string } | null;
  resale: { id: string; status: string } | null;
  items: {
    id: string;
    kind: string;
    description: string;
    quantity: number;
    unitPriceSatang: number;
    feeSatang: number;
    totalSatang: number;
  }[];
  payments: {
    id: string;
    provider: string;
    method: string;
    chargeRef: string | null;
    amountSatang: number;
    status: string;
    failureCode: string | null;
    paidAt: string | null;
    createdAt: string;
  }[];
  refunds: {
    id: string;
    amountSatang: number;
    reason: string;
    status: string;
    toWallet: boolean;
    requestedByType: string;
    maker: string | null;
    checker: string | null;
    createdAt: string;
  }[];
  timeline: { at: string; kind: string; label: string; detail?: string }[];
}

const DOT: Record<string, string> = {
  ORDER: 'bg-navy',
  PAID: 'bg-primary',
  PAYMENT: 'bg-primary',
  REFUND: 'bg-marquee',
  AUDIT: 'bg-muted',
};

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('orders');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const o = await adminApi<OrderDetail>(`/admin/orders/${encodeURIComponent(id)}`).catch((err) => {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  });
  const canRefund = can(ctx.roles, 'refundCreate');

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <Link href="/m/orders" className="w-fit text-sm font-semibold text-primary hover:underline">
        ← ออเดอร์ทั้งหมด
      </Link>
      <ModuleHeader
        ctx={ctx}
        actions={
          canRefund ? (
            <PendingAction label="สร้างคำขอคืนเงิน" prompt="08" variant="secondary" />
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-mono text-xl font-bold">{o.orderNo}</h2>
        <StatusPill map={ORDER_STATUS} value={o.status} />
      </div>

      <DetailList
        items={[
          {
            label: 'ลูกค้า',
            value: (
              <span className="flex flex-col">
                <span className="font-semibold">{o.customer.displayName}</span>
                <span className="text-xs text-muted">{o.customer.email ?? '–'}</span>
              </span>
            ),
          },
          {
            label: 'ประเภท',
            value: `${ORDER_TYPE[o.type] ?? o.type} · ${ORDER_PURPOSE[o.purpose] ?? o.purpose}`,
          },
          {
            label: 'อ้างอิง',
            value: o.request
              ? `คำขอฝากกด ${o.request.requestNo}`
              : o.rental
                ? `การเช่า ${o.rental.bookingNo}`
                : o.resale
                  ? 'บัตรฝากขาย'
                  : '–',
          },
          { label: 'คูปอง', value: o.couponCode ?? '–' },
          { label: 'สร้างเมื่อ', value: dateTime(o.createdAt) },
          { label: 'ชำระเมื่อ', value: dateTime(o.paidAt) },
          { label: 'หมดเวลาชำระ', value: dateTime(o.holdExpiresAt) },
        ]}
      />

      <Section title="สรุปยอด" sub="ยอดทั้งหมดคำนวณที่ server (หน่วยสตางค์) แสดงเป็นบาท">
        <dl className="grid gap-2 rounded-2xl border border-line bg-surface p-5 text-sm">
          {[
            ['ยอดสินค้า/ค่าบัตร', o.subtotalSatang],
            ['ค่าบริการ', o.feeSatang],
            ['มัดจำ (คืนได้)', o.depositSatang],
            ['ค่าจัดส่ง', o.shippingSatang],
            ['ส่วนลด', -o.discountSatang],
            ['ใช้ Wallet', -o.walletUsedSatang],
          ]
            .filter(([, v]) => v !== 0)
            .map(([label, v]) => (
              <div key={label as string} className="flex justify-between gap-4">
                <dt className="text-muted">{label}</dt>
                <dd className="tabular-nums">{money(v as number)}</dd>
              </div>
            ))}
          <div className="flex justify-between gap-4 border-t border-line pt-2 font-semibold">
            <dt>ยอดรวม</dt>
            <dd className="tabular-nums">{money(o.totalSatang)}</dd>
          </div>
        </dl>
      </Section>

      <Section title="รายการในออเดอร์">
        <DataTable
          rows={o.items}
          rowKey={(i) => i.id}
          empty="ออเดอร์นี้ไม่มีรายการย่อย (ยอดอยู่ในสรุปยอดด้านบน)"
          columns={[
            { key: 'desc', label: 'รายการ', render: (i) => i.description },
            { key: 'qty', label: 'จำนวน', align: 'center', render: (i) => i.quantity },
            {
              key: 'unit',
              label: 'ราคาต่อหน่วย',
              align: 'right',
              wide: true,
              render: (i) => <span className="tabular-nums">{money(i.unitPriceSatang)}</span>,
            },
            {
              key: 'total',
              label: 'รวม',
              align: 'right',
              render: (i) => <span className="tabular-nums">{money(i.totalSatang)}</span>,
            },
          ]}
        />
      </Section>

      <Section title="การชำระเงิน" sub="ไม่แสดงข้อมูลบัตร · เลขอ้างอิง gateway แสดงเฉพาะท้าย 6 ตัว">
        <DataTable
          rows={o.payments}
          rowKey={(p) => p.id}
          empty="ยังไม่มีรายการชำระผ่าน gateway (เช่น ชำระด้วย Wallet ทั้งหมด หรือข้อมูลตัวอย่าง)"
          columns={[
            {
              key: 'provider',
              label: 'ช่องทาง',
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
              render: (p) => <span className="tabular-nums">{money(p.amountSatang)}</span>,
            },
            { key: 'at', label: 'ชำระเมื่อ', wide: true, render: (p) => dateTime(p.paidAt) },
          ]}
        />
      </Section>

      <Section title="การคืนเงิน" sub="ผู้สร้างคำขอ (maker) ≠ ผู้อนุมัติ (checker)">
        <DataTable
          rows={o.refunds}
          rowKey={(r) => r.id}
          empty="ยังไม่มีการคืนเงินของออเดอร์นี้"
          columns={[
            {
              key: 'amount',
              label: 'ยอด',
              render: (r) => (
                <span className="flex flex-col">
                  <span className="tabular-nums font-semibold">{money(r.amountSatang)}</span>
                  <span className="text-xs text-muted">
                    {r.toWallet ? 'คืนเข้า Wallet' : 'คืนช่องทางเดิม'}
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
              key: 'mc',
              label: 'ผู้สร้าง / ผู้อนุมัติ',
              wide: true,
              render: (r) => `${r.maker ?? r.requestedByType} / ${r.checker ?? '–'}`,
            },
          ]}
        />
      </Section>

      <Section title="Timeline" sub="เหตุการณ์ที่บันทึกจริงของออเดอร์นี้ (เวลาไทย)">
        <ol className="flex flex-col gap-0 rounded-2xl border border-line bg-surface p-5">
          {o.timeline.map((t, i) => (
            <li key={`${t.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
              <span
                aria-hidden
                className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[t.kind] ?? 'bg-muted'}`}
              />
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">{t.label}</span>
                <span className="text-xs text-muted">
                  {dateTime(t.at)}
                  {t.detail ? ` · ${t.detail}` : ''}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

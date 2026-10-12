import {
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { Note } from '@/components/finance-ui';
import { adminApi } from '@/lib/admin-api';
import { money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface DayRow {
  date: string;
  orders: number;
  ordersPaidSatang: number;
  feeSatang: number;
  payments: number;
  paymentsSatang: number;
  refundsSatang: number;
  ledgerGatewaySatang: number;
  diffSatang: number;
  matched: boolean;
}

interface ReconRes {
  range: { from: string; to: string; days: number; timezone: string };
  settlementImports: number;
  totals: {
    orders: number;
    ordersPaidSatang: number;
    paymentsSatang: number;
    refundsSatang: number;
    ledgerGatewaySatang: number;
    feeSatang: number;
    mismatchDays: number;
  };
  data: DayRow[];
}

/** วันที่ YYYY-MM-DD (วันตามเวลาไทยจาก API) → ข้อความไทย — ใช้ UTC เพื่อไม่ให้เลื่อนวัน */
const dayLabel = (d: string) =>
  new Intl.DateTimeFormat('th-TH', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${d}T00:00:00Z`));

const num = (v: number) => <span className="tabular-nums">{v ? money(v) : '–'}</span>;

export default async function ReconciliationPage() {
  const ctx = await moduleContext('reconciliation');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<ReconRes>('/admin/reconciliation');
  const t = res.totals;

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="นำเข้า settlement report" prompt="12" />
            <PendingAction label="ปิดยอดรายวัน" prompt="12" variant="secondary" />
          </>
        }
      />
      <Note title="ที่มาของตัวเลข">
        <p>
          สรุปรายวันตามเวลาไทย {res.range.days} วันล่าสุด คำนวณจากข้อมูลในระบบ: ยอดออเดอร์ที่ชำระ
          (ส่วนที่จ่ายผ่าน gateway = ยอดรวม − Wallet) เทียบกับ payment ที่สำเร็จ และเงินเข้าตาม
          ledger (GATEWAY_CLEARING)
        </p>
        <p>
          การนำเข้า settlement report จาก gateway เพื่อเทียบรายการต่อรายการยังไม่เปิด (Prompt 12) —
          นำเข้าแล้ว {res.settlementImports} ไฟล์
        </p>
      </Note>
      <StatGrid
        items={[
          {
            label: 'ออเดอร์ที่ชำระ (ช่วงนี้)',
            value: money(t.ordersPaidSatang),
            hint: `${t.orders} ออเดอร์ · ค่าบริการ ${money(t.feeSatang)}`,
            tone: 'primary',
          },
          { label: 'Payment สำเร็จ', value: money(t.paymentsSatang) },
          { label: 'คืนเงินสำเร็จ', value: money(t.refundsSatang) },
          {
            label: 'วันที่ยอดไม่ตรง',
            value: `${t.mismatchDays} / ${res.range.days}`,
            hint: t.mismatchDays ? 'ต้องตรวจสอบ' : 'ตรงทุกวัน',
            tone: t.mismatchDays ? 'danger' : 'navy',
          },
        ]}
      />
      <Section
        title="สรุปรายวัน"
        sub={`${dayLabel(res.range.from)} – ${dayLabel(res.range.to)} · “ต่าง” = ยอดออเดอร์ที่ชำระ − payment สำเร็จ`}
      >
        <DataTable
          rows={res.data}
          rowKey={(d) => d.date}
          columns={[
            {
              key: 'date',
              label: 'วันที่',
              render: (d) => (
                <span className="flex flex-col">
                  <span className="whitespace-nowrap font-semibold">{dayLabel(d.date)}</span>
                  <span className="text-xs text-muted">{d.orders} ออเดอร์</span>
                </span>
              ),
            },
            {
              key: 'orders',
              label: 'ยอดออเดอร์',
              align: 'right',
              render: (d) => num(d.ordersPaidSatang),
            },
            {
              key: 'payments',
              label: 'Payment สำเร็จ',
              align: 'right',
              wide: true,
              render: (d) => num(d.paymentsSatang),
            },
            {
              key: 'ledger',
              label: 'Ledger (gateway)',
              align: 'right',
              wide: true,
              render: (d) => num(d.ledgerGatewaySatang),
            },
            {
              key: 'refunds',
              label: 'คืนเงิน',
              align: 'right',
              wide: true,
              render: (d) => num(d.refundsSatang),
            },
            {
              key: 'diff',
              label: 'ต่าง',
              align: 'right',
              render: (d) =>
                d.matched ? (
                  <Pill tone="success">ตรง</Pill>
                ) : (
                  <span className="flex flex-col items-end gap-1">
                    <Pill tone="danger">ไม่ตรง</Pill>
                    <span className="text-xs tabular-nums text-danger">{money(d.diffSatang)}</span>
                  </span>
                ),
            },
          ]}
        />
        {t.mismatchDays ? (
          <p className="text-xs text-muted">
            ยอดไม่ตรงในข้อมูลตัวอย่างเกิดจากออเดอร์ที่ seed เป็น “ชำระแล้ว” โดยไม่มีรายการ payment
            จาก gateway — ในระบบจริงทุกออเดอร์ที่ชำระผ่าน gateway ต้องมี payment ที่สำเร็จคู่กัน
          </p>
        ) : null}
      </Section>
    </div>
  );
}

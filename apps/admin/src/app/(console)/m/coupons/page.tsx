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
import { ORDER_TYPE, Period, ScheduleTag } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface CouponRow {
  id: string;
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  maxDiscountSatang: number | null;
  minSpendSatang: number;
  appliesTo: string[];
  listingCount: number;
  totalLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  redemptions: number;
  collected: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  isPublic: boolean;
  state: string;
}

interface PromotionRow {
  id: string;
  title: string;
  couponCode: string | null;
  linkUrl: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  sortOrder: number;
  state: string;
}

interface CouponsRes {
  stats: {
    total: number;
    live: number;
    upcoming: number;
    expired: number;
    inactive: number;
    exhausted: number;
    redemptions: number;
    collected: number;
  };
  data: CouponRow[];
  promotions: PromotionRow[];
}

const STATES = ['LIVE', 'UPCOMING', 'EXHAUSTED', 'EXPIRED', 'INACTIVE'] as const;

function discount(c: CouponRow) {
  if (c.type === 'FIXED') return `ลด ${money(c.value)}`;
  return `ลด ${c.value}%${c.maxDiscountSatang != null ? ` (สูงสุด ${money(c.maxDiscountSatang)})` : ''}`;
}

export default async function CouponsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('coupons');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const valid = (STATES as readonly string[]).includes(status) ? status : '';
  const res = await adminApi<CouponsRes>(
    `/admin/coupons${valid ? `?status=${encodeURIComponent(valid)}` : ''}`,
  );
  const s = res.stats;

  const columns: Column<CouponRow>[] = [
    {
      key: 'code',
      label: 'โค้ด',
      render: (c) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-sm font-bold">{c.code}</span>
          <span className="text-xs text-muted">
            {c.isPublic ? 'แสดงสาธารณะ' : 'ซ่อน (แจกเฉพาะ)'}
          </span>
        </span>
      ),
    },
    {
      key: 'discount',
      label: 'ส่วนลด',
      render: (c) => (
        <span className="flex flex-col gap-0.5">
          <span className="font-semibold">{discount(c)}</span>
          <span className="text-xs text-muted">
            {c.type === 'PERCENT' ? 'เปอร์เซ็นต์' : 'จำนวนเงิน'}
          </span>
        </span>
      ),
    },
    {
      key: 'applies',
      label: 'ใช้กับ',
      wide: true,
      render: (c) => (
        <span className="flex flex-wrap gap-1">
          {c.appliesTo.map((t) => (
            <Pill key={t} tone="primary">
              {ORDER_TYPE[t] ?? t}
            </Pill>
          ))}
          {c.listingCount > 0 ? <Pill>{`เฉพาะ ${c.listingCount} งาน`}</Pill> : null}
        </span>
      ),
    },
    {
      key: 'min',
      label: 'ขั้นต่ำ',
      align: 'right',
      wide: true,
      render: (c) => (
        <span className="tabular-nums">{c.minSpendSatang ? money(c.minSpendSatang) : 'ไม่มี'}</span>
      ),
    },
    {
      key: 'usage',
      label: 'ใช้แล้ว / จำกัด',
      align: 'center',
      render: (c) => (
        <span className="tabular-nums">
          {c.usedCount} / {c.totalLimit ?? '∞'}
        </span>
      ),
    },
    {
      key: 'perUser',
      label: 'ต่อผู้ใช้',
      align: 'center',
      wide: true,
      render: (c) => <span className="tabular-nums">{c.perUserLimit} ครั้ง</span>,
    },
    {
      key: 'period',
      label: 'ช่วงเวลา',
      wide: true,
      render: (c) => <Period from={c.startsAt} to={c.endsAt} />,
    },
    {
      key: 'state',
      label: 'สถานะ',
      render: (c) => <ScheduleTag state={c.state} live="ใช้งานได้" />,
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="สร้างคูปอง" prompt="05" />
            <PendingAction label="แก้ไข / ปิดคูปอง" prompt="05" variant="secondary" />
          </>
        }
      />
      <StatGrid
        items={[
          { label: 'คูปองทั้งหมด', value: s.total, tone: 'primary' },
          { label: 'ใช้งานได้ตอนนี้', value: s.live, hint: `ตั้งเวลาไว้ ${s.upcoming}` },
          {
            label: 'ถูกใช้แล้ว (ออเดอร์ชำระแล้ว)',
            value: s.redemptions,
            hint: 'นับเมื่อออเดอร์ PAID',
          },
          { label: 'ผู้ใช้เก็บคูปอง', value: s.collected },
        ]}
      />
      <Section
        title="คูปอง"
        sub="ส่วนลดบริการกดแทนลดเฉพาะค่าบริการ (ไม่ลดค่าบัตร) · 1 ออเดอร์ใช้ได้ 1 คูปอง · ยอดเงินแสดงเป็นบาท"
      >
        <FilterTabs
          base="/m/coupons"
          param="status"
          current={valid}
          options={[
            { value: '', label: 'ทั้งหมด', count: s.total },
            { value: 'LIVE', label: 'ใช้งานได้', count: s.live },
            { value: 'UPCOMING', label: 'ตั้งเวลาไว้', count: s.upcoming },
            { value: 'EXHAUSTED', label: 'ใช้ครบแล้ว', count: s.exhausted },
            { value: 'EXPIRED', label: 'หมดเวลา', count: s.expired },
            { value: 'INACTIVE', label: 'ปิดอยู่', count: s.inactive },
          ]}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(c) => c.id}
          empty={valid ? 'ไม่มีคูปองในสถานะนี้' : 'ยังไม่มีคูปอง — สร้างคูปองได้ใน Prompt 05'}
        />
      </Section>
      <Section
        title="โปรโมชั่น"
        sub="การ์ดโปรโมชั่นที่แสดงหน้าเว็บ (ผูกกับคูปองได้)"
        actions={<PendingAction label="สร้างโปรโมชั่น" prompt="05" variant="secondary" />}
      >
        <DataTable
          rows={res.promotions}
          rowKey={(p) => p.id}
          empty="ยังไม่มีโปรโมชั่น"
          columns={[
            {
              key: 'title',
              label: 'โปรโมชั่น',
              render: (p) => (
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{p.title}</span>
                  {p.linkUrl ? (
                    <span className="break-all font-mono text-xs text-muted">{p.linkUrl}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'coupon',
              label: 'คูปอง',
              render: (p) =>
                p.couponCode ? (
                  <span className="font-mono text-xs font-bold">{p.couponCode}</span>
                ) : (
                  '–'
                ),
            },
            {
              key: 'period',
              label: 'ช่วงเวลา',
              wide: true,
              render: (p) => <Period from={p.startsAt} to={p.endsAt} />,
            },
            { key: 'state', label: 'สถานะ', render: (p) => <ScheduleTag state={p.state} /> },
          ]}
        />
      </Section>
    </div>
  );
}

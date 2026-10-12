import Link from 'next/link';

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
  KYC_STATUS,
  PriceVsFace,
  RESALE_STATUS,
  type ResaleRow,
  seatText,
  SourceBadge,
  StatusPill,
  statusOptions,
} from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

export default async function ResaleListingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('resale-listings');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<{
    stats: {
      byStatus: Record<string, number>;
      verified: number;
      external: number;
      defaultCapPct: number;
    };
    data: ResaleRow[];
  }>(`/admin/resale-listings${status ? `?status=${encodeURIComponent(status)}` : ''}`);
  const s = res.stats.byStatus;

  const columns: Column<ResaleRow>[] = [
    {
      key: 'event',
      label: 'งาน / รอบ',
      render: (r) => (
        <span className="flex flex-col">
          <span className="font-semibold">{r.event.title}</span>
          <span className="text-xs text-muted">
            {r.showtime.label ? `${r.showtime.label} · ` : ''}
            {dateTime(r.showtime.startsAt)}
          </span>
        </span>
      ),
    },
    {
      key: 'seat',
      label: 'โซน / ที่นั่ง',
      wide: true,
      render: (r) => <span className="text-xs">{seatText(r)}</span>,
    },
    {
      key: 'price',
      label: 'ราคาขาย',
      align: 'right',
      render: (r) => (
        <span className="flex flex-col tabular-nums">
          <span className="font-semibold">{money(r.askPriceSatang)}</span>
          <span className="text-xs text-muted">หน้าบัตร {money(r.faceValueSatang)}</span>
        </span>
      ),
    },
    {
      key: 'pct',
      label: '% หน้าบัตร',
      align: 'center',
      wide: true,
      render: (r) => <PriceVsFace pricePct={r.pricePct} capPct={r.capPct} overCap={r.overCap} />,
    },
    {
      key: 'source',
      label: 'ที่มา',
      wide: true,
      render: (r) => <SourceBadge verified={r.verified} from={r.purchasedFrom} />,
    },
    {
      key: 'seller',
      label: 'ผู้ขาย',
      wide: true,
      render: (r) => (
        <Link href={`/m/users/${r.seller.id}`} className="flex flex-col gap-0.5 hover:underline">
          <span className="font-semibold">{r.seller.displayName}</span>
          <span className="text-xs text-muted">
            KYC: {KYC_STATUS[r.seller.kycStatus]?.label ?? r.seller.kycStatus}
          </span>
        </Link>
      ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (r) => (
        <span className="flex flex-col gap-1">
          <StatusPill map={RESALE_STATUS} value={r.status} />
          {r.rejectReason ? (
            <span className="hidden max-w-48 text-xs text-muted md:block">{r.rejectReason}</span>
          ) : null}
        </span>
      ),
    },
    { key: 'at', label: 'ลงขายเมื่อ', wide: true, render: (r) => dateTime(r.createdAt) },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          <>
            <PendingAction label="ซ่อนรายการ" prompt="13" variant="secondary" />
            <PendingAction label="ยกเลิกรายการ" prompt="13" variant="danger" />
          </>
        }
      />
      <StatGrid
        items={[
          { label: 'กำลังขาย', value: s.LISTED ?? 0, tone: 'primary' },
          {
            label: 'รอตรวจ',
            value: s.PENDING_REVIEW ?? 0,
            tone: s.PENDING_REVIEW ? 'danger' : 'navy',
            hint: 'ดูหลักฐานที่เมนูตรวจบัตรฝากขาย',
          },
          {
            label: 'ขายแล้ว / รอส่งมอบ',
            value: (s.RESERVED ?? 0) + (s.SOLD ?? 0) + (s.DELIVERED ?? 0),
          },
          {
            label: 'Verified / ภายนอก',
            value: `${res.stats.verified} / ${res.stats.external}`,
            hint: `เพดานราคาเริ่มต้น ${res.stats.defaultCapPct}% ของหน้าบัตร`,
          },
        ]}
      />
      <Section title="รายการฝากขายทั้งหมด" sub="ล่าสุดก่อน · ราคาเทียบหน้าบัตรตามเพดานของแต่ละงาน">
        <FilterTabs
          base="/m/resale-listings"
          param="status"
          current={status}
          options={statusOptions(RESALE_STATUS, s, status)}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(r) => r.id}
          empty="ไม่มีรายการฝากขายในสถานะนี้"
        />
      </Section>
    </div>
  );
}

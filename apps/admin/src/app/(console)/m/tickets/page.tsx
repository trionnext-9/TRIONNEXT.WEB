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
import { DELIVERY_METHOD, methodLabel, Note, StatusPill, TICKET_STATUS } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface TicketRow {
  id: string;
  event: string;
  listingId: string | null;
  request: { id: string; requestNo: string };
  showtime: { label: string | null; startsAt: string } | null;
  zoneLabel: string;
  seatLabel: string | null;
  faceValueSatang: number;
  owner: { id: string; displayName: string };
  status: string;
  deliveryMethod: string;
  deliveryRef: string | null;
  hasFile: boolean;
  deliveredAt: string | null;
  createdAt: string;
}

interface TicketsRes {
  filter: string;
  stats: { total: number; byStatus: Record<string, number> };
  data: TicketRow[];
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('tickets');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<TicketsRes>(
    `/admin/tickets${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );
  const s = res.stats.byStatus;

  const columns: Column<TicketRow>[] = [
    {
      key: 'event',
      label: 'งาน / รอบ',
      render: (t) => (
        <span className="flex flex-col">
          <span className="font-semibold">{t.event}</span>
          <span className="text-xs text-muted">
            {t.showtime
              ? `${t.showtime.label ?? 'รอบ'} · ${dateTime(t.showtime.startsAt)}`
              : 'ไม่ระบุรอบ'}
          </span>
        </span>
      ),
    },
    {
      key: 'seat',
      label: 'โซน / ที่นั่ง',
      render: (t) => (
        <span className="flex flex-col">
          <span>{t.zoneLabel}</span>
          <span className="text-xs text-muted">{t.seatLabel ?? 'ไม่ระบุที่นั่ง'}</span>
        </span>
      ),
    },
    {
      key: 'face',
      label: 'ราคาหน้าบัตร',
      align: 'right',
      wide: true,
      render: (t) => <span className="tabular-nums">{money(t.faceValueSatang)}</span>,
    },
    { key: 'owner', label: 'ผู้ถือ', render: (t) => t.owner.displayName },
    {
      key: 'status',
      label: 'สถานะ',
      render: (t) => <StatusPill map={TICKET_STATUS} value={t.status} />,
    },
    {
      key: 'delivery',
      label: 'การส่งมอบ',
      wide: true,
      render: (t) => (
        <span className="flex flex-col">
          <span>{methodLabel(t.deliveryMethod, DELIVERY_METHOD)}</span>
          {t.deliveryRef ? (
            <span className="font-mono text-xs text-muted">{t.deliveryRef}</span>
          ) : null}
          {t.hasFile ? <span className="text-xs text-muted">มีไฟล์ E-ticket</span> : null}
          {t.deliveredAt ? (
            <span className="text-xs text-muted">ส่ง {date(t.deliveredAt)}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'req',
      label: 'คำขอ',
      wide: true,
      render: (t) => (
        <Link
          href={`/m/requests/${t.request.id}`}
          className="font-mono text-xs text-primary hover:underline"
        >
          {t.request.requestNo}
        </Link>
      ),
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          ctx.level === 'full' ? (
            <PendingAction label="แก้ข้อมูลบัตร" prompt="08" variant="secondary" />
          ) : null
        }
      />
      <Note>
        บัตรในระบบคือข้อมูลบัตรที่ทีมงานกดได้จากแพลตฟอร์มต้นทาง (Trion Next ไม่ได้ออกบัตรเอง) · ไฟล์
        E-ticket อยู่ใน private bucket
      </Note>
      <StatGrid
        items={[
          { label: 'บัตรทั้งหมด', value: res.stats.total, tone: 'primary' },
          {
            label: 'รอส่งมอบ',
            value: s.HELD_BY_COMPANY ?? 0,
            tone: s.HELD_BY_COMPANY ? 'danger' : 'navy',
            hint: 'อยู่ในบัญชีบริษัท',
          },
          { label: 'ส่งมอบแล้ว', value: s.DELIVERED ?? 0 },
          {
            label: 'ลงฝากขาย / ขายต่อ',
            value: (s.LISTED_FOR_RESALE ?? 0) + (s.TRANSFERRED_OUT ?? 0),
          },
        ]}
      />
      <Section title="รายการบัตร" sub={`แสดง ${res.data.length} ใบล่าสุด (สูงสุด 100)`}>
        <FilterTabs
          base="/m/tickets"
          param="status"
          current={res.filter}
          options={[
            { value: '', label: 'ทั้งหมด', count: res.stats.total },
            ...Object.keys(TICKET_STATUS).map((k) => ({
              value: k,
              label: TICKET_STATUS[k]!.label,
              count: s[k] ?? 0,
            })),
          ]}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(t) => t.id}
          empty={
            res.filter
              ? 'ไม่มีบัตรในสถานะนี้'
              : 'ยังไม่มีบัตร — บัตรจะถูกบันทึกเมื่อผลการกดผ่านการตรวจของ Supervisor'
          }
        />
      </Section>
    </div>
  );
}

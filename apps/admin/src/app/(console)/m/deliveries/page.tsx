import { can } from '@trionnext/shared';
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
  DELIVERY_METHOD,
  methodLabel,
  REQUEST_STATUS,
  StatusPill,
  TICKET_STATUS,
} from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface DeliveryRow {
  id: string;
  requestNo: string;
  status: string;
  title: string;
  showtime: { label: string | null; startsAt: string } | null;
  customerName: string;
  agentName: string | null;
  deliveryMethod: string | null;
  securedAt: string | null;
  deliveredAt: string | null;
  completedAt: string | null;
  tickets: {
    id: string;
    zoneLabel: string;
    seatLabel: string | null;
    status: string;
    deliveryMethod: string;
    deliveryRef: string | null;
    hasFile: boolean;
    deliveredAt: string | null;
  }[];
}

interface DeliveriesRes {
  filter: string;
  stats: { pending: number; delivered: number; completed: number; disputed: number };
  data: DeliveryRow[];
}

export default async function DeliveriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('deliveries');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<DeliveriesRes>(
    `/admin/deliveries${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );
  const canAct = ctx.level === 'full';
  // ลิงก์ไปหน้าคำขอเฉพาะ role ที่เปิดเมนูคำขอได้ (API ตรวจขอบเขตซ้ำ เช่น Agent เปิดได้เฉพาะงานตัวเอง)
  const canOpenRequest = can(ctx.roles, 'requests');

  const columns: Column<DeliveryRow>[] = [
    {
      key: 'req',
      label: 'คำขอ',
      render: (d) => (
        <span className="flex flex-col items-start gap-0.5">
          {canOpenRequest ? (
            <Link
              href={`/m/requests/${d.id}`}
              className="font-mono text-xs font-semibold text-primary hover:underline"
            >
              {d.requestNo}
            </Link>
          ) : (
            <span className="font-mono text-xs font-semibold">{d.requestNo}</span>
          )}
          <span className="text-sm">{d.customerName}</span>
        </span>
      ),
    },
    {
      key: 'event',
      label: 'งาน / รอบ',
      wide: true,
      render: (d) => (
        <span className="flex flex-col">
          <span>{d.title}</span>
          {d.showtime ? (
            <span className="text-xs text-muted">
              {d.showtime.label ?? 'รอบ'} · {dateTime(d.showtime.startsAt)}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'method',
      label: 'ช่องทาง',
      render: (d) => methodLabel(d.deliveryMethod, DELIVERY_METHOD),
    },
    {
      key: 'tickets',
      label: 'บัตร / หลักฐาน',
      render: (d) =>
        d.tickets.length ? (
          <ul className="flex flex-col gap-1.5">
            {d.tickets.map((t) => (
              <li key={t.id} className="flex flex-col gap-0.5 text-xs">
                <span className="font-semibold">
                  {t.zoneLabel}
                  {t.seatLabel ? ` · ${t.seatLabel}` : ''}
                </span>
                <span className="flex flex-wrap items-center gap-1">
                  <StatusPill map={TICKET_STATUS} value={t.status} />
                  {t.deliveryRef ? (
                    <span className="font-mono text-muted">{t.deliveryRef}</span>
                  ) : null}
                  {t.hasFile ? <span className="text-muted">มีไฟล์ E-ticket</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-muted">ยังไม่มีข้อมูลบัตร</span>
        ),
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (d) => (
        <span className="flex flex-col items-start gap-1">
          <StatusPill map={REQUEST_STATUS} value={d.status} />
          <span className="text-xs text-muted">
            {d.completedAt
              ? `ยืนยัน ${dateTime(d.completedAt)}`
              : d.deliveredAt
                ? `ส่ง ${dateTime(d.deliveredAt)}`
                : `ได้บัตร ${dateTime(d.securedAt)}`}
          </span>
        </span>
      ),
    },
    {
      key: 'agent',
      label: 'ทีมงาน',
      wide: true,
      render: (d) => d.agentName ?? '–',
    },
    ...(canAct
      ? [
          {
            key: 'act',
            label: '',
            render: (d: DeliveryRow) =>
              d.status === 'SECURED' ? <PendingAction label="บันทึกการส่งมอบ" prompt="08" /> : null,
          },
        ]
      : []),
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          {
            label: 'รอส่งมอบ',
            value: res.stats.pending,
            tone: res.stats.pending ? 'danger' : 'navy',
            hint: 'ได้บัตรแล้ว ยังไม่ส่ง',
          },
          {
            label: 'ส่งแล้ว รอลูกค้ายืนยัน',
            value: res.stats.delivered,
            tone: 'primary',
            hint: 'auto-complete 72 ชม.',
          },
          { label: 'ลูกค้ายืนยันแล้ว', value: res.stats.completed },
          {
            label: 'มีข้อพิพาท',
            value: res.stats.disputed,
            tone: res.stats.disputed ? 'danger' : 'navy',
          },
        ]}
      />
      <Section
        title="งานส่งมอบบัตร"
        sub="โอน / ไฟล์ E-ticket / จัดส่งบัตรกระดาษ (tracking) / นัดรับ — จนลูกค้ายืนยันได้รับ"
      >
        <FilterTabs
          base="/m/deliveries"
          param="status"
          current={res.filter}
          options={[
            { value: '', label: 'ทั้งหมด' },
            { value: 'SECURED', label: 'รอส่งมอบ', count: res.stats.pending },
            { value: 'DELIVERED', label: 'รอยืนยัน', count: res.stats.delivered },
            { value: 'COMPLETED', label: 'เสร็จสิ้น', count: res.stats.completed },
            { value: 'DISPUTED', label: 'ข้อพิพาท', count: res.stats.disputed },
          ]}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(d) => d.id}
          empty="ไม่มีงานส่งมอบในสถานะนี้ — คำขอที่ผลการกดผ่านการตรวจแล้วจะมารอส่งมอบที่นี่"
        />
      </Section>
    </div>
  );
}

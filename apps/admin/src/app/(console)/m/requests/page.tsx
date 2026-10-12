import Link from 'next/link';

import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { methodLabel, Note, QueryTabs, REQUEST_STATUS, StatusPill } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { date, dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface RequestRow {
  id: string;
  requestNo: string;
  status: string;
  bookingMethod: string | null;
  maxTicketSatang: number | null;
  queuePosition: number | null;
  customer: { id: string; displayName: string };
  listing: { id: string; title: string; onSaleAt: string } | null;
  customTitle: string | null;
  preferencesCount: number;
  messagesCount: number;
  assignedAgent: { id: string; name: string } | null;
  createdAt: string;
}

interface RequestsRes {
  scope: 'ALL' | 'ASSIGNED_ONLY';
  stats: {
    total: number;
    byStatus: Record<string, number>;
    waitingAssign: number;
    working: number;
    secured: number;
    failed: number;
    quotePending: number;
  };
  listings: { id: string; title: string; onSaleAt: string; count: number }[];
  data: RequestRow[];
}

/** ลำดับแท็บสถานะ = ลำดับของ state machine (docs/05 §1.7) */
const STATUS_ORDER = Object.keys(REQUEST_STATUS);

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; listingId?: string; q?: string }>;
}) {
  const ctx = await moduleContext('requests');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '', listingId = '', q = '' } = await searchParams;
  const qs = new URLSearchParams();
  if (status) qs.set('status', status);
  if (listingId) qs.set('listingId', listingId);
  if (q) qs.set('q', q);
  const res = await adminApi<RequestsRes>(`/admin/requests${qs.size ? `?${qs}` : ''}`);
  const params = { status, listingId, q };
  const canAct = ctx.level === 'full';

  const columns: Column<RequestRow>[] = [
    {
      key: 'no',
      label: 'เลขที่คำขอ',
      render: (r) => (
        <Link href={`/m/requests/${r.id}`} className="flex flex-col hover:underline">
          <span className="font-mono text-xs font-semibold text-primary">{r.requestNo}</span>
          <span className="text-xs text-muted">{methodLabel(r.bookingMethod)}</span>
        </Link>
      ),
    },
    {
      key: 'customer',
      label: 'ลูกค้า',
      render: (r) => <span className="font-semibold">{r.customer.displayName}</span>,
    },
    {
      key: 'listing',
      label: 'งาน',
      wide: true,
      render: (r) =>
        r.listing ? (
          <span className="flex flex-col">
            <span>{r.listing.title}</span>
            <span className="text-xs text-muted">เปิดขาย {dateTime(r.listing.onSaleAt)}</span>
          </span>
        ) : (
          <span className="flex flex-col">
            <span>{r.customTitle ?? 'คำขอ Custom'}</span>
            <span className="text-xs text-muted">Custom · ทีมงานต้องเสนอราคา</span>
          </span>
        ),
    },
    {
      key: 'prefs',
      label: 'เงื่อนไข',
      align: 'center',
      wide: true,
      render: (r) => <span className="tabular-nums">{r.preferencesCount}/4</span>,
    },
    {
      key: 'max',
      label: 'ค่าบัตรสูงสุด',
      align: 'right',
      wide: true,
      render: (r) => <span className="tabular-nums">{money(r.maxTicketSatang)}</span>,
    },
    {
      key: 'status',
      label: 'สถานะ',
      render: (r) => <StatusPill map={REQUEST_STATUS} value={r.status} />,
    },
    {
      key: 'agent',
      label: 'ทีมงาน',
      wide: true,
      render: (r) =>
        r.assignedAgent ? r.assignedAgent.name : <span className="text-muted">ยังไม่มอบหมาย</span>,
    },
    {
      key: 'queue',
      label: 'คิว',
      align: 'center',
      wide: true,
      render: (r) => <span className="tabular-nums">{r.queuePosition ?? '–'}</span>,
    },
    { key: 'created', label: 'สร้างเมื่อ', wide: true, render: (r) => date(r.createdAt) },
  ];

  const statusOptions = [
    { value: '', label: 'ทั้งหมด', count: res.stats.total },
    ...STATUS_ORDER.filter((s) => res.stats.byStatus[s]).map((s) => ({
      value: s,
      label: REQUEST_STATUS[s]!.label,
      count: res.stats.byStatus[s],
    })),
  ];
  const listingOptions = [
    { value: '', label: 'ทุกงาน' },
    ...res.listings.map((l) => ({ value: l.id, label: l.title, count: l.count })),
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={
          canAct ? (
            <>
              <PendingAction label="เสนอราคา Custom" prompt="06" variant="secondary" />
              <PendingAction label="มอบหมายงาน" prompt="08" />
            </>
          ) : null
        }
      />
      {res.scope === 'ASSIGNED_ONLY' ? (
        <Note>แสดงเฉพาะคำขอที่มอบหมายให้คุณ ({ctx.admin.name}) — คำขออื่นเปิดดูไม่ได้</Note>
      ) : null}
      <StatGrid
        items={[
          {
            label: 'รอมอบหมาย',
            value: res.stats.waitingAssign,
            hint: 'ชำระแล้ว ยังไม่มีทีมงาน',
            tone: res.stats.waitingAssign ? 'danger' : 'navy',
          },
          {
            label: 'กำลังดำเนินการ',
            value: res.stats.working,
            hint: 'มอบหมายแล้ว → รอตรวจผล',
            tone: 'primary',
          },
          { label: 'ได้บัตร / ส่งมอบ', value: res.stats.secured },
          { label: 'ไม่สำเร็จ / ข้อพิพาท', value: res.stats.failed },
        ]}
      />
      <Section
        title="คำขอฝากกดทั้งหมด"
        sub={`แสดง ${res.data.length} รายการล่าสุด (สูงสุด 100) · คลิกเลขที่คำขอเพื่อดูเงื่อนไข แชต และ timeline`}
      >
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-2/50 p-3">
          <QueryTabs
            base="/m/requests"
            params={params}
            param="status"
            label="สถานะ"
            options={statusOptions}
          />
          <QueryTabs
            base="/m/requests"
            params={params}
            param="listingId"
            label="งาน"
            options={listingOptions}
          />
          <form className="flex max-w-md gap-2">
            {status ? <input type="hidden" name="status" value={status} /> : null}
            {listingId ? <input type="hidden" name="listingId" value={listingId} /> : null}
            <label htmlFor="q" className="sr-only">
              ค้นหาคำขอ
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="ค้นหาเลขที่คำขอหรือชื่อลูกค้า"
              className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm focus-visible:outline-2 focus-visible:outline-primary"
            />
            <button
              type="submit"
              className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
            >
              ค้นหา
            </button>
          </form>
        </div>
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(r) => r.id}
          empty={
            status || listingId || q
              ? 'ไม่พบคำขอตามตัวกรองนี้'
              : 'ยังไม่มีคำขอ — เมื่อลูกค้าส่งคำขอฝากกดและชำระเงิน รายการจะแสดงที่นี่'
          }
        />
      </Section>
    </div>
  );
}

import { accessOf } from '@trionnext/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import {
  DataTable,
  DetailList,
  Empty,
  Forbidden,
  ModuleHeader,
  PendingAction,
  type PillTone,
  Section,
} from '@/components/admin-ui';
import {
  DELIVERY_METHOD,
  methodLabel,
  Note,
  OUTCOME,
  type Preference,
  PreferenceList,
  REQUEST_STATUS,
  REVIEW_STATUS,
  StatusPill,
  TICKET_STATUS,
  Timeline,
} from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface Attempt {
  id: string;
  agentName: string | null;
  outcome: string;
  matchedRank: number | null;
  showtimeLabel: string | null;
  zoneLabel: string | null;
  seatsInfo: string | null;
  quantity: number | null;
  ticketPriceSatang: number | null;
  platformFeeSatang: number | null;
  platformOrderRef: string | null;
  evidenceCount: number;
  customerDecision: string | null;
  reviewStatus: string;
  reviewerName: string | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

interface RequestDetail {
  scope: 'ALL' | 'ASSIGNED_ONLY';
  id: string;
  requestNo: string;
  status: string;
  customEvent: { title?: string; url?: string; date?: string; note?: string } | null;
  bookingMethod: string | null;
  deliveryMethod: string | null;
  maxTicketSatang: number | null;
  feePercent: number | null;
  estFeeSatang: number | null;
  quoteNote: string | null;
  quotedBy: string | null;
  refundTo: string;
  attendeeCount: number;
  queuePosition: number | null;
  decisionDeadline: string | null;
  createdAt: string;
  customer: { id: string; displayName: string; email: string | null; phone: string | null };
  listing: {
    id: string;
    title: string;
    onSaleAt: string;
    requestCloseAt: string;
    sourceUrl: string;
    platform: string;
  } | null;
  assignedAgent: { id: string; name: string } | null;
  bookingAccount: { id: string; label: string } | null;
  credential: {
    revealFrom: string;
    revealUntil: string;
    purgeAt: string;
    purgedAt: string | null;
  } | null;
  preferences: Preference[];
  messages: {
    id: string;
    senderType: string;
    senderName: string;
    body: string;
    attachmentCount: number;
    createdAt: string;
  }[];
  attempts: Attempt[];
  orders: {
    id: string;
    orderNo: string;
    purpose: string;
    status: string;
    totalSatang: number;
    paidAt: string | null;
  }[];
  tickets: { id: string; zoneLabel: string; seatLabel: string | null; status: string }[];
  timeline: { at: string; label: string; tone: 'neutral' | 'primary' | 'success' | 'danger' }[];
}

const ORDER_STATUS: Record<string, { label: string; tone: PillTone }> = {
  PENDING_PAYMENT: { label: 'รอชำระ', tone: 'warning' },
  PAID: { label: 'ชำระแล้ว', tone: 'success' },
  FULFILLED: { label: 'สำเร็จ', tone: 'navy' },
  EXPIRED: { label: 'หมดเวลา', tone: 'neutral' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  REFUND_REQUESTED: { label: 'ขอคืนเงิน', tone: 'warning' },
  PARTIALLY_REFUNDED: { label: 'คืนเงินบางส่วน', tone: 'primary' },
  REFUNDED: { label: 'คืนเงินแล้ว', tone: 'neutral' },
};

const ORDER_PURPOSE: Record<string, string> = {
  AGENT_REQUEST: 'ค่าบัตรสูงสุด + ค่าบริการ',
  AGENT_TOPUP: 'ส่วนต่างทางเลือก',
};

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('requests');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const r = await adminApi<RequestDetail>(`/admin/requests/${encodeURIComponent(id)}`).catch(
    (err) => {
      // Agent เปิดคำขอที่ไม่ได้มอบหมายให้ตัวเอง → API ตอบ 404 เหมือนไม่มีคำขอนี้
      if (err instanceof ApiError && err.status === 404) notFound();
      throw err;
    },
  );
  const full = ctx.level === 'full';
  // ตอบข้อความได้เมื่อสิทธิ์เต็มหรือจำกัดแบบที่ไม่ใช่ดูอย่างเดียว (ADMIN / SUPER_ADMIN ได้สิทธิ์เต็ม)
  const access = accessOf(ctx.roles, 'requests');
  const canMessage =
    access.level === 'full' || (access.level === 'limited' && access.scope !== 'VIEW_ONLY');
  const lastSecured = [...r.attempts].reverse().find((a) => a.outcome === 'SECURED_RANK');

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <Link href="/m/requests" className="w-fit text-sm font-semibold text-primary hover:underline">
        ← คำขอทั้งหมด
      </Link>
      <ModuleHeader
        ctx={ctx}
        actions={
          full ? (
            <>
              {r.status === 'QUOTE_PENDING' ? (
                <PendingAction label="เสนอราคา" prompt="06" variant="secondary" />
              ) : null}
              <PendingAction label="มอบหมายทีมงาน" prompt="08" />
            </>
          ) : null
        }
      />

      <div className="flex flex-col items-start gap-3 rounded-[1.5rem] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-mono text-sm font-semibold text-primary">{r.requestNo}</span>
          <span className="text-xl font-bold">
            {r.listing?.title ?? r.customEvent?.title ?? 'คำขอ Custom'}
          </span>
          <span className="text-sm text-muted">
            {r.customer.displayName} · สร้างเมื่อ {dateTime(r.createdAt)}
          </span>
        </div>
        <StatusPill map={REQUEST_STATUS} value={r.status} />
      </div>

      {r.status === 'NEEDS_CUSTOMER_DECISION' ? (
        <Note tone="danger">
          ไม่ได้ทั้ง 4 เงื่อนไข — รอลูกค้าตอบทางเลือกภายใน {dateTime(r.decisionDeadline)}{' '}
          (ถ้าปฏิเสธหรือไม่ตอบ: คืนค่าบัตรเต็มจำนวน แต่ไม่คืนค่าบริการ)
        </Note>
      ) : null}

      <DetailList
        items={[
          {
            label: 'ลูกค้า',
            value: (
              <span className="flex flex-col">
                <span className="font-semibold">{r.customer.displayName}</span>
                {r.customer.email ? (
                  <span className="text-xs text-muted">{r.customer.email}</span>
                ) : null}
                {r.customer.phone ? (
                  <span className="text-xs text-muted">{r.customer.phone}</span>
                ) : null}
              </span>
            ),
          },
          {
            label: 'งาน / แพลตฟอร์ม',
            value: r.listing ? (
              <span className="flex flex-col">
                <span>{r.listing.title}</span>
                <span className="text-xs text-muted">
                  {r.listing.platform} · เปิดขาย {dateTime(r.listing.onSaleAt)}
                </span>
              </span>
            ) : (
              <span className="flex flex-col">
                <span>{r.customEvent?.title ?? 'คำขอ Custom'}</span>
                {r.customEvent?.url ? (
                  <span className="break-all text-xs text-muted">{r.customEvent.url}</span>
                ) : null}
              </span>
            ),
          },
          { label: 'วิธีกด', value: methodLabel(r.bookingMethod) },
          { label: 'การส่งมอบ', value: methodLabel(r.deliveryMethod, DELIVERY_METHOD) },
          {
            label: 'ค่าบัตรสูงสุด (escrow)',
            value: <span className="tabular-nums">{money(r.maxTicketSatang)}</span>,
          },
          {
            label: 'ค่าบริการ (ประมาณการ)',
            value: (
              <span className="tabular-nums">
                {money(r.estFeeSatang)}
                {r.feePercent != null ? ` · ${r.feePercent}%` : ''}
              </span>
            ),
          },
          {
            label: 'ทีมงานที่รับผิดชอบ',
            value: r.assignedAgent?.name ?? <span className="text-muted">ยังไม่มอบหมาย</span>,
          },
          {
            label: 'บัญชีที่ใช้กด',
            value:
              r.bookingAccount?.label ??
              (r.bookingMethod === 'COMPANY_ACCOUNT' ? 'ยังไม่ผูกบัญชี' : '–'),
          },
          {
            label: 'Credential ลูกค้า',
            value: r.credential ? (
              <span className="flex flex-col">
                <span>
                  {r.credential.purgedAt ? 'ลบแล้ว' : 'เก็บใน Vault (เข้ารหัส)'} · ไม่แสดงบนหน้านี้
                </span>
                <span className="text-xs text-muted">
                  เปิดได้ {dateTime(r.credential.revealFrom)} – {dateTime(r.credential.revealUntil)}
                </span>
              </span>
            ) : r.bookingMethod === 'CUSTOMER_ACCOUNT' ? (
              'ลูกค้ายังไม่กรอก'
            ) : (
              'ไม่ใช้'
            ),
          },
          {
            label: 'ลำดับคิว / ผู้เข้าชม',
            value: `คิว ${r.queuePosition ?? '–'} · ชื่อผู้เข้าชม ${r.attendeeCount} คน`,
          },
          { label: 'คืนส่วนต่างไปที่', value: r.refundTo === 'WALLET' ? 'Wallet' : 'ช่องทางเดิม' },
          {
            label: 'ใบเสนอราคา',
            value: r.quoteNote ? `${r.quoteNote}${r.quotedBy ? ` — ${r.quotedBy}` : ''}` : '–',
          },
        ]}
      />

      <Section
        title="เงื่อนไขที่ลูกค้าเรียงลำดับ (1–4)"
        sub="ทีมงานกดจากข้อ 1 ลงไป · ได้ข้อแรกที่ทำได้ถือว่าสำเร็จ"
      >
        <PreferenceList items={r.preferences} matchedRank={lastSecured?.matchedRank} />
      </Section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Section
          title="ข้อความกับลูกค้า"
          sub={`${r.messages.length} ข้อความ · ไฟล์แนบเปิดผ่าน signed URL เท่านั้น`}
          actions={
            canMessage ? <PendingAction label="ตอบข้อความ" prompt="08" variant="secondary" /> : null
          }
        >
          {r.messages.length === 0 ? (
            <Empty text="ยังไม่มีข้อความ — แชตกับลูกค้า (เช่น ขอ OTP หรือแจ้งทางเลือก) จะแสดงที่นี่" />
          ) : (
            <ol className="flex flex-col gap-3">
              {r.messages.map((m) => {
                const mine = m.senderType !== 'USER';
                return (
                  <li
                    key={m.id}
                    className={`flex max-w-[85%] flex-col gap-1 rounded-2xl px-4 py-3 text-sm ${
                      mine ? 'self-end bg-primary-soft' : 'self-start border border-line bg-surface'
                    }`}
                  >
                    <span className="text-xs font-semibold">
                      {m.senderName}
                      {m.senderType === 'SYSTEM' ? ' (อัตโนมัติ)' : ''}
                    </span>
                    <span className="whitespace-pre-wrap">{m.body}</span>
                    <span className="text-xs text-muted">
                      {dateTime(m.createdAt)}
                      {m.attachmentCount ? ` · แนบ ${m.attachmentCount} ไฟล์` : ''}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </Section>
        <Section title="Timeline">
          <Timeline items={r.timeline} />
        </Section>
      </div>

      <Section
        title="ผลการกด (Booking attempts)"
        sub="ทุกผลต้องผ่าน Supervisor ตรวจ (ผู้ทำ ≠ ผู้ตรวจ) ก่อนตัด escrow"
      >
        <DataTable
          rows={r.attempts}
          rowKey={(a) => a.id}
          empty="ยังไม่มีการบันทึกผล — ทีมงานบันทึกผลใน Agent Console หลังเปิดขาย"
          columns={[
            {
              key: 'outcome',
              label: 'ผล',
              render: (a) => (
                <span className="flex flex-col items-start gap-1">
                  <StatusPill map={OUTCOME} value={a.outcome} />
                  {a.matchedRank ? (
                    <span className="text-xs">เงื่อนไขที่ {a.matchedRank}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'detail',
              label: 'รายละเอียด',
              render: (a) => (
                <span className="flex flex-col text-xs">
                  <span>
                    {[a.showtimeLabel, a.zoneLabel, a.seatsInfo].filter(Boolean).join(' · ') || '–'}
                  </span>
                  {a.platformOrderRef ? (
                    <span className="font-mono text-muted">{a.platformOrderRef}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'price',
              label: 'ราคาจริง',
              align: 'right',
              wide: true,
              render: (a) =>
                a.ticketPriceSatang != null ? (
                  <span className="flex flex-col tabular-nums">
                    <span>
                      {money(a.ticketPriceSatang)} × {a.quantity}
                    </span>
                    <span className="text-xs text-muted">
                      + ค่าธรรมเนียม {money(a.platformFeeSatang)}
                    </span>
                  </span>
                ) : (
                  '–'
                ),
            },
            {
              key: 'evidence',
              label: 'หลักฐาน',
              align: 'center',
              wide: true,
              render: (a) => <span className="tabular-nums">{a.evidenceCount}</span>,
            },
            {
              key: 'review',
              label: 'ตรวจผล',
              render: (a) => (
                <span className="flex flex-col items-start gap-1">
                  <StatusPill map={REVIEW_STATUS} value={a.reviewStatus} />
                  {a.reviewerName ? (
                    <span className="text-xs text-muted">{a.reviewerName}</span>
                  ) : null}
                </span>
              ),
            },
            {
              key: 'by',
              label: 'ผู้บันทึก',
              wide: true,
              render: (a) => (
                <span className="flex flex-col">
                  <span>{a.agentName ?? '–'}</span>
                  <span className="text-xs text-muted">{dateTime(a.createdAt)}</span>
                </span>
              ),
            },
          ]}
        />
      </Section>

      <div className="grid gap-8 lg:grid-cols-2">
        <Section title="การชำระเงิน">
          <DataTable
            rows={r.orders}
            rowKey={(o) => o.id}
            empty="ยังไม่มีออเดอร์"
            columns={[
              {
                key: 'no',
                label: 'ออเดอร์',
                render: (o) => (
                  <span className="flex flex-col">
                    <span className="font-mono text-xs">{o.orderNo}</span>
                    <span className="text-xs text-muted">
                      {ORDER_PURPOSE[o.purpose] ?? o.purpose}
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
                label: 'ยอด',
                align: 'right',
                render: (o) => <span className="tabular-nums">{money(o.totalSatang)}</span>,
              },
            ]}
          />
        </Section>
        <Section title="บัตรที่ได้">
          <DataTable
            rows={r.tickets}
            rowKey={(t) => t.id}
            empty="ยังไม่มีบัตร — บัตรจะถูกสร้างเมื่อผลการกดผ่านการตรวจ"
            columns={[
              { key: 'zone', label: 'โซน', render: (t) => t.zoneLabel },
              { key: 'seat', label: 'ที่นั่ง', render: (t) => t.seatLabel ?? '–' },
              {
                key: 'status',
                label: 'สถานะ',
                render: (t) => <StatusPill map={TICKET_STATUS} value={t.status} />,
              },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}

import Link from 'next/link';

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
import { Note, OUTCOME, REQUEST_STATUS, REVIEW_STATUS, StatusPill } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface ReviewRow {
  id: string;
  request: {
    id: string;
    requestNo: string;
    status: string;
    title: string;
    maxTicketSatang: number | null;
  };
  agent: { id: string; name: string | null };
  isOwnWork: boolean;
  outcome: string;
  matchedRank: number | null;
  showtimeLabel: string | null;
  zoneLabel: string | null;
  seatsInfo: string | null;
  quantity: number | null;
  ticketPriceSatang: number | null;
  platformFeeSatang: number | null;
  platformOrderRef: string | null;
  maxPricePerTicketSatang: number | null;
  actualTotalSatang: number | null;
  withinMax: boolean | null;
  evidenceCount: number;
  customerDecision: string | null;
  reviewStatus: string;
  reviewer: string | null;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

interface ReviewRes {
  filter: string;
  stats: { pending: number; approved: number; returned: number; total: number };
  data: ReviewRow[];
}

const DECISION: Record<string, string> = {
  ACCEPTED: 'ลูกค้ายอมรับ',
  DECLINED: 'ลูกค้าปฏิเสธ',
  TIMEOUT: 'ลูกค้าไม่ตอบ',
};

export default async function ResultReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const ctx = await moduleContext('result-review');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { status = '' } = await searchParams;
  const res = await adminApi<ReviewRes>(
    `/admin/result-review${status ? `?status=${encodeURIComponent(status)}` : ''}`,
  );

  const columns: Column<ReviewRow>[] = [
    {
      key: 'req',
      label: 'คำขอ',
      render: (a) => (
        <span className="flex flex-col items-start gap-0.5">
          <Link
            href={`/m/requests/${a.request.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {a.request.requestNo}
          </Link>
          <span className="text-sm">{a.request.title}</span>
          <StatusPill map={REQUEST_STATUS} value={a.request.status} />
        </span>
      ),
    },
    {
      key: 'outcome',
      label: 'ผลที่บันทึก',
      render: (a) => (
        <span className="flex flex-col items-start gap-1">
          <StatusPill map={OUTCOME} value={a.outcome} />
          <span className="text-xs">
            {a.matchedRank
              ? `เงื่อนไขที่ ${a.matchedRank}`
              : a.outcome === 'ALTERNATIVE_OFFERED'
                ? 'นอกเงื่อนไข 1–4'
                : ''}
          </span>
          <span className="text-xs text-muted">
            {[a.showtimeLabel, a.zoneLabel, a.seatsInfo].filter(Boolean).join(' · ')}
          </span>
          {a.customerDecision ? (
            <span className="text-xs">{DECISION[a.customerDecision] ?? a.customerDecision}</span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'price',
      label: 'ราคาจริง vs สูงสุด',
      align: 'right',
      render: (a) =>
        a.ticketPriceSatang != null ? (
          <span className="flex flex-col items-end gap-1 tabular-nums">
            <span className="font-semibold">
              {money(a.ticketPriceSatang)} × {a.quantity ?? '–'}
            </span>
            <span className="text-xs text-muted">สูงสุด {money(a.maxPricePerTicketSatang)}/ใบ</span>
            <span className="text-xs text-muted">
              รวมจริง {money(a.actualTotalSatang)} / escrow {money(a.request.maxTicketSatang)}
            </span>
            {a.withinMax === false ? (
              <Pill tone="danger">เกินยอดสูงสุด</Pill>
            ) : a.withinMax ? (
              <Pill tone="success">ไม่เกินยอดสูงสุด</Pill>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">ไม่มีราคา</span>
        ),
    },
    {
      key: 'evidence',
      label: 'หลักฐาน',
      align: 'center',
      wide: true,
      render: (a) =>
        a.evidenceCount ? (
          <span className="flex flex-col items-center gap-0.5">
            <span className="font-semibold tabular-nums">{a.evidenceCount} ไฟล์</span>
            {a.platformOrderRef ? (
              <span className="font-mono text-xs text-muted">{a.platformOrderRef}</span>
            ) : null}
          </span>
        ) : a.outcome === 'SECURED_RANK' ? (
          <Pill tone="danger">ไม่มีหลักฐาน</Pill>
        ) : (
          <span className="text-muted">–</span>
        ),
    },
    {
      key: 'agent',
      label: 'ผู้บันทึก (Maker)',
      wide: true,
      render: (a) => (
        <span className="flex flex-col">
          <span>{a.agent.name ?? '–'}</span>
          <span className="text-xs text-muted">{dateTime(a.createdAt)}</span>
        </span>
      ),
    },
    {
      key: 'review',
      label: 'การตรวจ (Checker)',
      render: (a) =>
        a.reviewStatus === 'PENDING' ? (
          a.isOwnWork ? (
            <span className="flex flex-col items-start gap-1">
              <Pill tone="danger">งานของคุณเอง</Pill>
              <span className="text-xs text-muted">ต้องให้คนอื่นตรวจ</span>
            </span>
          ) : (
            <span className="flex flex-wrap gap-2">
              <PendingAction label="อนุมัติ" prompt="08" />
              <PendingAction label="ตีกลับ" prompt="08" variant="danger" />
            </span>
          )
        ) : (
          <span className="flex flex-col items-start gap-1">
            <StatusPill map={REVIEW_STATUS} value={a.reviewStatus} />
            <span className="text-xs text-muted">
              {a.reviewer ?? '–'} · {dateTime(a.reviewedAt)}
            </span>
            {a.reviewNote ? <span className="text-xs">“{a.reviewNote}”</span> : null}
          </span>
        ),
    },
  ];

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <Note>
        หลักผู้ทำ ≠ ผู้ตรวจ: อนุมัติผลที่ตัวเองบันทึกไม่ได้ (รวม Super Admin) ·
        ตรวจราคาจริงต้องไม่เกินยอดสูงสุดของเงื่อนไข และตรงกับหลักฐาน ก่อนระบบตัดเงินจาก escrow
        และคืนส่วนต่างให้ลูกค้า
      </Note>
      <StatGrid
        items={[
          {
            label: 'รอตรวจ',
            value: res.stats.pending,
            tone: res.stats.pending ? 'danger' : 'navy',
          },
          { label: 'ตรวจผ่านแล้ว', value: res.stats.approved, tone: 'primary' },
          { label: 'ตีกลับให้แก้', value: res.stats.returned },
          { label: 'ผลทั้งหมด', value: res.stats.total },
        ]}
      />
      <Section
        title="ผลการกดบัตร"
        sub="ราคาเป็นต่อใบ · ไฟล์หลักฐานเปิดผ่าน signed URL ตอนตรวจจริง (Prompt 08)"
      >
        <FilterTabs
          base="/m/result-review"
          param="status"
          current={res.filter === 'PENDING' ? '' : res.filter}
          options={[
            { value: '', label: 'รอตรวจ', count: res.stats.pending },
            { value: 'APPROVED', label: 'ตรวจผ่าน', count: res.stats.approved },
            { value: 'RETURNED', label: 'ตีกลับ', count: res.stats.returned },
            { value: 'ALL', label: 'ทั้งหมด', count: res.stats.total },
          ]}
        />
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(a) => a.id}
          empty={
            res.filter === 'PENDING'
              ? 'ไม่มีผลรอตรวจ — เมื่อทีมงานบันทึกผลใน Agent Console รายการจะมารอที่นี่'
              : 'ไม่มีรายการในสถานะนี้'
          }
        />
      </Section>
    </div>
  );
}

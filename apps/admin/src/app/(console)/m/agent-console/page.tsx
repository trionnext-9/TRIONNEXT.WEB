import Link from 'next/link';

import {
  Empty,
  FilterTabs,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import {
  DELIVERY_METHOD,
  methodLabel,
  Note,
  OUTCOME,
  type Preference,
  PreferenceList,
  REQUEST_STATUS,
  StatusPill,
} from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface ConsoleRequest {
  id: string;
  requestNo: string;
  status: string;
  customTitle: string | null;
  customerName: string;
  bookingMethod: string | null;
  deliveryMethod: string | null;
  maxTicketSatang: number | null;
  queuePosition: number | null;
  attendeeCount: number;
  decisionDeadline: string | null;
  agent: { id: string; name: string } | null;
  bookingAccount: string | null;
  credential: { revealFrom: string; revealUntil: string; purged: boolean } | null;
  preferences: Preference[];
  lastAttempt: {
    outcome: string;
    matchedRank: number | null;
    reviewStatus: string;
    createdAt: string;
  } | null;
}

interface ConsoleRes {
  scope: 'ALL' | 'ASSIGNED_ONLY';
  view: 'active' | 'all';
  stats: {
    working: number;
    assigned: number;
    needsDecision: number;
    resultSubmitted: number;
    total: number;
  };
  data: {
    listing: {
      id: string | null;
      title: string;
      onSaleAt: string | null;
      sourceUrl: string | null;
      platform: string | null;
      platformLimitPerAccount: number | null;
    };
    requests: ConsoleRequest[];
  }[];
}

/** ทำได้เฉพาะสถานะที่ agent ลงมือ (มอบหมายแล้ว / กำลังกด) */
const ACTIONABLE = ['ASSIGNED', 'IN_PROGRESS'];

function RequestCard({ r, showAgent }: { r: ConsoleRequest; showAgent: boolean }) {
  const needsCredential = r.bookingMethod === 'CUSTOMER_ACCOUNT';
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex size-8 items-center justify-center rounded-full bg-navy text-xs font-bold tabular-nums text-white"
              title="ลำดับคิว (ชำระก่อนได้ก่อน)"
            >
              {r.queuePosition ?? '–'}
            </span>
            <Link
              href={`/m/requests/${r.id}`}
              className="font-mono text-sm font-semibold text-primary hover:underline"
            >
              {r.requestNo}
            </Link>
          </span>
          <span className="text-sm">
            {r.customerName}
            {r.customTitle ? ` · ${r.customTitle}` : ''}
            {r.attendeeCount ? ` · ผู้เข้าชม ${r.attendeeCount} คน` : ''}
          </span>
          <span className="text-xs text-muted">
            {methodLabel(r.bookingMethod)} → {methodLabel(r.deliveryMethod, DELIVERY_METHOD)} ·
            ค่าบัตรสูงสุดรวม {money(r.maxTicketSatang)}
            {showAgent && r.agent ? ` · ${r.agent.name}` : ''}
          </span>
        </div>
        <StatusPill map={REQUEST_STATUS} value={r.status} />
      </div>

      <PreferenceList items={r.preferences} matchedRank={r.lastAttempt?.matchedRank} compact />

      <div className="flex flex-col gap-3 rounded-xl bg-surface-2 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1 text-xs">
          {r.bookingMethod === 'COMPANY_ACCOUNT' ? (
            <span>
              บัญชีที่ใช้กด:{' '}
              <span className="font-semibold">
                {r.bookingAccount ?? 'ยังไม่ผูกบัญชี (แจ้งผู้มอบหมายงาน)'}
              </span>
            </span>
          ) : null}
          {needsCredential ? (
            <span>
              Credential ลูกค้า:{' '}
              {r.credential ? (
                <span className="font-semibold">
                  {r.credential.purged
                    ? 'ลบแล้ว'
                    : `เปิดได้ ${dateTime(r.credential.revealFrom)} – ${dateTime(r.credential.revealUntil)}`}
                </span>
              ) : (
                <span className="font-semibold text-danger">ลูกค้ายังไม่กรอก</span>
              )}
            </span>
          ) : null}
          {r.lastAttempt ? (
            <span className="flex flex-wrap items-center gap-1">
              ผลล่าสุด: <StatusPill map={OUTCOME} value={r.lastAttempt.outcome} />
              <span className="text-muted">{dateTime(r.lastAttempt.createdAt)}</span>
            </span>
          ) : null}
          {r.status === 'NEEDS_CUSTOMER_DECISION' ? (
            <span className="font-semibold text-danger">
              รอลูกค้าตอบทางเลือกภายใน {dateTime(r.decisionDeadline)}
            </span>
          ) : null}
        </div>
        {ACTIONABLE.includes(r.status) ? (
          <div className="flex flex-wrap gap-2">
            {needsCredential ? (
              <PendingAction label="เปิด Credential" prompt="08" variant="secondary" />
            ) : null}
            <PendingAction label="บันทึกผล + หลักฐาน" prompt="08" />
          </div>
        ) : null}
      </div>
    </li>
  );
}

export default async function AgentConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const ctx = await moduleContext('agent-console');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { view = '' } = await searchParams;
  const res = await adminApi<ConsoleRes>(
    `/admin/agent-console${view === 'history' ? '?view=all' : ''}`,
  );
  const showAgent = res.scope === 'ALL';

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <Note>
        {res.scope === 'ASSIGNED_ONLY'
          ? `งานที่มอบหมายให้ ${ctx.admin.name} เท่านั้น · `
          : 'Super Admin เห็นงานของทีมงานทุกคน · '}
        รหัสผ่าน/credential ไม่แสดงบนหน้านี้ — เปิดได้เฉพาะทีมงานที่ได้รับมอบหมาย ในช่วงเวลาที่กำหนด
        และทุกการเปิดถูกบันทึก Audit
      </Note>
      <StatGrid
        items={[
          { label: 'งานที่ต้องทำ', value: res.stats.working, tone: 'primary' },
          { label: 'มอบหมายแล้ว รอเริ่ม', value: res.stats.assigned },
          {
            label: 'รอลูกค้าตัดสินใจ',
            value: res.stats.needsDecision,
            tone: res.stats.needsDecision ? 'danger' : 'navy',
          },
          { label: 'ส่งผลแล้ว รอตรวจ', value: res.stats.resultSubmitted },
        ]}
      />
      <FilterTabs
        base="/m/agent-console"
        param="view"
        current={res.view === 'all' ? 'history' : ''}
        options={[
          { value: '', label: 'งานที่ต้องทำ', count: res.stats.working },
          { value: 'history', label: 'ทั้งหมดที่เคยได้รับ', count: res.stats.total },
        ]}
      />
      {res.data.length === 0 ? (
        <Empty
          text={
            res.view === 'all'
              ? 'ยังไม่มีงานที่ได้รับมอบหมาย'
              : 'ไม่มีงานค้าง — เมื่อมีคนมอบหมายคำขอให้คุณใน On-sale Planner งานจะแสดงที่นี่ แยกตามรอบเปิดขาย'
          }
        />
      ) : (
        res.data.map((g) => (
          <Section
            key={g.listing.id ?? 'custom'}
            title={g.listing.title}
            sub={
              g.listing.onSaleAt
                ? `เปิดขาย ${dateTime(g.listing.onSaleAt)} · ${g.listing.platform} · limit ${g.listing.platformLimitPerAccount} ใบ/บัญชี · ${g.requests.length} คำขอ`
                : `${g.requests.length} คำขอ`
            }
            actions={
              g.listing.sourceUrl ? (
                <a
                  href={g.listing.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2"
                >
                  เปิดหน้าขายต้นทาง ↗
                </a>
              ) : null
            }
          >
            <ul className="flex flex-col gap-3">
              {g.requests.map((r) => (
                <RequestCard key={r.id} r={r} showAgent={showAgent} />
              ))}
            </ul>
          </Section>
        ))
      )}
      <p className="text-xs text-muted">
        <Pill>หมายเหตุ</Pill> ผลที่บันทึกต้องให้ทีมงานอีกคนตรวจก่อนตัดเงินจาก escrow — ผู้ทำ ≠
        ผู้ตรวจ
      </p>
    </div>
  );
}

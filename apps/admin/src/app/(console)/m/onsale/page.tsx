import Link from 'next/link';
import { type ReactNode } from 'react';

import {
  Empty,
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { LISTING_STATUS, Meter, StatusPill } from '@/components/ops-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface PlannerListing {
  id: string;
  title: string;
  status: string;
  onSaleAt: string;
  requestCloseAt: string;
  assignBy: string;
  capacity: number;
  confirmedCount: number;
  platform: { id: string; name: string };
  requests: {
    plannable: number;
    waitingAssign: number;
    assigned: number;
    secured: number;
    failed: number;
  };
  agents: { id: string; name: string; count: number }[];
  readiness: {
    companyAccountRequests: number;
    companyAccountLinked: number;
    accountsActive: number;
    accountsTotal: number;
    accountSlots: number;
    customerAccountRequests: number;
    credentialsReady: number;
    physicalRequests: number;
  };
}

interface PlannerRes {
  settings: { maxRequestsPerAgent: number; assignLeadHours: number };
  stats: { listings: number; waitingAssign: number; assigned: number; agents: number };
  agents: { id: string; name: string; working: number }[];
  data: PlannerListing[];
}

const tz = 'Asia/Bangkok';
const dayParts = (iso: string) => {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('th-TH', { timeZone: tz, ...o }).format(d);
  return {
    wd: f({ weekday: 'short' }),
    day: f({ day: 'numeric' }),
    mon: f({ month: 'short' }),
    time: f({ hour: '2-digit', minute: '2-digit' }),
  };
};

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <span
        aria-hidden
        className={`mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
          ok ? 'bg-success-soft text-success' : 'bg-marquee-soft text-danger'
        }`}
      >
        {ok ? '✓' : '!'}
      </span>
      <span>
        <span className="sr-only">{ok ? 'พร้อม: ' : 'ยังไม่พร้อม: '}</span>
        {children}
      </span>
    </li>
  );
}

function ListingCard({ l, maxPerAgent }: { l: PlannerListing; maxPerAgent: number }) {
  const p = dayParts(l.onSaleAt);
  const r = l.readiness;
  const agentsNeeded = Math.ceil(l.requests.plannable / Math.max(1, maxPerAgent));
  return (
    <article className="flex flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-5 md:flex-row">
      <div className="flex shrink-0 flex-row items-center gap-3 md:w-24 md:flex-col md:items-start md:gap-0">
        <span className="text-xs font-semibold text-muted">{p.wd}</span>
        <span className="text-3xl font-bold leading-none tabular-nums text-primary">{p.day}</span>
        <span className="text-sm font-semibold">{p.mon}</span>
        <span className="text-xs text-muted md:mt-1">{p.time} น.</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col">
            <Link href={`/m/events/${l.id}`} className="font-semibold hover:underline">
              {l.title}
            </Link>
            <span className="text-xs text-muted">
              {l.platform.name} · มอบหมายก่อน {dateTime(l.assignBy)}
            </span>
          </div>
          <StatusPill map={LISTING_STATUS} value={l.status} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted">คำขอที่ต้องกด</span>
            <div className="flex flex-wrap gap-2">
              <Pill tone={l.requests.waitingAssign ? 'danger' : 'neutral'}>
                รอมอบหมาย {l.requests.waitingAssign}
              </Pill>
              <Pill tone="primary">มอบหมายแล้ว {l.requests.assigned}</Pill>
            </div>
            <span className="text-xs text-muted">
              ได้บัตร {l.requests.secured} · ไม่สำเร็จ {l.requests.failed}
            </span>
            <Meter
              used={l.confirmedCount}
              total={l.capacity}
              label={`คำขอที่รับแล้วของ ${l.title}`}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted">
              ทีมงาน (ต้องใช้อย่างน้อย {agentsNeeded} คน)
            </span>
            {l.agents.length ? (
              <ul className="flex flex-wrap gap-2">
                {l.agents.map((a) => (
                  <li key={a.id}>
                    <Pill tone={a.count > maxPerAgent ? 'danger' : 'navy'}>
                      {a.name} · {a.count}
                    </Pill>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-sm text-muted">ยังไม่มีทีมงาน</span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-muted">ความพร้อม</span>
            <ul className="flex flex-col gap-1.5">
              {r.companyAccountRequests ? (
                <Check ok={r.accountSlots >= r.companyAccountRequests}>
                  บัญชีบริษัท {r.accountsActive}/{r.accountsTotal} บัญชี · รับได้ {r.accountSlots}{' '}
                  งาน (ต้องใช้ {r.companyAccountRequests}, ผูกแล้ว {r.companyAccountLinked})
                </Check>
              ) : null}
              {r.customerAccountRequests ? (
                <Check ok={r.credentialsReady >= r.customerAccountRequests}>
                  Credential ลูกค้า {r.credentialsReady}/{r.customerAccountRequests}
                </Check>
              ) : null}
              {r.physicalRequests ? (
                <Check ok>บัตรกระดาษ {r.physicalRequests} คำขอ (ไม่ต้องใช้บัญชี)</Check>
              ) : null}
              <Check ok={l.requests.waitingAssign === 0}>
                {l.requests.waitingAssign === 0
                  ? 'มอบหมายครบทุกคำขอ'
                  : `ยังไม่มอบหมาย ${l.requests.waitingAssign} คำขอ`}
              </Check>
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/m/requests?listingId=${encodeURIComponent(l.id)}`}
            className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2"
          >
            ดูคำขอของงานนี้
          </Link>
          <PendingAction label="มอบหมาย" prompt="08" />
        </div>
      </div>
    </article>
  );
}

export default async function OnSalePlannerPage() {
  const ctx = await moduleContext('onsale');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<PlannerRes>('/admin/onsale');
  // แบ่งกำลังจะเปิดขาย / ผ่านมาแล้ว ที่ชั้นแสดงผล (ข้อมูลเวลาเป็น UTC จาก API)
  const now = Date.now();
  const upcoming = res.data.filter((l) => new Date(l.onSaleAt).getTime() >= now);
  const past = res.data.filter((l) => new Date(l.onSaleAt).getTime() < now).reverse();

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader
        ctx={ctx}
        actions={<PendingAction label="มอบหมายอัตโนมัติ" prompt="08" variant="secondary" />}
      />
      <StatGrid
        items={[
          { label: 'รอบเปิดขายที่กำลังมา', value: upcoming.length, tone: 'primary' },
          {
            label: 'คำขอรอมอบหมาย',
            value: res.stats.waitingAssign,
            tone: res.stats.waitingAssign ? 'danger' : 'navy',
          },
          { label: 'มอบหมายแล้ว (ยังไม่ปิดงาน)', value: res.stats.assigned },
          {
            label: 'ทีมงาน (Agent)',
            value: res.stats.agents,
            hint: `รับได้ ${res.settings.maxRequestsPerAgent} งาน/คน/รอบ`,
          },
        ]}
      />

      <Section
        title="ปฏิทินเปิดขาย"
        sub={`มอบหมายให้เสร็จก่อนเปิดขาย ${res.settings.assignLeadHours} ชม. · เรียงคิวตามลำดับการชำระเงิน`}
      >
        {upcoming.length === 0 ? (
          <Empty text="ยังไม่มีรอบเปิดขายที่กำลังจะมา — งานที่เปิดรับคำขอจะขึ้นที่นี่ตามวันเปิดขาย" />
        ) : (
          <div className="flex flex-col gap-3">
            {upcoming.map((l) => (
              <ListingCard key={l.id} l={l} maxPerAgent={res.settings.maxRequestsPerAgent} />
            ))}
          </div>
        )}
      </Section>

      <Section title="ภาระงานทีมงาน" sub="นับคำขอที่มอบหมายแล้วและยังไม่ปิด (มอบหมาย → รอตรวจผล)">
        {res.agents.length === 0 ? (
          <Empty text="ยังไม่มีบัญชีทีมงาน role Agent" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {res.agents.map((a) => (
              <li
                key={a.id}
                className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
              >
                <span className="font-semibold">{a.name}</span>
                <Meter
                  used={a.working}
                  total={res.settings.maxRequestsPerAgent}
                  label={`ภาระงานของ ${a.name}`}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="รอบที่เปิดขายไปแล้ว" sub="ติดตามผลที่ยังค้าง (รอตรวจผล / ส่งมอบ)">
        {past.length === 0 ? (
          <Empty text="ยังไม่มีรอบที่เปิดขายไปแล้ว" />
        ) : (
          <div className="flex flex-col gap-3">
            {past.map((l) => (
              <ListingCard key={l.id} l={l} maxPerAgent={res.settings.maxRequestsPerAgent} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

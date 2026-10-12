import Link from 'next/link';

import {
  Forbidden,
  ModuleHeader,
  PendingAction,
  Pill,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import {
  EVIDENCE_KIND,
  GuidedEmpty,
  KYC_STATUS,
  PolicyNote,
  PriceVsFace,
  type ResaleRow,
  seatText,
  SourceBadge,
  StatusPill,
  UPLOADER,
} from '@/components/customers-ui';
import { adminApi } from '@/lib/admin-api';
import { dateTime, money } from '@/lib/format';
import { moduleContext } from '@/lib/module';

type ReviewRow = ResaleRow & {
  waitingHours: number;
  slaBreached: boolean;
  evidence: { id: string; kind: string; uploadedBy: string; createdAt: string }[];
};

interface Res {
  stats: {
    pending: number;
    slaBreached: number;
    overCap: number;
    approved30d: number;
    rejected30d: number;
    slaHours: number;
  };
  data: ReviewRow[];
}

const waited = (h: number) => (h < 24 ? `${h} ชม.` : `${Math.floor(h / 24)} วัน ${h % 24} ชม.`);

export default async function ResaleReviewPage() {
  const ctx = await moduleContext('resale-review');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const res = await adminApi<Res>('/admin/resale-review');

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          {
            label: 'รอตรวจ',
            value: res.stats.pending,
            tone: res.stats.pending ? 'primary' : 'navy',
          },
          {
            label: `เกิน SLA ${res.stats.slaHours} ชม.`,
            value: res.stats.slaBreached,
            tone: res.stats.slaBreached ? 'danger' : 'navy',
          },
          {
            label: 'ราคาเกินเพดาน',
            value: res.stats.overCap,
            tone: res.stats.overCap ? 'danger' : 'navy',
          },
          {
            label: 'ตรวจแล้ว 30 วัน',
            value: res.stats.approved30d + res.stats.rejected30d,
            hint: `ผ่าน ${res.stats.approved30d} · ไม่ผ่าน ${res.stats.rejected30d}`,
          },
        ]}
      />
      <PolicyNote title="ตรวจอะไรบ้าง">
        บัตรที่ซื้อเอง (ภายนอก) ต้องมีหลักฐานการซื้อ + ภาพบัตร · ราคาขายต้องไม่เกินเพดานของงาน ·
        ผู้ขายต้องผ่าน KYC · ไฟล์หลักฐานอยู่ใน private bucket เปิดดูผ่านลิงก์ชั่วคราว ≤ 5 นาที
        (เปิดใช้ใน Prompt 13) · บัตร Verified จากการกดแทนขึ้นขายทันทีไม่ต้องตรวจ
      </PolicyNote>
      <Section title="คิวตรวจ" sub="รอนานสุดขึ้นก่อน">
        {res.data.length === 0 ? (
          <GuidedEmpty
            title="ไม่มีรายการรอตรวจ"
            points={[
              'รายการฝากขายบัตรที่ผู้ขายซื้อเองจะเข้าคิวนี้หลังแนบหลักฐาน',
              'แต่ละรายการแสดงงาน/รอบ ที่นั่ง ราคาเทียบหน้าบัตร สถานะ KYC ผู้ขาย และหลักฐานที่แนบ',
              `ต้องตรวจภายใน ${res.stats.slaHours} ชม. — รายการที่เกินจะถูกไฮไลต์สีแดง`,
            ]}
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {res.data.map((r) => (
              <li
                key={r.id}
                className={`flex flex-col gap-4 rounded-2xl border bg-surface p-5 ${
                  r.slaBreached ? 'border-danger/60' : 'border-line'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-lg font-semibold">{r.event.title}</span>
                    <span className="text-sm text-muted">
                      {r.showtime.label ? `${r.showtime.label} · ` : ''}
                      {dateTime(r.showtime.startsAt)} · {r.event.venue}
                    </span>
                    <span className="text-sm">{seatText(r)}</span>
                  </div>
                  <Pill tone={r.slaBreached ? 'danger' : 'warning'}>
                    รอมา {waited(r.waitingHours)}
                  </Pill>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">ราคาขาย / หน้าบัตร</dt>
                    <dd className="tabular-nums">
                      <span className="font-semibold">{money(r.askPriceSatang)}</span>
                      <span className="text-muted"> / {money(r.faceValueSatang)}</span>
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">% หน้าบัตร</dt>
                    <dd>
                      <PriceVsFace pricePct={r.pricePct} capPct={r.capPct} overCap={r.overCap} />
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">ผู้ขายได้รับ</dt>
                    <dd className="tabular-nums">{money(r.payoutSatang)}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">ที่มา</dt>
                    <dd>
                      <SourceBadge verified={r.verified} from={r.purchasedFrom} />
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">ผู้ขาย</dt>
                    <dd className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/m/users/${r.seller.id}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {r.seller.displayName}
                      </Link>
                      <StatusPill map={KYC_STATUS} value={r.seller.kycStatus} />
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-xs font-semibold text-muted">ส่งตรวจเมื่อ</dt>
                    <dd>{dateTime(r.createdAt)}</dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-muted">
                    หลักฐาน ({r.evidence.length})
                  </span>
                  {r.evidence.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {r.evidence.map((e) => (
                        <li
                          key={e.id}
                          className="flex flex-col rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs"
                        >
                          <span className="font-semibold">{EVIDENCE_KIND[e.kind] ?? e.kind}</span>
                          <span className="text-muted">
                            โดย{UPLOADER[e.uploadedBy] ?? e.uploadedBy} · {dateTime(e.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-sm text-danger">ยังไม่มีหลักฐานแนบ</span>
                  )}
                  {!r.evidence.some((e) => e.kind === 'TICKET_IMAGE') ? (
                    <span className="text-xs text-warning">ยังไม่มีภาพบัตร</span>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  <PendingAction label="เปิดดูหลักฐาน" prompt="13" variant="secondary" />
                  <PendingAction label="อนุมัติ ขึ้นขาย" prompt="13" />
                  <PendingAction label="ไม่อนุมัติ" prompt="13" variant="danger" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

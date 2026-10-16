import { Dropdown } from '@trionnext/ui/client';
import Link from 'next/link';

import {
  type Column,
  DataTable,
  Forbidden,
  ModuleHeader,
  Pill,
  type PillTone,
  Section,
  StatGrid,
} from '@/components/admin-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface AuditRow {
  id: string;
  actorType: string;
  actor: string | null;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
}

interface AuditRes {
  stats: {
    total: number;
    matched: number;
    last24h: number;
    entityTypes: { value: string; count: number }[];
    actorTypes: Record<string, number>;
  };
  data: AuditRow[];
}

const ACTOR: Record<string, { label: string; tone: PillTone }> = {
  ADMIN: { label: 'ทีมงาน', tone: 'primary' },
  USER: { label: 'ลูกค้า', tone: 'neutral' },
  SYSTEM: { label: 'ระบบ', tone: 'navy' },
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ actor?: string; entity?: string; from?: string; to?: string }>;
}) {
  const ctx = await moduleContext('audit-log');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const sp = await searchParams;
  const actor = sp.actor && ACTOR[sp.actor] ? sp.actor : '';
  const entity = (sp.entity ?? '').slice(0, 64);
  const from = sp.from && DAY.test(sp.from) ? sp.from : '';
  const to = sp.to && DAY.test(sp.to) ? sp.to : '';
  const qs = new URLSearchParams();
  if (actor) qs.set('actorType', actor);
  if (entity) qs.set('entityType', entity);
  if (from) qs.set('from', from);
  if (to) qs.set('to', to);
  let res: AuditRes;
  let invalid = false;
  try {
    res = await adminApi<AuditRes>(`/admin/audit-logs${qs.size ? `?${qs}` : ''}`);
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 400)) throw err;
    invalid = true;
    res = await adminApi<AuditRes>('/admin/audit-logs');
  }
  const s = res.stats;
  const filtered = !!(actor || entity || from || to);

  const columns: Column<AuditRow>[] = [
    {
      key: 'at',
      label: 'เวลา',
      render: (r) => (
        <Link
          href={`/m/audit-log/${r.id}`}
          className="whitespace-nowrap font-semibold text-primary hover:underline"
        >
          {dateTime(r.createdAt)}
        </Link>
      ),
    },
    {
      key: 'actor',
      label: 'ผู้กระทำ',
      render: (r) => (
        <span className="flex flex-col gap-1">
          <Pill tone={ACTOR[r.actorType]?.tone}>{ACTOR[r.actorType]?.label ?? r.actorType}</Pill>
          {r.actor ? <span className="break-all text-xs text-muted">{r.actor}</span> : null}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'การกระทำ',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span>,
    },
    {
      key: 'entity',
      label: 'Entity',
      wide: true,
      render: (r) => (
        <span className="flex flex-col gap-0.5">
          <span>{r.entityType}</span>
          <span className="break-all font-mono text-xs text-muted">{r.entityId}</span>
        </span>
      ),
    },
  ];

  const field =
    'min-h-11 rounded-full border border-line bg-surface px-4 text-sm focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <ModuleHeader ctx={ctx} />
      <StatGrid
        items={[
          { label: 'บันทึกทั้งหมด', value: s.total.toLocaleString('th-TH'), tone: 'primary' },
          { label: '24 ชม. ล่าสุด', value: s.last24h.toLocaleString('th-TH') },
          { label: 'โดยทีมงาน', value: (s.actorTypes.ADMIN ?? 0).toLocaleString('th-TH') },
          {
            label: 'ตรงตัวกรอง',
            value: s.matched.toLocaleString('th-TH'),
            hint: s.matched > res.data.length ? `แสดง ${res.data.length} รายการล่าสุด` : undefined,
          },
        ]}
      />
      <Section
        title="ค้นหา"
        sub="บันทึกเพิ่มได้อย่างเดียว แก้หรือลบไม่ได้ (REVOKE UPDATE/DELETE ที่ฐานข้อมูล)"
      >
        <form className="grid gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_auto] sm:items-end">
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            ผู้กระทำ
            <Dropdown
              name="actor"
              defaultValue={actor}
              className={field}
              options={[
                { value: '', label: 'ทุกผู้กระทำ' },
                ...Object.entries(ACTOR).map(([value, a]) => ({
                  value,
                  label: `${a.label} (${s.actorTypes[value] ?? 0})`,
                })),
              ]}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            Entity
            <Dropdown
              name="entity"
              defaultValue={entity}
              className={field}
              options={[
                { value: '', label: 'ทุก entity' },
                ...s.entityTypes.map((e) => ({ value: e.value, label: `${e.value} (${e.count})` })),
                ...(entity && !s.entityTypes.some((e) => e.value === entity) ? [{ value: entity, label: entity }] : []),
              ]}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            ตั้งแต่วันที่
            <input type="date" name="from" defaultValue={from} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
            ถึงวันที่
            <input type="date" name="to" defaultValue={to} className={field} />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-11 flex-1 rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
            >
              ค้นหา
            </button>
            {filtered ? (
              <Link
                href="/m/audit-log"
                className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2"
              >
                ล้าง
              </Link>
            ) : null}
          </div>
        </form>
        {invalid ? (
          <p role="alert" className="text-sm text-danger">
            ตัวกรองไม่ถูกต้อง — แสดงทั้งหมดแทน
          </p>
        ) : null}
        <DataTable
          columns={columns}
          rows={res.data}
          rowKey={(r) => r.id}
          empty={
            filtered
              ? 'ไม่พบบันทึกที่ตรงกับตัวกรอง'
              : 'ยังไม่มีบันทึก — ทุกการแก้ไขในหลังบ้าน (อนุมัติคืนเงิน, เปลี่ยน role, แก้ค่าตั้ง ฯลฯ) จะถูกบันทึกที่นี่พร้อมค่าก่อน/หลัง IP และ user agent เมื่อเปิดใช้ใน Prompt 03'
          }
        />
      </Section>
    </div>
  );
}

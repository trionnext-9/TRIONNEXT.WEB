import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DetailList, Forbidden, ModuleHeader, Pill, Section } from '@/components/admin-ui';
import { JsonBlock } from '@/components/system-ui';
import { adminApi } from '@/lib/admin-api';
import { ApiError } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { moduleContext } from '@/lib/module';

interface AuditDetail {
  id: string;
  actorType: string;
  actor: { name: string; email: string } | null;
  userId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

const ACTOR_LABEL: Record<string, string> = { ADMIN: 'ทีมงาน', USER: 'ลูกค้า', SYSTEM: 'ระบบ' };

/** key ที่ค่าเปลี่ยนระหว่าง before → after (ชั้นบนสุด) */
function changedKeys(before: unknown, after: unknown): string[] {
  const obj = (v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const b = obj(before);
  const a = obj(after);
  return [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => JSON.stringify(b[k]) !== JSON.stringify(a[k]),
  );
}

export default async function AuditDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await moduleContext('audit-log');
  if (ctx.level === 'none') return <Forbidden ctx={ctx} />;
  const { id } = await params;
  const r = await adminApi<AuditDetail>(`/admin/audit-logs/${encodeURIComponent(id)}`).catch(
    (err) => {
      if (err instanceof ApiError && err.status === 404) notFound();
      throw err;
    },
  );
  const changed = changedKeys(r.before, r.after);

  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <Link
        href="/m/audit-log"
        className="w-fit text-sm font-semibold text-primary hover:underline"
      >
        ← Audit log ทั้งหมด
      </Link>
      <ModuleHeader ctx={ctx} />
      <DetailList
        items={[
          {
            label: 'การกระทำ',
            value: <span className="font-mono text-sm font-semibold">{r.action}</span>,
          },
          { label: 'เวลา', value: dateTime(r.createdAt) },
          {
            label: 'ผู้กระทำ',
            value: (
              <span className="flex flex-wrap items-center gap-2">
                <Pill tone="primary">{ACTOR_LABEL[r.actorType] ?? r.actorType}</Pill>
                {r.actor ? `${r.actor.name} (${r.actor.email})` : (r.userId ?? '–')}
              </span>
            ),
          },
          {
            label: 'Entity',
            value: (
              <span className="break-all">
                {r.entityType} · <span className="font-mono text-xs">{r.entityId}</span>
              </span>
            ),
          },
          { label: 'IP', value: <span className="font-mono text-xs">{r.ip ?? '–'}</span> },
          {
            label: 'User agent',
            value: <span className="break-all text-xs">{r.userAgent ?? '–'}</span>,
          },
        ]}
      />
      <Section
        title="ค่าก่อน / หลัง"
        sub={
          changed.length
            ? `field ที่เปลี่ยน: ${changed.join(', ')}`
            : 'ค่าที่เป็นข้อมูลลับถูกซ่อนก่อนแสดง'
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-xs font-semibold text-muted">ก่อน (before)</span>
            <JsonBlock value={r.before} label="ค่าก่อนเปลี่ยน" />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-xs font-semibold text-muted">หลัง (after)</span>
            <JsonBlock value={r.after} label="ค่าหลังเปลี่ยน" />
          </div>
        </div>
      </Section>
    </div>
  );
}

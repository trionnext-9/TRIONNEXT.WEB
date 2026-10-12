import { type AdminRoleName } from '@trionnext/shared';
import { type ReactNode } from 'react';

import { Pill, type PillTone } from '@/components/admin-ui';
import { date } from '@/lib/format';
import { ROLE_INFO } from '@/lib/rbac-ui';

/**
 * ชิ้นส่วนเฉพาะหน้า "เนื้อหา & การตลาด" และ "ระบบ" (คูปอง, แจ้งเตือน, Banner, ทีมงาน, ตั้งค่า, Audit log)
 * ใช้ร่วมกับ admin-ui — ไม่แก้ admin-ui เอง
 */

/** สถานะตามช่วงเวลา (API คำนวณจาก Clock ของ server) */
export const SCHEDULE: Record<string, { label: string; tone: PillTone }> = {
  LIVE: { label: 'กำลังแสดง', tone: 'success' },
  UPCOMING: { label: 'ตั้งเวลาไว้', tone: 'primary' },
  EXPIRED: { label: 'หมดเวลา', tone: 'neutral' },
  INACTIVE: { label: 'ปิดอยู่', tone: 'danger' },
  EXHAUSTED: { label: 'ใช้ครบแล้ว', tone: 'warning' },
};

export function ScheduleTag({ state, live = 'กำลังแสดง' }: { state: string; live?: string }) {
  const s = SCHEDULE[state];
  return <Pill tone={s?.tone}>{state === 'LIVE' ? live : (s?.label ?? state)}</Pill>;
}

/** ช่วงเวลา เริ่ม – สิ้นสุด (เวลาไทย) */
export function Period({ from, to }: { from: string; to: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {date(from)} – {date(to)}
    </span>
  );
}

export const ORDER_TYPE: Record<string, string> = {
  AGENT: 'กดบัตรแทน',
  RENTAL: 'เช่ากล้อง',
  RESALE: 'ฝากขาย',
};

export function RoleBadges({ roles }: { roles: string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {roles.map((r) => {
        const info = ROLE_INFO[r as AdminRoleName];
        return (
          <span
            key={r}
            title={info?.summary}
            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${info?.tone ?? 'bg-surface-2 text-ink'}`}
          >
            {info?.label ?? r}
          </span>
        );
      })}
    </span>
  );
}

/** กล่องอธิบาย (เช่น กติกา broadcast / ทำไมตารางยังว่าง) */
export function InfoCard({
  title,
  children,
  tone = 'primary',
  actions,
}: {
  title: string;
  children: ReactNode;
  tone?: 'primary' | 'danger';
  actions?: ReactNode;
}) {
  const bg = tone === 'primary' ? 'bg-primary-soft' : 'bg-marquee-soft';
  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between ${bg}`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <div className="text-sm text-ink/80">{children}</div>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

/** แสดงค่า JSON (settings / before-after ของ audit) แบบอ่านง่าย ไม่ล้นจอ 360px */
export function JsonBlock({ value, label }: { value: unknown; label?: string }) {
  if (value == null)
    return <p className="rounded-xl bg-surface-2 p-3 text-xs text-muted">ไม่มีข้อมูล</p>;
  return (
    <pre
      aria-label={label}
      className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-navy p-4 font-mono text-xs leading-relaxed text-white"
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

/** ค่าของ setting ในตาราง: ตัวเลข/boolean/ข้อความสั้นแสดงตรงๆ ส่วน object/array เป็น JSON */
export function SettingValue({ value, masked }: { value: unknown; masked: boolean }) {
  if (masked) return <Pill tone="danger">ซ่อนค่า (ข้อมูลลับ)</Pill>;
  if (typeof value === 'boolean')
    return (
      <Pill tone={value ? 'success' : 'neutral'}>{value ? 'เปิด (true)' : 'ปิด (false)'}</Pill>
    );
  if (typeof value === 'number' || typeof value === 'string')
    return <span className="font-mono text-sm font-semibold tabular-nums">{String(value)}</span>;
  if (Array.isArray(value) && value.length === 0)
    return <span className="font-mono text-sm text-muted">[] (ว่าง)</span>;
  return (
    <code className="block max-w-xs whitespace-pre-wrap break-all font-mono text-xs">
      {JSON.stringify(value)}
    </code>
  );
}

/** โครงหน้าระหว่างโหลด (loading.tsx ของแต่ละเมนู) */
export function PageSkeleton() {
  return (
    <div className="flex max-w-6xl animate-pulse flex-col gap-8" aria-busy="true">
      <span className="sr-only">กำลังโหลดข้อมูล…</span>
      <div className="flex flex-col gap-2">
        <div className="h-3 w-24 rounded bg-surface-2" />
        <div className="h-8 w-64 rounded bg-surface-2" />
        <div className="h-4 w-80 max-w-full rounded bg-surface-2" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-2xl bg-surface-2" />
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-surface-2" />
    </div>
  );
}

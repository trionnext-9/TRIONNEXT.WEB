import Link from 'next/link';
import { type ReactNode } from 'react';

import { type ModuleContext } from '@/lib/module';
import { ROLE_INFO, rolesFor } from '@/lib/rbac-ui';

/**
 * ชิ้นส่วนหน้าหลังบ้านที่ใช้ร่วมกันทุกเมนู — ทุกหน้าใช้ชุดนี้ให้หน้าตาเหมือนกัน
 * ModuleHeader · Forbidden · StatGrid · DataTable · Pill · PendingAction · Section · DetailList · Empty
 */

export function Forbidden({ ctx }: { ctx: ModuleContext }) {
  return (
    <div className="flex max-w-xl flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-6">
      <span className="w-fit rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
        403 · ไม่มีสิทธิ์เข้าถึง
      </span>
      <h1 className="text-2xl font-bold tracking-tight">{ctx.module.label}</h1>
      <p className="text-muted">
        {!ctx.hidden
          ? `Role ของคุณ (${ctx.roles.map((r) => ROLE_INFO[r].label).join(', ')}) มองไม่เห็นเมนูนี้`
          : ctx.admin.teams.length
            ? `ทีมของคุณ (${ctx.admin.teams.map((t) => t.name).join(', ')}) ไม่ได้เปิดเมนูนี้ — ติดต่อ Super Admin ถ้าต้องใช้`
            : 'บัญชีของคุณยังไม่อยู่ทีมใด จึงยังไม่เห็นเมนูหลังบ้าน — ติดต่อ Super Admin ให้ใส่ทีม'}
      </p>
      {ctx.hidden ? null : (
        <p className="text-sm">
          <span className="font-semibold">Role ที่เข้าได้:</span>{' '}
          {rolesFor(ctx.module)
            .map((r) => ROLE_INFO[r].label)
            .join(', ')}
        </p>
      )}
      <Link
        href="/"
        className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
      >
        กลับหน้าหลักหลังบ้าน
      </Link>
    </div>
  );
}

/** หัวหน้า: กลุ่ม · ชื่อเมนู · คำอธิบาย · ระดับสิทธิ์ (+ ปุ่มด้านขวา) */
export function ModuleHeader({ ctx, actions }: { ctx: ModuleContext; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold text-muted">{ctx.module.group}</span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{ctx.module.label}</h1>
        <p className="text-sm text-muted">{ctx.module.desc}</p>
        {/* ป้ายสีเขียว "สิทธิ์เต็ม" เอาออกทุกเมนู (ผู้ใช้ขอ 2026-10-28) — เหลือเฉพาะป้ายสิทธิ์จำกัด ซึ่งบอกขอบเขตที่ทำได้ */}
        {ctx.level === 'full' ? null : (
          <span className="mt-1 w-fit rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning">
            สิทธิ์จำกัด: {ctx.notes.join(' · ')}
          </span>
        )}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function StatGrid({
  items,
}: {
  items: { label: string; value: ReactNode; hint?: string; tone?: 'primary' | 'danger' | 'navy' }[];
}) {
  const tone = { primary: 'text-primary', danger: 'text-danger', navy: 'text-ink' } as const;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((s) => (
        <li
          key={s.label}
          className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4"
        >
          <span className="text-xs font-semibold text-muted">{s.label}</span>
          <span className={`text-2xl font-bold tabular-nums ${tone[s.tone ?? 'navy']}`}>
            {s.value}
          </span>
          {s.hint ? <span className="text-xs text-muted">{s.hint}</span> : null}
        </li>
      ))}
    </ul>
  );
}

export interface Column<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right' | 'center';
  /** ซ่อนบนจอเล็ก */
  wide?: boolean;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  empty?: string;
}) {
  if (rows.length === 0) return <Empty text={empty ?? 'ยังไม่มีข้อมูล'} />;
  const align = { left: 'text-left', right: 'text-right', center: 'text-center' } as const;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full border-collapse text-sm">
        <thead className="bg-surface-2 text-xs text-muted">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`whitespace-nowrap px-4 py-3 font-semibold ${align[c.align ?? 'left']} ${c.wide ? 'hidden md:table-cell' : ''}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-t border-line align-top hover:bg-surface-2/60">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`px-4 py-3 ${align[c.align ?? 'left']} ${c.wide ? 'hidden md:table-cell' : ''}`}
                >
                  {c.render(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PILL = {
  neutral: 'bg-surface-2 text-ink',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-marquee-soft text-danger',
  navy: 'bg-navy text-white',
} as const;
export type PillTone = keyof typeof PILL;

export function Pill({ tone = 'neutral', children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${PILL[tone]}`}
    >
      {children}
    </span>
  );
}

/** ปุ่มของการกระทำที่ยังไม่เปิด — บอกตรงๆ ว่าเปิดใน Prompt ไหน (ไม่ทำปุ่มหลอกที่กดแล้วเหมือนสำเร็จ) */
export function PendingAction({
  label,
  prompt,
  variant = 'primary',
}: {
  label: string;
  prompt: string;
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  const v = {
    primary: 'bg-primary text-primary-ink',
    secondary: 'border border-primary text-primary',
    danger: 'bg-marquee text-navy',
  }[variant];
  return (
    <button
      type="button"
      disabled
      title={`เปิดใช้ใน Prompt ${prompt}`}
      className={`inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-full px-4 text-sm font-semibold opacity-60 ${v}`}
    >
      {label}
      <span className="rounded-full bg-black/10 px-2 py-0.5 text-[10px] font-semibold">
        P{prompt}
      </span>
    </button>
  );
}

export function Section({
  title,
  sub,
  children,
  actions,
}: {
  title: string;
  sub?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">{title}</h2>
          {sub ? <p className="text-xs text-muted">{sub}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 rounded-2xl border border-line bg-surface p-5 text-sm sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col gap-0.5">
          <dt className="text-xs font-semibold text-muted">{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
      {text}
    </p>
  );
}

/** แถบตัวกรองแบบลิงก์ (?status=...) */
export function FilterTabs({
  base,
  param,
  current,
  options,
}: {
  base: string;
  param: string;
  current: string;
  options: { value: string; label: string; count?: number }[];
}) {
  return (
    <nav aria-label="ตัวกรอง" className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === current;
        const href = o.value ? `${base}?${param}=${encodeURIComponent(o.value)}` : base;
        return (
          <Link
            key={o.value || 'all'}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
              active
                ? 'border-primary bg-primary text-primary-ink'
                : 'border-line bg-surface hover:bg-surface-2'
            }`}
          >
            {o.label}
            {o.count != null ? <span className="tabular-nums opacity-70">{o.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

import { Button } from '@trionnext/ui';
import { type ReactNode } from 'react';

import { Link } from '@/i18n/navigation';

/** ส่วนประกอบที่ใช้ร่วมกันในหน้า "บัญชีของฉัน" (Server Components, อ่านอย่างเดียว) */

export function PageHeader({ title, intro, aside }: { title: string; intro?: string; aside?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        {intro ? <p className="max-w-[65ch] text-sm text-muted">{intro}</p> : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** แท็บแบบลิงก์ (?tab=) — ทำงานได้โดยไม่ต้องมี JS */
export function TabNav({
  label,
  base,
  current,
  tabs,
}: {
  label: string;
  base: string;
  current: string;
  tabs: { key: string; label: string; count?: number }[];
}) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={`${base}?tab=${tab.key}`}
          aria-current={tab.key === current ? 'page' : undefined}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
            tab.key === current ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface hover:bg-surface-2'
          }`}
        >
          {tab.label}
          {tab.count != null ? <span className="font-mono text-xs opacity-70">{tab.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

/** ปุ่มของขั้นตอนที่ยังไม่เปิดใช้ — ปิดไว้พร้อมบอกว่าจะเปิดเมื่อไร (ไม่ทำปุ่มหลอก) */
export function PendingButton({
  id,
  label,
  note,
  variant = 'secondary',
  className,
}: {
  id: string;
  label: string;
  note: string;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <Button variant={variant} disabled aria-describedby={`${id}-note`} className="w-full sm:w-auto">
        {label}
      </Button>
      <p id={`${id}-note`} className="text-xs text-muted">
        {note}
      </p>
    </div>
  );
}

export function StatTile({ label, value, hint, tone = 'neutral' }: { label: string; value: string; hint?: string; tone?: 'neutral' | 'primary' | 'marquee' }) {
  const ring = tone === 'primary' ? 'border-primary/40 bg-primary-soft' : tone === 'marquee' ? 'border-marquee/40 bg-marquee-soft' : 'border-line bg-surface';
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-lg border p-4 ${ring}`}>
      <span className="text-xs font-semibold text-muted">{label}</span>
      <span className="truncate font-display text-2xl font-bold tabular-nums">{value}</span>
      {hint ? <span className="text-xs text-muted">{hint}</span> : null}
    </div>
  );
}

/** รายการ label/value แบบสองคอลัมน์ (มือถือเรียงลงมา) */
export function InfoList({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(8rem,auto)_minmax(0,1fr)]">
      {rows.map((r) => (
        <div key={r.label} className="contents">
          <dt className="text-muted">{r.label}</dt>
          <dd className="min-w-0 break-words font-medium">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SectionCard({ id, title, children, action }: { id: string; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="font-display text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** ข้อความแจ้งเตือนในหน้า (info / warning) */
export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warning'; title?: string; children: ReactNode }) {
  return (
    <div
      role="note"
      className={`flex flex-col gap-1 rounded-lg border p-4 text-sm ${
        tone === 'warning' ? 'border-warning/40 bg-warning-soft' : 'border-primary/30 bg-primary-soft'
      }`}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className="text-ink/80">{children}</div>
    </div>
  );
}

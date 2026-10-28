import Link from 'next/link';
import { type ReactNode } from 'react';

import { Pill, type PillTone } from '@/components/admin-ui';
import { dateTime, money } from '@/lib/format';

/**
 * ชิ้นส่วนเฉพาะกลุ่ม "งานกดบัตร" (คำขอ, planner, console, ตรวจผล, บัญชีที่ใช้กด, ส่งมอบ, บัตร, งาน, แพลตฟอร์ม)
 * ป้ายสถานะภาษาไทย · ตัวกรองหลายพารามิเตอร์ · การ์ดเงื่อนไข 1–4 · timeline · แถบ capacity · loading/error
 */

type Label = { label: string; tone: PillTone };

/**
 * ชื่อสถานะคำขอฝากกด (หลังบ้าน) — ใช้ทั้งป้ายในตารางและตัวกรองสถานะ ลำดับ = ลำดับของ state machine (docs/05 §1.7)
 * ผู้ใช้ให้กลับเป็นชื่อเดิม เปลี่ยนเฉพาะ CONFIRMED เป็น "ชำระแล้ว (รอมอบหมาย)" (2026-10-28)
 */
export const REQUEST_STATUS: Record<string, Label> = {
  DRAFT: { label: 'ร่าง', tone: 'neutral' },
  QUOTE_PENDING: { label: 'รอเสนอราคา', tone: 'warning' },
  QUOTED: { label: 'เสนอราคาแล้ว', tone: 'primary' },
  REJECTED: { label: 'รับคำขอไม่ได้', tone: 'danger' },
  PENDING_PAYMENT: { label: 'รอชำระเงิน', tone: 'warning' },
  EXPIRED: { label: 'หมดเวลาชำระ', tone: 'neutral' },
  CONFIRMED: { label: 'ชำระแล้ว (รอมอบหมาย)', tone: 'warning' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  ASSIGNED: { label: 'มอบหมายแล้ว', tone: 'primary' },
  IN_PROGRESS: { label: 'กำลังกด', tone: 'primary' },
  RESULT_SUBMITTED: { label: 'รอตรวจผล', tone: 'warning' },
  SECURED: { label: 'ได้บัตรแล้ว', tone: 'success' },
  FAILED: { label: 'กดไม่สำเร็จ', tone: 'danger' },
  DELIVERED: { label: 'ส่งมอบแล้ว', tone: 'success' },
  DISPUTED: { label: 'มีข้อพิพาท', tone: 'danger' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'navy' },
  REFUNDED: { label: 'คืนเงินแล้ว', tone: 'neutral' },
};

export const LISTING_STATUS: Record<string, Label> = {
  DRAFT: { label: 'ร่าง', tone: 'neutral' },
  COMING_SOON: { label: 'เร็วๆ นี้ (ประกาศล่วงหน้า)', tone: 'navy' },
  OPEN: { label: 'เปิดรับคำขอ', tone: 'success' },
  FULL: { label: 'เต็ม (Waitlist)', tone: 'warning' },
  CLOSED: { label: 'ปิดรับแล้ว', tone: 'primary' },
  ENDED: { label: 'จบงานแล้ว', tone: 'neutral' },
  CANCELLED: { label: 'ยกเลิกงาน', tone: 'danger' },
};

export const TICKET_STATUS: Record<string, Label> = {
  HELD_BY_COMPANY: { label: 'อยู่ในบัญชีบริษัท · รอส่งมอบ', tone: 'warning' },
  DELIVERED: { label: 'ส่งมอบแล้ว', tone: 'success' },
  LISTED_FOR_RESALE: { label: 'ลงฝากขาย', tone: 'primary' },
  TRANSFERRED_OUT: { label: 'ขายต่อแล้ว', tone: 'navy' },
  CANCELLED: { label: 'ยกเลิก', tone: 'danger' },
};

export const REVIEW_STATUS: Record<string, Label> = {
  PENDING: { label: 'รอตรวจ', tone: 'warning' },
  APPROVED: { label: 'ตรวจผ่าน', tone: 'success' },
  RETURNED: { label: 'ตีกลับให้แก้', tone: 'danger' },
};

export const OUTCOME: Record<string, Label> = {
  SECURED_RANK: { label: 'ได้ตามเงื่อนไข', tone: 'success' },
  FAILED: { label: 'ไม่สำเร็จ', tone: 'danger' },
};

export const BOOKING_METHOD: Record<string, string> = {
  COMPANY_ACCOUNT: 'บัญชีบริษัท',
  CUSTOMER_ACCOUNT: 'บัญชีลูกค้า',
  PHYSICAL: 'บัตรกระดาษ',
};

export const DELIVERY_METHOD: Record<string, string> = {
  TRANSFER: 'โอนบัตร',
  IN_CUSTOMER_ACCOUNT: 'อยู่ในบัญชีลูกค้า',
  EFILE: 'ไฟล์ E-ticket',
  PHYSICAL_SHIP: 'จัดส่งบัตรกระดาษ',
  PHYSICAL_MEETUP: 'นัดรับบัตร',
};

export const EVENT_TYPE: Record<string, string> = {
  CONCERT: 'คอนเสิร์ต',
  FESTIVAL: 'เทศกาล',
  SPORT: 'กีฬา',
  EXHIBITION: 'นิทรรศการ',
  OTHER: 'อื่นๆ',
};

export function StatusPill({ map, value }: { map: Record<string, Label>; value: string }) {
  const s = map[value];
  return <Pill tone={s?.tone ?? 'neutral'}>{s?.label ?? value}</Pill>;
}

export const methodLabel = (m: string | null | undefined, map = BOOKING_METHOD) =>
  m ? (map[m] ?? m) : '–';

/** ลิงก์ตัวกรองที่เก็บพารามิเตอร์อื่นไว้ (FilterTabs ของส่วนกลางรองรับพารามิเตอร์เดียว) */
export function QueryTabs({
  base,
  params,
  param,
  label,
  options,
}: {
  base: string;
  params: Record<string, string | undefined>;
  param: string;
  label: string;
  options: { value: string; label: string; count?: number }[];
}) {
  const current = params[param] ?? '';
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-muted">{label}</span>
      {options.map((o) => {
        const next = new URLSearchParams();
        for (const [k, v] of Object.entries({ ...params, [param]: o.value })) if (v) next.set(k, v);
        const qs = next.toString();
        const active = o.value === current;
        return (
          <Link
            key={o.value || 'all'}
            href={qs ? `${base}?${qs}` : base}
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

export interface Preference {
  rank: number;
  showtime: { id: string; label: string | null; startsAt: string } | null;
  zone: { id: string; name: string; faceValueSatang: number } | null;
  quantity: number;
  maxPricePerTicketSatang: number;
  seatsTogether: boolean;
  allowPartial: boolean;
  minQuantity: number | null;
  note: string | null;
}

/** เงื่อนไข 1–4 ตามลำดับที่ลูกค้าเรียง — ทีมงานกดจากข้อ 1 ลงไป */
export function PreferenceList({
  items,
  matchedRank,
  compact,
}: {
  items: Preference[];
  matchedRank?: number | null;
  compact?: boolean;
}) {
  if (items.length === 0)
    return <p className="text-sm text-muted">ไม่มีเงื่อนไข (คำขอ Custom รอเสนอราคา)</p>;
  return (
    <ol className={`grid gap-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>
      {items.map((p) => {
        const hit = matchedRank === p.rank;
        return (
          <li
            key={p.rank}
            className={`flex flex-col gap-1 rounded-2xl border p-3 text-sm ${
              hit ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex size-7 items-center justify-center rounded-full text-xs font-bold ${
                  hit ? 'bg-primary text-primary-ink' : 'bg-navy text-white'
                }`}
                aria-label={`เงื่อนไขที่ ${p.rank}`}
              >
                {p.rank}
              </span>
              {hit ? <Pill tone="primary">ได้ข้อนี้</Pill> : null}
            </div>
            <span className="font-semibold">
              {p.zone?.name ?? 'โซนใดก็ได้ในช่วงราคา'}
              <span className="font-normal text-muted"> × {p.quantity} ใบ</span>
            </span>
            <span className="text-xs text-muted">
              {p.showtime
                ? `${p.showtime.label ?? 'รอบ'} · ${dateTime(p.showtime.startsAt)}`
                : 'ทุกรอบ'}
            </span>
            <span className="text-xs">
              สูงสุด{' '}
              <span className="font-semibold tabular-nums">{money(p.maxPricePerTicketSatang)}</span>
              /ใบ
              {p.zone ? (
                <span className="text-muted"> (หน้าบัตร {money(p.zone.faceValueSatang)})</span>
              ) : null}
            </span>
            <span className="flex flex-wrap gap-1 pt-1">
              {p.seatsTogether ? <Pill>นั่งติดกัน</Pill> : null}
              {p.allowPartial ? (
                <Pill>รับบางใบได้{p.minQuantity ? ` (ขั้นต่ำ ${p.minQuantity})` : ''}</Pill>
              ) : null}
            </span>
            {p.note ? <span className="text-xs text-muted">“{p.note}”</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function Timeline({
  items,
}: {
  items: { at: string; label: string; tone: 'neutral' | 'primary' | 'success' | 'danger' }[];
}) {
  const dot = {
    neutral: 'bg-muted',
    primary: 'bg-primary',
    success: 'bg-success',
    danger: 'bg-marquee',
  } as const;
  return (
    <ol className="flex flex-col gap-0 rounded-2xl border border-line bg-surface p-5">
      {items.map((t, i) => (
        <li key={`${t.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
          {i < items.length - 1 ? (
            <span aria-hidden className="absolute left-[5px] top-4 h-full w-px bg-line" />
          ) : null}
          <span aria-hidden className={`mt-1.5 size-[11px] shrink-0 rounded-full ${dot[t.tone]}`} />
          <div className="flex flex-col">
            <span className="text-sm font-semibold">{t.label}</span>
            <span className="text-xs text-muted">{dateTime(t.at)}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** แถบ capacity: ใช้ไป / ทั้งหมด */
export function Meter({ used, total, label }: { used: number; total: number; label: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  return (
    <div className="flex min-w-28 flex-col gap-1">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={used}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className={`h-full rounded-full ${pct >= 100 ? 'bg-marquee' : 'bg-primary'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs tabular-nums text-muted">
        {used}/{total} · เหลือ {Math.max(0, total - used)}
      </span>
    </div>
  );
}

/** กล่องหมายเหตุ (ข้อจำกัดสิทธิ์ / กฎธุรกิจที่ต้องเห็นบนหน้า) */
export function Note({
  children,
  tone = 'primary',
}: {
  children: ReactNode;
  tone?: 'primary' | 'danger';
}) {
  return (
    <p
      className={`rounded-2xl px-4 py-3 text-sm ${
        tone === 'danger' ? 'bg-marquee-soft text-ink' : 'bg-primary-soft text-ink'
      }`}
    >
      {children}
    </p>
  );
}

export function OpsLoading() {
  return (
    <div className="flex max-w-6xl flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">กำลังโหลดข้อมูล…</span>
      <div className="h-8 w-56 animate-pulse rounded-full bg-surface-2" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-surface-2" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}

export function OpsError({ retry }: { retry: () => void }) {
  return (
    <div className="flex max-w-xl flex-col gap-3 rounded-[1.5rem] border border-line bg-surface p-6">
      <span className="w-fit rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
        โหลดข้อมูลไม่สำเร็จ
      </span>
      <p className="text-sm text-muted">
        ระบบดึงข้อมูลหน้านี้ไม่ได้ชั่วคราว ลองใหม่อีกครั้ง หากยังไม่ได้ให้แจ้งทีมเทคนิค
      </p>
      <button
        type="button"
        onClick={retry}
        className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink"
      >
        ลองใหม่
      </button>
    </div>
  );
}

import { type ReactNode } from 'react';

import { Pill, type PillTone } from '@/components/admin-ui';

/**
 * ชิ้นส่วนเฉพาะหน้าการเงินหลังบ้าน (ออเดอร์ / ชำระเงิน / คืนเงิน / payout / กระทบยอด / ปรับยอด / รายงาน)
 * ป้ายสถานะภาษาไทย + ตัวช่วยสร้างตัวกรอง — เงินทุกค่าเป็นสตางค์ แปลงด้วย money() ที่ชั้นแสดงผลเท่านั้น
 */

export type StatusMap = Record<string, { label: string; tone: PillTone }>;

export const ORDER_STATUS: StatusMap = {
  PENDING_PAYMENT: { label: 'รอชำระ', tone: 'warning' },
  PAID: { label: 'ชำระแล้ว', tone: 'success' },
  FULFILLED: { label: 'ส่งมอบแล้ว', tone: 'primary' },
  EXPIRED: { label: 'หมดเวลาชำระ', tone: 'neutral' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  REFUND_REQUESTED: { label: 'ขอคืนเงิน', tone: 'warning' },
  PARTIALLY_REFUNDED: { label: 'คืนเงินบางส่วน', tone: 'primary' },
  REFUNDED: { label: 'คืนเงินแล้ว', tone: 'danger' },
};

export const ORDER_TYPE: Record<string, string> = {
  AGENT: 'ฝากกดบัตร',
  RENTAL: 'เช่ากล้อง',
  RESALE: 'ซื้อบัตรฝากขาย',
};

export const ORDER_PURPOSE: Record<string, string> = {
  AGENT_REQUEST: 'ค่าบัตรสูงสุด + ค่าบริการ',
  AGENT_TOPUP: 'จ่ายส่วนต่างทางเลือก',
  RENTAL: 'ค่าเช่า + มัดจำ',
  RENTAL_EXTENSION: 'ต่อเวลาเช่า',
  RENTAL_DAMAGE: 'ค่าเสียหาย',
  RESALE: 'ซื้อบัตรฝากขาย',
  PRIMARY: 'ออเดอร์หลัก',
};

export const PAYMENT_STATUS: StatusMap = {
  PENDING: { label: 'รอชำระ', tone: 'warning' },
  REQUIRES_ACTION: { label: 'รอยืนยัน (3DS/QR)', tone: 'warning' },
  SUCCEEDED: { label: 'สำเร็จ', tone: 'success' },
  FAILED: { label: 'ไม่สำเร็จ', tone: 'danger' },
  EXPIRED: { label: 'หมดเวลา', tone: 'neutral' },
};

export const EVENT_PROCESSING: StatusMap = {
  PROCESSED: { label: 'ประมวลผลแล้ว', tone: 'success' },
  PENDING: { label: 'รอประมวลผล', tone: 'warning' },
  ERROR: { label: 'ผิดพลาด', tone: 'danger' },
};

export const REFUND_STATUS: StatusMap = {
  REQUESTED: { label: 'รออนุมัติ', tone: 'warning' },
  APPROVED: { label: 'อนุมัติแล้ว', tone: 'primary' },
  REJECTED: { label: 'ไม่อนุมัติ', tone: 'neutral' },
  PROCESSING: { label: 'กำลังคืน', tone: 'primary' },
  SUCCEEDED: { label: 'คืนสำเร็จ', tone: 'success' },
  FAILED: { label: 'คืนไม่สำเร็จ', tone: 'danger' },
};

export const PAYOUT_STATUS: StatusMap = {
  REQUESTED: { label: 'รออนุมัติ', tone: 'warning' },
  APPROVED: { label: 'อนุมัติแล้ว', tone: 'primary' },
  PROCESSING: { label: 'กำลังโอน', tone: 'primary' },
  PAID: { label: 'โอนแล้ว', tone: 'success' },
  REJECTED: { label: 'ไม่อนุมัติ', tone: 'neutral' },
  FAILED: { label: 'โอนไม่สำเร็จ', tone: 'danger' },
};

export const ADJUSTMENT_STATUS: StatusMap = {
  REQUESTED: { label: 'รออนุมัติ', tone: 'warning' },
  APPROVED: { label: 'อนุมัติแล้ว', tone: 'success' },
  REJECTED: { label: 'ไม่อนุมัติ', tone: 'neutral' },
};

export const BOOKING_STATUS: StatusMap = {
  DRAFT: { label: 'ร่าง', tone: 'neutral' },
  QUOTE_PENDING: { label: 'รอประเมินราคา', tone: 'warning' },
  QUOTED: { label: 'เสนอราคาแล้ว', tone: 'primary' },
  REJECTED: { label: 'ปฏิเสธ', tone: 'neutral' },
  PENDING_PAYMENT: { label: 'รอชำระ', tone: 'warning' },
  EXPIRED: { label: 'หมดเวลา', tone: 'neutral' },
  CONFIRMED: { label: 'ยืนยันแล้ว', tone: 'primary' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  ASSIGNED: { label: 'มอบหมายแล้ว', tone: 'primary' },
  IN_PROGRESS: { label: 'กำลังกด', tone: 'primary' },
  NEEDS_CUSTOMER_DECISION: { label: 'รอลูกค้าตัดสินใจ', tone: 'warning' },
  RESULT_SUBMITTED: { label: 'รอตรวจผล', tone: 'warning' },
  SECURED: { label: 'ได้บัตร', tone: 'success' },
  FAILED: { label: 'กดไม่สำเร็จ', tone: 'danger' },
  DELIVERED: { label: 'ส่งมอบแล้ว', tone: 'success' },
  DISPUTED: { label: 'มีข้อพิพาท', tone: 'danger' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'success' },
  REFUNDED: { label: 'คืนเงินแล้ว', tone: 'neutral' },
};

export const RENTAL_STATUS: StatusMap = {
  PENDING_PAYMENT: { label: 'รอชำระ', tone: 'warning' },
  CONFIRMED: { label: 'ยืนยันแล้ว', tone: 'primary' },
  READY_FOR_PICKUP: { label: 'พร้อมรับ', tone: 'primary' },
  ACTIVE: { label: 'กำลังเช่า', tone: 'success' },
  OVERDUE: { label: 'เกินกำหนดคืน', tone: 'danger' },
  RETURNED: { label: 'คืนแล้ว', tone: 'primary' },
  INSPECTED: { label: 'ตรวจแล้ว', tone: 'primary' },
  DAMAGE_CLAIM: { label: 'เคลมความเสียหาย', tone: 'danger' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'success' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  EXPIRED: { label: 'หมดเวลา', tone: 'neutral' },
};

export const RESALE_STATUS: StatusMap = {
  DRAFT: { label: 'ร่าง', tone: 'neutral' },
  PENDING_REVIEW: { label: 'รอตรวจ', tone: 'warning' },
  LISTED: { label: 'วางขาย', tone: 'primary' },
  REJECTED: { label: 'ไม่ผ่าน', tone: 'neutral' },
  RESERVED: { label: 'ถูกจอง', tone: 'warning' },
  SOLD: { label: 'ขายแล้ว', tone: 'success' },
  DELIVERED: { label: 'ส่งมอบแล้ว', tone: 'success' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'success' },
  DISPUTED: { label: 'มีข้อพิพาท', tone: 'danger' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  EXPIRED: { label: 'หมดอายุ', tone: 'neutral' },
  REFUNDED: { label: 'คืนเงินแล้ว', tone: 'neutral' },
};

export function StatusPill({ map, value }: { map: StatusMap; value: string }) {
  const s = map[value];
  return <Pill tone={s?.tone ?? 'neutral'}>{s?.label ?? value}</Pill>;
}

/** ตัวเลือก FilterTabs: "ทั้งหมด" + ทุกสถานะใน map พร้อมจำนวน (สถานะที่เป็น 0 ซ่อน ยกเว้นตัวที่กำลังเลือก) */
export function statusOptions(
  map: StatusMap,
  counts: Record<string, number>,
  total: number,
  current: string,
) {
  return [
    { value: '', label: 'ทั้งหมด', count: total },
    ...Object.entries(map)
      .filter(([k]) => (counts[k] ?? 0) > 0 || k === current)
      .map(([k, v]) => ({ value: k, label: v.label, count: counts[k] ?? 0 })),
  ];
}

/** กล่องหมายเหตุ (กฎ maker–checker, ที่มาของตัวเลข, ฟีเจอร์ที่ยังไม่เปิด) */
export function Note({
  tone = 'primary',
  title,
  children,
}: {
  tone?: 'primary' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
}) {
  const t = {
    primary: 'border-primary/30 bg-primary-soft',
    warning: 'border-warning/30 bg-warning-soft',
    danger: 'border-danger/30 bg-marquee-soft',
  }[tone];
  return (
    <div className={`rounded-2xl border p-4 text-sm text-ink ${t}`}>
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      <div className="flex flex-col gap-1 text-ink/80">{children}</div>
    </div>
  );
}

/** แถบเปอร์เซ็นต์แนวนอน (ค่าตัวเลขอยู่ในข้อความเสมอ ไม่พึ่งสีอย่างเดียว) */
export function RateBar({ pct, label }: { pct: number | null; label: string }) {
  const w = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  return (
    <div className="flex min-w-32 items-center gap-2">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
        aria-valuetext={pct == null ? 'ยังไม่มีข้อมูล' : `${pct}%`}
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${w}%` }} />
      </div>
      <span className="w-14 text-right text-xs font-semibold tabular-nums">
        {pct == null ? '–' : `${pct}%`}
      </span>
    </div>
  );
}

export const pct = (v: number | null) => (v == null ? '–' : `${v}%`);

/** ข้อความ "ยังไม่มีข้อมูล" แบบอธิบายว่าจะมีอะไรมาแสดง */
export function EmptyExplain({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center">
      <p className="text-sm font-semibold">{title}</p>
      <div className="max-w-prose text-sm text-muted">{children}</div>
    </div>
  );
}

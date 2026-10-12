import { type ReactNode } from 'react';

import { Pill, type PillTone } from '@/components/admin-ui';

/**
 * ชิ้นส่วนเฉพาะหน้า KYC / เช่ากล้อง / ฝากขาย / ข้อพิพาท
 * (ป้ายสถานะภาษาไทย, กล่องหมายเหตุนโยบาย, empty state ที่บอกว่าจะมีอะไรมาแสดง)
 */

export type LabelMap = Record<string, { label: string; tone: PillTone }>;

export const KYC_STATUS: LabelMap = {
  NONE: { label: 'ยังไม่ส่ง', tone: 'neutral' },
  PENDING: { label: 'รอตรวจ', tone: 'warning' },
  APPROVED: { label: 'ผ่าน', tone: 'success' },
  REJECTED: { label: 'ไม่ผ่าน', tone: 'danger' },
};

export const UNIT_STATUS: LabelMap = {
  AVAILABLE: { label: 'พร้อมให้เช่า', tone: 'success' },
  MAINTENANCE: { label: 'ซ่อมบำรุง', tone: 'warning' },
  RETIRED: { label: 'ปลดระวาง', tone: 'neutral' },
};

export const RENTAL_STATUS: LabelMap = {
  PENDING_PAYMENT: { label: 'รอชำระเงิน', tone: 'neutral' },
  CONFIRMED: { label: 'ยืนยันแล้ว', tone: 'primary' },
  READY_FOR_PICKUP: { label: 'พร้อมรับเครื่อง', tone: 'primary' },
  ACTIVE: { label: 'กำลังเช่า', tone: 'success' },
  OVERDUE: { label: 'เลยกำหนดคืน', tone: 'danger' },
  RETURNED: { label: 'คืนแล้ว รอตรวจ', tone: 'warning' },
  INSPECTED: { label: 'ตรวจสภาพแล้ว', tone: 'primary' },
  DAMAGE_CLAIM: { label: 'เรียกค่าเสียหาย', tone: 'danger' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'success' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  EXPIRED: { label: 'หมดเวลาชำระ', tone: 'neutral' },
};

export const RESALE_STATUS: LabelMap = {
  DRAFT: { label: 'ร่าง', tone: 'neutral' },
  PENDING_REVIEW: { label: 'รอตรวจ', tone: 'warning' },
  LISTED: { label: 'กำลังขาย', tone: 'primary' },
  REJECTED: { label: 'ไม่ผ่านการตรวจ', tone: 'danger' },
  RESERVED: { label: 'ติดจอง', tone: 'warning' },
  SOLD: { label: 'ขายแล้ว รอส่งมอบ', tone: 'primary' },
  DELIVERED: { label: 'ส่งมอบแล้ว', tone: 'primary' },
  COMPLETED: { label: 'เสร็จสิ้น', tone: 'success' },
  DISPUTED: { label: 'มีข้อพิพาท', tone: 'danger' },
  CANCELLED: { label: 'ยกเลิก', tone: 'neutral' },
  EXPIRED: { label: 'หมดอายุ', tone: 'neutral' },
  REFUNDED: { label: 'คืนเงินผู้ซื้อ', tone: 'neutral' },
};

export const DISPUTE_STATUS: LabelMap = {
  OPEN: { label: 'เปิดใหม่', tone: 'danger' },
  UNDER_REVIEW: { label: 'กำลังพิจารณา', tone: 'warning' },
  RESOLVED_BUYER: { label: 'ตัดสินให้ผู้ซื้อ/ลูกค้า', tone: 'success' },
  RESOLVED_SELLER: { label: 'ตัดสินให้ผู้ขาย', tone: 'success' },
  CLOSED: { label: 'ปิดแล้ว', tone: 'neutral' },
};

export const DISPUTE_KIND: LabelMap = {
  RESALE: { label: 'ฝากขาย', tone: 'primary' },
  RENTAL: { label: 'เช่ากล้อง', tone: 'navy' },
  BOOKING: { label: 'ฝากกดบัตร', tone: 'warning' },
  OTHER: { label: 'อื่นๆ', tone: 'neutral' },
};

export const PRODUCT_TYPE: Record<string, string> = {
  CAMERA: 'กล้อง',
  LENS: 'เลนส์',
  PHONE: 'มือถือ',
  ACCESSORY_KIT: 'ชุดอุปกรณ์',
};

export const EVIDENCE_KIND: Record<string, string> = {
  PURCHASE_PROOF: 'หลักฐานการซื้อ',
  TICKET_IMAGE: 'ภาพบัตร',
  DELIVERY_PROOF: 'หลักฐานส่งมอบ',
};

export const UPLOADER: Record<string, string> = {
  SELLER: 'ผู้ขาย',
  BUYER: 'ผู้ซื้อ',
  ADMIN: 'ทีมงาน',
};

export function StatusPill({ map, value }: { map: LabelMap; value: string }) {
  const s = map[value];
  return <Pill tone={s?.tone ?? 'neutral'}>{s?.label ?? value}</Pill>;
}

/** ตัวเลือก FilterTabs จากตารางป้ายสถานะ + จำนวนต่อสถานะ (ซ่อนสถานะที่เป็น 0 ยกเว้นตัวที่กำลังเลือก) */
export function statusOptions(
  map: LabelMap,
  counts: Record<string, number>,
  current: string,
  allLabel = 'ทั้งหมด',
  always: string[] = [],
) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return [
    { value: '', label: allLabel, count: total },
    ...Object.entries(map)
      .filter(([k]) => (counts[k] ?? 0) > 0 || k === current || always.includes(k))
      .map(([k, v]) => ({ value: k, label: v.label, count: counts[k] ?? 0 })),
  ];
}

/** กล่องหมายเหตุนโยบาย (PDPA, ขอบเขตสิทธิ์) */
export function PolicyNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="flex flex-col gap-1 rounded-2xl border border-primary/30 bg-primary-soft/50 p-4 text-sm">
      <span className="font-semibold text-primary">{title}</span>
      <div className="text-ink/80">{children}</div>
    </aside>
  );
}

/** Empty state ที่บอกว่าเมื่อมีข้อมูลจะเห็นอะไร */
export function GuidedEmpty({
  title,
  points,
  footer,
}: {
  title: string;
  points: string[];
  footer?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line p-6 text-sm">
      <p className="font-semibold">{title}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-muted">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {footer}
    </div>
  );
}

/** ราคาขายเทียบราคาหน้าบัตร (% และเพดาน) */
export function PriceVsFace({
  pricePct,
  capPct,
  overCap,
}: {
  pricePct: number;
  capPct: number;
  overCap: boolean;
}) {
  const tone = overCap ? 'text-danger' : pricePct > 100 ? 'text-warning' : 'text-success';
  return (
    <span className="flex flex-col">
      <span className={`font-semibold tabular-nums ${tone}`}>{pricePct}%</span>
      <span className="text-xs text-muted">
        {overCap ? `เกินเพดาน ${capPct}%` : `เพดาน ${capPct}%`}
      </span>
    </span>
  );
}

/** ป้ายแหล่งที่มาของบัตรฝากขาย */
export function SourceBadge({ verified, from }: { verified: boolean; from: string | null }) {
  return verified ? (
    <Pill tone="primary">✓ Verified by Trion Next</Pill>
  ) : (
    <span className="flex flex-col gap-0.5">
      <Pill tone="neutral">ซื้อเอง (ภายนอก)</Pill>
      {from ? <span className="text-xs text-muted">จาก {from}</span> : null}
    </span>
  );
}

/** แถวรายการฝากขายจาก /admin/resale-listings และ /admin/resale-review */
export interface ResaleRow {
  id: string;
  source: 'VIA_TRION' | 'EXTERNAL';
  verified: boolean;
  status: string;
  event: { id: string; title: string; venue: string };
  showtime: { id: string; startsAt: string; label: string | null };
  section: string;
  row: string | null;
  seat: string | null;
  quantity: number;
  faceValueSatang: number;
  askPriceSatang: number;
  sellerFeeSatang: number;
  buyerFeeSatang: number;
  payoutSatang: number;
  pricePct: number;
  capPct: number;
  overCap: boolean;
  purchasedFrom: string | null;
  rejectReason: string | null;
  cancelledBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  seller: { id: string; displayName: string; kycStatus: string };
  evidenceCount: number;
}

export const seatText = (r: Pick<ResaleRow, 'section' | 'row' | 'seat' | 'quantity'>) =>
  [r.section, r.row ? `แถว ${r.row}` : null, r.seat ? `ที่นั่ง ${r.seat}` : null]
    .filter(Boolean)
    .join(' · ') + (r.quantity > 1 ? ` (ชุด ${r.quantity} ใบ)` : '');

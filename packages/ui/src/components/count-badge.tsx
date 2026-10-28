import { cn } from '../cn';

/**
 * ตัวเลขงานค้างบนแถบเมนู (ผู้ใช้ขอ 2026-10-28) — ตัวเลขสีแดงอย่างเดียว ไม่มีวงกลม, แดง #F8161C เดียวกับโลโก้
 * 0 ไม่แสดง, เกิน 99 = "99+" · onAccent = แถวเมนูที่เลือกอยู่ (พื้นน้ำเงิน) ใช้สีตัวอักษรของแถวแทน เพราะแดงบนน้ำเงินอ่านไม่ออก
 * `label` = ข้อความสำหรับ screen reader เช่น "ค้าง 3 รายการ"
 */
export function CountBadge({
  count,
  label,
  onAccent = false,
  className,
}: {
  count: number;
  label: string;
  onAccent?: boolean;
  className?: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'shrink-0 text-sm leading-none font-semibold tabular-nums',
        onAccent ? 'text-current' : 'text-[#f8161c]',
        className,
      )}
    >
      <span aria-hidden>{count > 99 ? '99+' : count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

import { Button } from '@trionnext/ui';

/** ปุ่มของขั้นตอนที่ยังไม่ได้สร้าง (ระบุ sprint ที่จะเปิดใช้) — ไม่ทำเป็นปุ่มหลอกที่กดแล้วเหมือนสำเร็จ */
export function ComingSoonAction({ label, note }: { label: string; note: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Button size="lg" disabled aria-describedby="coming-soon-note" className="w-full">
        {label}
      </Button>
      <p id="coming-soon-note" className="text-xs text-muted">
        {note}
      </p>
    </div>
  );
}

'use client';

/** สถานะผิดพลาดของหน้าการเงิน (ใช้ร่วมทุกเมนูการเงิน) — ไม่แสดงรายละเอียด error ภายใน */
export default function FinanceError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex max-w-xl flex-col gap-4 rounded-[1.5rem] border border-line bg-surface p-6"
    >
      <span className="w-fit rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
        โหลดข้อมูลไม่สำเร็จ
      </span>
      <p className="text-muted">
        ระบบดึงข้อมูลการเงินไม่ได้ในขณะนี้ ลองใหม่อีกครั้ง
        หากยังไม่ได้ให้แจ้งทีมพัฒนาพร้อมรหัสอ้างอิง
      </p>
      {error.digest ? (
        <p className="font-mono text-xs text-muted">อ้างอิง: {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-11 w-fit items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
      >
        ลองอีกครั้ง
      </button>
    </div>
  );
}

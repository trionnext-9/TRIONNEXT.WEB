'use client';

/** error state ของหน้าเมนู "เนื้อหา & การตลาด" / "ระบบ" (ใช้ร่วมผ่าน re-export) */
export default function ModuleError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div
      role="alert"
      className="flex max-w-xl flex-col gap-3 rounded-[1.5rem] border border-line bg-surface p-6"
    >
      <span className="w-fit rounded-full bg-marquee-soft px-3 py-1 text-xs font-semibold text-danger">
        โหลดข้อมูลไม่สำเร็จ
      </span>
      <p className="text-muted">
        ระบบดึงข้อมูลหน้านี้ไม่ได้ชั่วคราว ลองใหม่อีกครั้ง หากยังไม่ได้ให้แจ้งทีมพัฒนา
      </p>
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

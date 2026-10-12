/** สถานะกำลังโหลดของหน้าการเงิน (ใช้ร่วมทุกเมนูการเงิน) */
export default function FinanceLoading() {
  return (
    <div role="status" aria-live="polite" className="flex max-w-6xl flex-col gap-8">
      <span className="sr-only">กำลังโหลดข้อมูล…</span>
      <div className="flex flex-col gap-2">
        <div className="h-3 w-16 animate-pulse rounded-full bg-surface-2" />
        <div className="h-8 w-48 animate-pulse rounded-full bg-surface-2" />
        <div className="h-3 w-72 max-w-full animate-pulse rounded-full bg-surface-2" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl border border-line bg-surface-2" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface-2" />
    </div>
  );
}

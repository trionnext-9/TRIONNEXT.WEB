import { Skeleton } from '@trionnext/ui';

export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-10 w-2/3" />
      {/* แผงตัวกรอง: ช่องค้นหา · ชิปสถานะ · ตัวเลือก */}
      <div className="flex flex-col gap-3 rounded-[1.75rem] border border-line p-3 sm:p-4">
        <Skeleton className="h-14 rounded-full" />
        <div className="flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-28 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-11 rounded-full sm:w-36" />
          ))}
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-96 rounded-[1.5rem]" />
        ))}
      </div>
    </div>
  );
}

'use client';

import { Dropdown } from '@trionnext/ui/client';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

/**
 * ตัวกรองแบบ Dropdown (design system `@trionnext/ui` แบบแคปซูล) ที่เก็บค่าใน query string — เลือกแล้วโหลดหน้าใหม่ทันที
 * ไม่ต้องกดปุ่ม · คงพารามิเตอร์อื่น (เช่น คำค้น) ไว้ · ค่า '' = ทั้งหมด
 */
export function QueryDropdown({
  base,
  params,
  param,
  label,
  options,
}: {
  base: string;
  params: Record<string, string>;
  param: string;
  label: string;
  options: { value: string; label: string; count?: number }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const value = params[param] ?? '';

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-xs font-semibold text-muted">{label}</span>
      <Dropdown
        variant="pill"
        aria-label={label}
        value={value}
        highlight={value !== ''}
        disabled={pending}
        className="w-full sm:min-w-72"
        onValueChange={(v) => {
          const qs = new URLSearchParams(
            Object.entries({ ...params, [param]: v }).filter(([, x]) => x),
          );
          startTransition(() => router.push(`${base}${qs.size ? `?${qs}` : ''}`));
        }}
        options={options.map((o) => ({ value: o.value, label: o.label, hint: o.count }))}
      />
    </div>
  );
}

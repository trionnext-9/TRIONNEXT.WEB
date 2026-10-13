import { cn } from '@trionnext/ui';
import { type ReactNode } from 'react';

import { hueOf } from '@/lib/format';

/**
 * โปสเตอร์แบบตัวอักษร (ยังไม่มีรูปจริงจาก S3) — สีคงที่ต่องาน เพื่อให้จำงานได้จากสี
 * role="img" + aria-label แทน alt text
 */
export function Poster({
  seed,
  headline,
  kicker,
  sub,
  label,
  size = 'md',
  className,
  children,
}: {
  seed: string;
  headline: string;
  /** ข้อความเล็กเหนือชื่อ เช่น วันเปิดขายบัตร */
  kicker?: string;
  sub?: string;
  label: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** เนื้อหาเพิ่มใต้ข้อความ เช่น ปุ่มแคปซูลบน Banner */
  children?: ReactNode;
}) {
  const h = hueOf(seed);
  const text = size === 'lg' ? 'text-4xl sm:text-5xl' : size === 'sm' ? 'text-lg' : 'text-2xl';
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'relative isolate flex h-full min-h-28 w-full flex-col justify-end overflow-hidden p-4 text-white',
        className,
      )}
      style={{
        background: `linear-gradient(155deg, hsl(${h} 70% 22%), hsl(${(h + 40) % 360} 75% 38%) 55%, hsl(${(h + 80) % 360} 85% 55%))`,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-35"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,.55) 1px, transparent 1.4px)',
          backgroundSize: '9px 9px',
          maskImage: 'linear-gradient(200deg, black, transparent 70%)',
        }}
      />
      {kicker ? (
        <>
          {/* เงาไล่ดำด้านล่างให้ตัวหนังสือเล็กอ่านออกบนทุกสีโปสเตอร์ */}
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-gradient-to-t from-black/55 to-transparent"
          />
          <span className="mb-1 text-xs font-medium">{kicker}</span>
        </>
      ) : null}
      <span
        className={`font-display font-bold uppercase leading-[0.95] tracking-tight text-balance ${text}`}
      >
        {headline}
      </span>
      {sub ? <span className="mt-1 text-xs font-medium opacity-85">{sub}</span> : null}
      {children}
    </div>
  );
}

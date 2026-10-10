import { getTranslations } from 'next-intl/server';

/** แถบจำนวนคำขอที่ยังรับได้ (capacity มาจากกำลังทีมงาน/บัญชี ไม่ใช่จำนวนบัตร) */
export async function CapacityMeter({ remaining, capacity }: { remaining: number; capacity: number }) {
  const t = await getTranslations('listing');
  const used = capacity > 0 ? Math.round(((capacity - remaining) / capacity) * 100) : 100;
  const tone = remaining === 0 ? 'bg-danger' : remaining * 10 <= capacity ? 'bg-warning' : 'bg-primary';
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{remaining > 0 ? t('remaining', { count: remaining }) : t('remainingNone')}</span>
        <span className="font-mono text-muted tabular-nums">{t('capacityOf', { total: capacity })}</span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={capacity - remaining}
        aria-label={remaining > 0 ? t('remaining', { count: remaining }) : t('remainingNone')}
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${used}%` }} />
      </div>
    </div>
  );
}

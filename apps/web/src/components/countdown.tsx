'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/**
 * นับถอยหลังแบบป้ายไฟ — render ฝั่ง server ด้วยค่าเริ่มต้นแล้ว hydrate เป็นนาฬิกาเดิน
 * layout="inline" = ป้าย + เวลาบรรทัดเดียว สีตามข้อความรอบข้าง (ใช้บนการ์ดตั๋วพื้นเข้ม)
 */
export function Countdown({
  to,
  label,
  serverNow,
  tone = 'ink',
  layout = 'stack',
}: {
  to: string;
  label: string;
  serverNow: number;
  tone?: 'ink' | 'marquee';
  layout?: 'stack' | 'inline';
}) {
  const t = useTranslations('countdown');
  const target = new Date(to).getTime();
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = target - now;
  const p = parts(left);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (layout === 'inline') {
    return (
      <span className="whitespace-nowrap">
        {left <= 0 ? (
          t('ended')
        ) : (
          <>
            {label}{' '}
            <span className="font-mono font-semibold tabular-nums" suppressHydrationWarning>
              {p.d > 0 ? `${p.d}${t('d')} ` : ''}
              {pad(p.h)}:{pad(p.m)}:{pad(p.s)}
            </span>
          </>
        )}
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</span>
      {left <= 0 ? (
        <span className="font-mono text-sm font-semibold">{t('ended')}</span>
      ) : (
        <span
          className={`font-mono text-sm font-semibold tabular-nums ${tone === 'marquee' ? 'text-marquee' : ''}`}
          suppressHydrationWarning
        >
          {p.d > 0 ? `${p.d}${t('d')} ` : ''}
          {pad(p.h)}:{pad(p.m)}:{pad(p.s)}
        </span>
      )}
    </div>
  );
}

'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** นับถอยหลังแบบป้ายไฟ — render ฝั่ง server ด้วยค่าเริ่มต้นแล้ว hydrate เป็นนาฬิกาเดิน */
export function Countdown({ to, label, serverNow, tone = 'ink' }: { to: string; label: string; serverNow: number; tone?: 'ink' | 'marquee' }) {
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

/**
 * นับถอยหลังแบบช่องตัวเลข วัน : ชั่วโมง : นาที : วินาที (การ์ด "งานเร็วๆ นี้")
 * ถึงเวลาแล้วเปลี่ยนเป็นข้อความ endedLabel + เวลาที่เปิด
 */
export function CountdownTiles({
  to,
  serverNow,
  label,
  endedLabel,
  endedAt,
}: {
  to: string;
  serverNow: number;
  label: string;
  endedLabel: string;
  endedAt: string;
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
  const tiles = [
    [p.d, t('days')],
    [p.h, t('hours')],
    [p.m, t('minutes')],
    [p.s, t('seconds')],
  ] as const;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-primary-soft/60 px-3 py-4 text-center">
      <span className="text-sm font-semibold text-navy">{left > 0 ? label : endedLabel}</span>
      {left > 0 ? (
        <div
          role="timer"
          aria-label={t('timerLabel', { d: p.d, h: p.h, m: p.m, s: p.s })}
          className="flex items-center gap-1 sm:gap-1.5"
          suppressHydrationWarning
        >
          {tiles.map(([n, unit], i) => (
            <div key={unit} className="flex items-center gap-1 sm:gap-1.5">
              {i > 0 ? (
                <span aria-hidden className="font-bold text-marquee">
                  :
                </span>
              ) : null}
              <span
                aria-hidden
                className="flex min-w-12 flex-col items-center rounded-xl bg-surface px-1.5 py-1.5 shadow-sm sm:min-w-14 sm:px-2"
              >
                <span
                  className="font-mono text-2xl font-bold tabular-nums text-marquee"
                  suppressHydrationWarning
                >
                  {pad(n)}
                </span>
                <span className="text-[11px] text-muted">{unit}</span>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <span className="font-mono text-sm font-semibold text-navy">{endedAt}</span>
      )}
    </div>
  );
}

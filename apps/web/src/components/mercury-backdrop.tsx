'use client';

import { useEffect, useRef } from 'react';

/**
 * พื้นหลังของเหลวแบบ "Mercury" — ก้อนสีน้ำเงินของแบรนด์ (+ แดง accent) ลอยไปมา หลอมรวมด้วย SVG gooey filter
 * และขยับตามเมาส์เล็กน้อย (parallax)
 * ค่าก้อนกำหนดตายตัว (ไม่สุ่ม) ให้ HTML จาก server ตรงกับฝั่ง client — ปิดการเคลื่อนไหวเมื่อ prefers-reduced-motion
 * palette: 'navy' = ก้อนฟ้าบนพื้น Navy (register) · 'light' = พื้นขาว ก้อนละสี 5 สี (login, ผู้ใช้เลือก 2026-10-12)
 */
const NAVY_BLOBS = [
  { size: 340, left: 8, top: 12, delay: -2, duration: 22, tone: 'blue' },
  { size: 260, left: 62, top: 8, delay: -9, duration: 18, tone: 'sky' },
  { size: 300, left: 70, top: 58, delay: -14, duration: 26, tone: 'blue' },
  { size: 200, left: 30, top: 62, delay: -5, duration: 20, tone: 'sky' },
  { size: 160, left: 48, top: 30, delay: -11, duration: 16, tone: 'red' },
  { size: 230, left: 12, top: 70, delay: -17, duration: 24, tone: 'deep' },
] as const;

// ก้อนใหญ่ไว้ขอบจอและช่องว่างระหว่างการ์ด — ก้อนละสี (ผู้ใช้เลือก 2026-10-12): #2563EB · #0B1F5B · #0066FF · #312E81 · #EF4444
const LIGHT_BLOBS = [
  { size: 460, left: 78, top: -12, delay: -3, duration: 24, tone: 'blue2563eb' },
  { size: 300, left: 36, top: -14, delay: -9, duration: 17, tone: 'navy0b1f5b' },
  { size: 280, left: 80, top: 74, delay: -5, duration: 21, tone: 'azure0066ff' },
  { size: 400, left: -10, top: 66, delay: -12, duration: 22, tone: 'indigo312e81' },
  { size: 300, left: 44, top: 74, delay: -7, duration: 19, tone: 'redEf4444' },
] as const;

// สีเต็มของแต่ละก้อน + แสงสะท้อนจางๆ มุมซ้ายบนให้ดูเป็นลูกกลม
const ball = (hex: string) =>
  `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.35), rgba(255,255,255,0) 55%), ${hex}`;

const TONE = {
  blue: 'linear-gradient(135deg, #93c5fd, #2563eb 55%, #0f172a)',
  sky: 'linear-gradient(135deg, #dbeafe, #60a5fa 60%, #2563eb)',
  deep: 'linear-gradient(135deg, #2563eb, #2563eb 40%, #0f172a)',
  red: 'linear-gradient(135deg, #fecaca, #f87171 55%, #ef4444)',
  blue2563eb: ball('#2563eb'),
  navy0b1f5b: ball('#0b1f5b'),
  azure0066ff: ball('#0066ff'),
  indigo312e81: ball('#312e81'),
  redEf4444: ball('#ef4444'),
} as const;

export function MercuryBackdrop({ palette = 'navy' }: { palette?: 'navy' | 'light' }) {
  const light = palette === 'light';
  const blobs = light ? LIGHT_BLOBS : NAVY_BLOBS;
  const refs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth;
        const y = e.clientY / window.innerHeight;
        // ใช้ margin เพื่อไม่ทับ transform ของแอนิเมชันลอย
        refs.current.forEach((el, i) => {
          if (!el) return;
          const speed = (i + 1) * 18;
          el.style.marginLeft = `${x * speed}px`;
          el.style.marginTop = `${y * speed}px`;
        });
      });
    };
    document.addEventListener('mousemove', onMove);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute size-0">
        <defs>
          <filter id="tn-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="12" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div
        className={`absolute inset-0 [filter:url(#tn-goo)] ${light ? 'opacity-100' : 'opacity-50'}`}
      >
        {blobs.map((b, i) => (
          <div
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="absolute rounded-full blur-[20px] transition-[margin] duration-100 ease-out motion-safe:animate-[tn-float_20s_ease-in-out_infinite_alternate]"
            style={{
              width: b.size,
              height: b.size,
              left: `${b.left}%`,
              top: `${b.top}%`,
              background: TONE[b.tone],
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.duration}s`,
              boxShadow: light
                ? 'inset -10px -10px 24px rgba(15,23,42,0.18), 10px 10px 30px rgba(37,99,235,0.15)'
                : 'inset -10px -10px 20px rgba(0,0,0,0.45), 10px 10px 30px rgba(255,255,255,0.15)',
            }}
          />
        ))}
      </div>
      {/* เส้นตารางจางๆ แบบเดียวกับโชว์รีลหน้าแรก */}
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage: light
            ? 'linear-gradient(rgba(15,23,42,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15,23,42,.04) 1px, transparent 1px)'
            : 'linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
        }}
      />
    </div>
  );
}

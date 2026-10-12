'use client';

import { useEffect, useRef } from 'react';

/**
 * พื้นหลังของเหลวแบบ "Mercury" — ก้อนสีน้ำเงินของแบรนด์ (+ แดง accent) ลอยไปมา หลอมรวมด้วย SVG gooey filter
 * และขยับตามเมาส์เล็กน้อย (parallax)
 * ค่าก้อนกำหนดตายตัว (ไม่สุ่ม) ให้ HTML จาก server ตรงกับฝั่ง client — ปิดการเคลื่อนไหวเมื่อ prefers-reduced-motion
 */
const BLOBS = [
  { size: 340, left: 8, top: 12, delay: -2, duration: 22, tone: 'blue' },
  { size: 260, left: 62, top: 8, delay: -9, duration: 18, tone: 'sky' },
  { size: 300, left: 70, top: 58, delay: -14, duration: 26, tone: 'blue' },
  { size: 200, left: 30, top: 62, delay: -5, duration: 20, tone: 'sky' },
  { size: 160, left: 48, top: 30, delay: -11, duration: 16, tone: 'red' },
  { size: 230, left: 12, top: 70, delay: -17, duration: 24, tone: 'deep' },
] as const;

const TONE = {
  blue: 'linear-gradient(135deg, #93c5fd, #2563eb 55%, #0f172a)',
  sky: 'linear-gradient(135deg, #dbeafe, #60a5fa 60%, #2563eb)',
  deep: 'linear-gradient(135deg, #2563eb, #2563eb 40%, #0f172a)',
  red: 'linear-gradient(135deg, #fecaca, #f87171 55%, #ef4444)',
} as const;

export function MercuryBackdrop() {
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
      <div className="absolute inset-0 opacity-50 [filter:url(#tn-goo)]">
        {BLOBS.map((b, i) => (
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
              boxShadow:
                'inset -10px -10px 20px rgba(0,0,0,0.45), 10px 10px 30px rgba(255,255,255,0.15)',
            }}
          />
        ))}
      </div>
      {/* เส้นตารางจางๆ แบบเดียวกับโชว์รีลหน้าแรก */}
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
        }}
      />
    </div>
  );
}

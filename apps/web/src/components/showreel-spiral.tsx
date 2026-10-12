'use client';

import { useTranslations } from 'next-intl';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import { Link, useRouter } from '@/i18n/navigation';

import { Poster } from './poster';

export interface ShowreelEvent {
  slug: string;
  title: string;
  headline: string;
  dateLabel: string;
  venue: string;
  statusLabel: string;
}

/** จำนวนการ์ดขั้นต่ำบนเกลียว — งานมีน้อยจะวนซ้ำให้เกลียวเต็ม */
const MIN_CARDS = 18;
/** องศาระหว่างการ์ดติดกัน (12 ใบต่อรอบ) */
const STEP_DEG = 30;
/** ความเร็วหมุนเองตอนว่าง (การ์ดต่อวินาที) */
const IDLE_SPEED = 0.18;
/** หยุดหมุนเองชั่วคราวหลังผู้ใช้โต้ตอบ (ms) */
const IDLE_RESUME_MS = 3500;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * โชว์รีลแบบเกลียว 3 มิติ (CSS 3D ล้วน ไม่มี WebGL) — ลาก/ปัด/เลื่อนซ้าย-ขวาเพื่อหมุน (เลื่อนขึ้น-ลงเป็นการเลื่อนหน้า), คลิกการ์ดด้านหน้าเพื่อเปิดงาน
 * ผู้ใช้คีย์บอร์ด/โปรแกรมอ่านหน้าจอใช้ปุ่มก่อนหน้า/ถัดไปและลิงก์ในคำบรรยาย
 */
export function ShowreelSpiral({ events }: { events: ShowreelEvent[] }) {
  const t = useTranslations('home');
  const router = useRouter();
  const [active, setActive] = useState(0);

  const cards = events.length
    ? Array.from(
        { length: Math.max(MIN_CARDS, Math.ceil(MIN_CARDS / events.length) * events.length) },
        (_, i) => events[i % events.length]!,
      )
    : [];
  const n = cards.length;

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const motion = useRef({
    pos: 0, // ตำแหน่งเกลียว หน่วย = การ์ด
    vel: 0, // การ์ด/วินาที (แรงเฉื่อยหลังปล่อยนิ้ว)
    target: null as number | null,
    dragging: false,
    dragStartX: 0,
    dragStartPos: 0,
    moved: 0,
    lastX: 0,
    lastT: 0,
    lastInteract: -Infinity,
    reduced: false,
    dims: { r: 360, w: 300, h: 190, dy: 64 },
  });

  // ขนาดตามจอ
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const m = motion.current;
    m.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ro = new ResizeObserver(([entry]) => {
      const w = entry!.contentRect.width;
      const small = w < 640;
      const cw = small ? 170 : Math.min(270, w * 0.19);
      m.dims = { w: cw, h: cw * 0.64, r: small ? w * 0.45 : Math.min(440, w * 0.3), dy: cw * 0.3 };
      for (const c of cardRefs.current) {
        if (!c) continue;
        c.style.width = `${m.dims.w}px`;
        c.style.height = `${m.dims.h}px`;
        c.style.marginLeft = `${-m.dims.w / 2}px`;
        c.style.marginTop = `${-m.dims.h / 2}px`;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  // เลื่อนแนวนอน (ทัชแพดปัดซ้าย/ขวา หรือ Shift + ล้อเมาส์) = หมุนเกลียว
  // เลื่อนแนวตั้ง = ปล่อยให้หน้าเว็บเลื่อนตามปกติ ไม่หมุน
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
      const horizontal = e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horizontal || dx === 0) return;
      e.preventDefault(); // กันเบราว์เซอร์ย้อนหน้า (swipe back) ตอนปัดแนวนอน
      const m = motion.current;
      const px = e.deltaMode === 1 ? dx * 16 : dx; // ล้อเมาส์บางรุ่นส่งเป็นบรรทัด
      m.target = null;
      m.vel = 0;
      m.pos += px / (m.dims.w * 0.9);
      m.lastInteract = performance.now();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [n]);

  // วนเฟรม: อัปเดต transform ตรงที่ DOM (ไม่ re-render React ทุกเฟรม)
  useEffect(() => {
    if (n === 0) return;
    const m = motion.current;
    let raf = 0;
    let prev = performance.now();
    let lastActive = -1;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (!m.dragging) {
        if (m.target != null) {
          const d = m.target - m.pos;
          m.pos += m.reduced ? d : d * Math.min(1, dt * 7);
          if (Math.abs(d) < 0.001) {
            m.pos = m.target;
            m.target = null;
          }
        } else if (Math.abs(m.vel) > 0.01) {
          m.pos += m.vel * dt;
          m.vel *= Math.pow(0.04, dt); // หน่วงลงเรื่อยๆ
        } else if (!m.reduced && now - m.lastInteract > IDLE_RESUME_MS) {
          m.pos += IDLE_SPEED * dt;
        }
      }
      const p = m.pos;
      const { r, dy } = m.dims;
      for (let i = 0; i < n; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const k = mod(i - p + n / 2, n) - n / 2; // ระยะจากการ์ดหน้าสุด (-n/2..n/2)
        const angle = k * STEP_DEG;
        const facing = Math.cos((angle * Math.PI) / 180);
        const fade = Math.max(0, Math.min(1, 1 - (Math.abs(k) - 6) / 3));
        const front = Math.max(0, 1 - Math.abs(k));
        el.style.transform = `translate3d(0, ${k * dy}px, 0) rotateY(${angle}deg) translateZ(${r}px) scale(${1 + front * 0.12})`;
        el.style.opacity = String(fade * (facing < 0 ? 0.5 : 1));
        el.style.filter = facing < 0 ? 'blur(3px) saturate(0.8)' : 'none'; // ด้านหลังเกลียวเบลอแบบภาพอ้างอิง
        el.style.pointerEvents = fade > 0.3 ? 'auto' : 'none';
      }
      const idx = mod(Math.round(p), n);
      if (idx !== lastActive) {
        lastActive = idx;
        setActive(idx);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [n]);

  const touch = () => {
    motion.current.lastInteract = performance.now();
  };

  const goTo = (delta: number) => {
    const m = motion.current;
    touch();
    m.vel = 0;
    m.target = Math.round(m.target ?? m.pos) + delta;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    m.dragging = true;
    m.target = null;
    m.vel = 0;
    m.moved = 0;
    m.dragStartX = m.lastX = e.clientX;
    m.dragStartPos = m.pos;
    m.lastT = performance.now();
    touch();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (!m.dragging) return;
    const perCard = m.dims.w * 0.9;
    m.moved = Math.max(m.moved, Math.abs(e.clientX - m.dragStartX));
    if (m.moved > 6 && !e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.setPointerCapture(e.pointerId);
    m.pos = m.dragStartPos - (e.clientX - m.dragStartX) / perCard;
    const now = performance.now();
    const dt = Math.max(1, now - m.lastT) / 1000;
    m.vel = -((e.clientX - m.lastX) / perCard) / dt;
    m.lastX = e.clientX;
    m.lastT = now;
    touch();
  };
  const onPointerUp = () => {
    const m = motion.current;
    m.dragging = false;
    m.vel = m.reduced ? 0 : Math.max(-12, Math.min(12, m.vel));
    touch();
  };

  const onCardClick = (e: ReactMouseEvent, i: number) => {
    const m = motion.current;
    e.preventDefault();
    if (m.moved > 6) return; // เป็นการลาก ไม่ใช่คลิก
    if (i === active) {
      router.push(`/events/${cards[i]!.slug}`);
      return;
    }
    const p = m.pos;
    const k = mod(i - p + n / 2, n) - n / 2;
    goTo(Math.round(k));
  };

  const current = cards[active];

  return (
    <section
      aria-labelledby="showreel-title"
      aria-roledescription="carousel"
      className="relative isolate h-[calc(100svh-11rem)] min-h-[32rem] overflow-hidden rounded-[2rem] bg-[#0f172a] text-white md:h-[calc(100svh-6.5rem)] md:min-h-[36rem]"
    >
      <h2 id="showreel-title" className="sr-only">
        {t('showreelTitle')}
      </h2>

      {/* ตารางเส้นจางๆ แบบภาพอ้างอิง */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 85%)',
        }}
      />
      <div
        aria-hidden
        className="absolute left-1/2 top-1/2 -z-10 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-[120px]"
      />

      {/* เวทีเกลียว — ตกแต่งสำหรับเมาส์/นิ้ว; ผู้ใช้คีย์บอร์ดใช้ปุ่มและลิงก์ด้านล่าง */}
      <div
        ref={stageRef}
        aria-hidden
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute inset-0 cursor-grab touch-pan-y select-none overscroll-x-contain active:cursor-grabbing"
        style={{ perspective: '1400px' }}
      >
        <div
          className="absolute left-1/2 top-[46%] [transform-style:preserve-3d]"
          style={{ transform: 'rotateX(-8deg) rotateZ(-14deg)' }}
        >
          {cards.map((ev, i) => (
            <Link
              key={i}
              ref={(el) => {
                cardRefs.current[i] = el;
              }}
              href={`/events/${ev.slug}`}
              tabIndex={-1}
              draggable={false}
              onClick={(e) => onCardClick(e, i)}
              className="absolute left-0 top-0 block overflow-hidden rounded-2xl shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10 will-change-transform"
              style={{ width: 300, height: 190, marginLeft: -150, marginTop: -95, opacity: 0 }}
            >
              <Poster
                seed={`${ev.slug}-${i % 3}`}
                headline={ev.headline}
                sub={ev.dateLabel}
                label={ev.title}
              />
            </Link>
          ))}
        </div>
      </div>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-56 bg-gradient-to-t from-[#0f172a] via-[#0f172a]/80 to-transparent"
      />

      {/* คำบรรยายการ์ดหน้าสุด (interactive project view) */}
      {current ? (
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 bottom-20 z-10 flex flex-col items-center gap-1 px-6 text-center sm:bottom-8"
        >
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
            {current.statusLabel}
          </span>
          <Link
            href={`/events/${current.slug}`}
            className="pointer-events-auto mt-1 font-display text-2xl font-bold tracking-tight underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white sm:text-4xl"
          >
            {current.title}
          </Link>
          <span className="text-sm text-white/60">
            {current.dateLabel} · {current.venue}
          </span>
        </div>
      ) : null}

      <p
        aria-hidden
        className="pointer-events-none absolute right-6 top-6 z-10 hidden text-xs text-white/40 sm:block"
      >
        {t('dragHint')}
      </p>

      <div className="absolute bottom-6 right-5 z-20 flex gap-2">
        <button
          type="button"
          onClick={() => goTo(-1)}
          aria-label={t('showreelPrev')}
          className="grid size-11 place-items-center rounded-full bg-white text-lg text-[#0f172a] hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span aria-hidden>←</span>
        </button>
        <button
          type="button"
          onClick={() => goTo(1)}
          aria-label={t('showreelNext')}
          className="grid size-11 place-items-center rounded-full bg-primary text-lg text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span aria-hidden>→</span>
        </button>
      </div>

      {/* ป้ายวงกลมหมุนแบบ "2025 • showreel" ในภาพอ้างอิง */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-12 -left-12 z-10 hidden size-44 sm:block lg:size-52"
      >
        <svg
          viewBox="0 0 200 200"
          className="size-full motion-safe:animate-[spin_18s_linear_infinite]"
        >
          <defs>
            <path id="showreel-ring" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
          </defs>
          <text className="fill-white font-mono text-[15px] tracking-[0.18em]">
            <textPath href="#showreel-ring">
              TRION NEXT • SHOWREEL • 2026 • TRION NEXT • SHOWREEL •
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-[30%] rounded-full bg-gradient-to-br from-primary via-[#60a5fa] to-marquee" />
      </div>
    </section>
  );
}

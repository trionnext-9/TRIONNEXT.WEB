'use client';

import { useTranslations } from 'next-intl';
import { Children, useRef, useState, type ReactNode } from 'react';

/** Banner เต็มความกว้างจอ ทีละ 1 สไลด์ — เลื่อนด้วยนิ้ว/scroll ได้ และมีปุ่มก่อนหน้า/ถัดไป + จุดบอกตำแหน่ง */
export function BannerCarousel({
  label,
  className = '',
  controlsClassName = 'bottom-2',
  children,
}: {
  label: string;
  className?: string;
  /** ตำแหน่งแถบจุด — ใช้ยกขึ้นเมื่อมีเนื้อหาซ้อนทับขอบล่างของ Banner */
  controlsClassName?: string;
  children: ReactNode;
}) {
  const t = useTranslations('home');
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const slides = Children.toArray(children);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const next = (i + slides.length) % slides.length;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  };

  const arrow =
    'absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-3xl leading-none text-primary shadow-md hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary sm:grid';

  return (
    <section aria-label={label} aria-roledescription="carousel" className={`relative overflow-hidden ${className}`}>
      <div
        ref={track}
        onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={t('bannerSlide', { n: i + 1, total: slides.length })}
            className="relative h-full w-full shrink-0 snap-start"
          >
            {slide}
          </div>
        ))}
      </div>
      {slides.length > 1 ? (
        <>
          <button type="button" onClick={() => go(active - 1)} aria-label={t('bannerPrev')} className={`${arrow} left-4`}>
            <span aria-hidden>‹</span>
          </button>
          <button type="button" onClick={() => go(active + 1)} aria-label={t('bannerNext')} className={`${arrow} right-4`}>
            <span aria-hidden>›</span>
          </button>
          <div className={`absolute inset-x-0 flex justify-center ${controlsClassName}`}>
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={t('bannerSlide', { n: i + 1, total: slides.length })}
                aria-current={i === active ? 'true' : undefined}
                className="grid size-11 place-items-center"
              >
                <span className={`block h-2 rounded-full transition-all ${i === active ? 'w-6 bg-white' : 'w-2 bg-white/60'}`} />
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

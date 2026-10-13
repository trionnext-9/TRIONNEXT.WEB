'use client';

import { useTranslations } from 'next-intl';
import { Children, useEffect, useRef, useState, type ReactNode } from 'react';

/** แถวการ์ดเลื่อนแนวนอน — ปัดได้บนมือถือ, มีปุ่มเลื่อนบนจอใหญ่, ปุ่มซ่อนเมื่อสุดทาง */
export function Rail({ label, children }: { label: string; children: ReactNode }) {
  const t = useTranslations('home');
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const update = () => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: smooth ? 'smooth' : 'auto' });
  };

  const btn =
    'absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-lg text-primary shadow-md transition-opacity hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary md:grid';

  return (
    <div className="relative">
      <ul
        ref={track}
        aria-label={label}
        onScroll={update}
        className="-mx-4 -mb-1 -mt-3 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Children.toArray(children).map((child, i) => (
          <li key={i} className="shrink-0 snap-start">
            {child}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => go(-1)}
        disabled={edge.start}
        aria-label={t('railPrev')}
        className={`${btn} -left-5 disabled:pointer-events-none disabled:opacity-0`}
      >
        <span aria-hidden>←</span>
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        disabled={edge.end}
        aria-label={t('railNext')}
        className={`${btn} -right-5 disabled:pointer-events-none disabled:opacity-0`}
      >
        <span aria-hidden>→</span>
      </button>
    </div>
  );
}

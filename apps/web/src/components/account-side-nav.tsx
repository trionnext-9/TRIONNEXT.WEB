'use client';

import { useEffect, useRef } from 'react';

import { Link, usePathname } from '@/i18n/navigation';

export interface SideNavGroup {
  label: string;
  items: { href: string; label: string; badge?: string; soon?: boolean }[];
}

/** เมนูข้างของหน้าบัญชี — จอใหญ่เป็นคอลัมน์ซ้าย, มือถือเป็นแถบเลื่อนแนวนอน; ไฮไลต์หน้าปัจจุบัน */
export function AccountSideNav({ label, groups }: { label: string; groups: SideNavGroup[] }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // มือถือ: เลื่อนแถบเมนูให้เห็นหน้าที่เลือกอยู่
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      aria-label={label}
      className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-col md:overflow-visible md:px-0 md:pb-0"
    >
      {groups.map((g) => (
        <div key={g.label || 'main'} className="contents md:flex md:flex-col md:gap-0.5">
          {g.label ? (
            <span className="hidden px-3 pb-1 pt-5 text-xs font-semibold text-muted md:block">
              {g.label}
            </span>
          ) : null}
          {g.items.map((it) => {
            const active = it.href === '/' ? pathname === '/' : pathname.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 text-sm ${
                  active
                    ? 'bg-primary font-semibold text-primary-ink'
                    : it.soon
                      ? 'text-muted hover:bg-surface-2'
                      : 'font-medium hover:bg-surface-2'
                }`}
              >
                {it.label}
                {it.badge ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-white/20' : 'bg-warning-soft text-warning'}`}
                  >
                    {it.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

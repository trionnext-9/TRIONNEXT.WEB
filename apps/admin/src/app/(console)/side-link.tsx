'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';

import { NavCount } from './nav-counts';

/**
 * ลิงก์เมนูข้าง — ไฮไลต์หน้าปัจจุบัน; ป้าย "จำกัด" = สิทธิ์แบบจำกัด (หน้าตาเดียวกับเมนูทีมงานบนหน้าเว็บ)
 * moduleKey = แสดงตัวเลขงานค้างสีแดงของเมนูนั้น (NavCountsProvider)
 */
export function SideLink({
  href,
  limited = false,
  moduleKey,
  children,
}: {
  href: string;
  limited?: boolean;
  moduleKey?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  // เมนูย่อย (เช่น /m/users/xxx) ยังไฮไลต์เมนูแม่
  const active =
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex min-h-11 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 text-sm ${
        active
          ? 'bg-primary font-semibold text-primary-ink'
          : 'font-medium text-ink hover:bg-surface-2'
      }`}
    >
      {children}
      <span className="flex items-center gap-1.5">
        {moduleKey ? <NavCount moduleKey={moduleKey} active={active} /> : null}
        {limited ? (
          <span
            title="สิทธิ์แบบจำกัด"
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-white/20' : 'bg-warning-soft text-warning'}`}
          >
            จำกัด
          </span>
        ) : null}
      </span>
    </Link>
  );
}

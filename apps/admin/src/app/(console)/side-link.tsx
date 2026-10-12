'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';

/** ลิงก์เมนูข้าง — ไฮไลต์หน้าปัจจุบัน; จุดเหลือง = สิทธิ์แบบจำกัด */
export function SideLink({
  href,
  limited = false,
  children,
}: {
  href: string;
  limited?: boolean;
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
        active ? 'bg-primary font-semibold text-primary-ink' : 'hover:bg-surface'
      }`}
    >
      {children}
      {limited ? (
        <span
          title="สิทธิ์แบบจำกัด"
          className={`size-1.5 rounded-full ${active ? 'bg-white' : 'bg-warning'}`}
        />
      ) : null}
    </Link>
  );
}

'use client';

import { Link, usePathname } from '@/i18n/navigation';

import { StaffNavCount } from './staff-nav-counts';

export interface SideNavGroup {
  label: string;
  /** external: ลิงก์ข้ามแอป (เช่น หลังบ้าน /admin) ใช้ <a> ธรรมดาแทน Link · countKey: เมนูหลังบ้านที่แสดงตัวเลขงานค้างสีแดง */
  items: {
    href: string;
    label: string;
    badge?: string;
    soon?: boolean;
    external?: boolean;
    countKey?: string;
  }[];
}

/** รายการเมนูในแถบ ☰ — ไฮไลต์หน้าปัจจุบัน */
export function AccountSideNav({
  label,
  groups,
  onNavigate,
}: {
  label: string;
  groups: SideNavGroup[];
  /** เรียกเมื่อกดลิงก์ (ใช้ปิดแถบเมนู) */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label={label} className="flex flex-col gap-0.5">
      {groups.map((g) => (
        <div key={g.label || 'main'} className="flex flex-col gap-0.5">
          {g.label ? (
            // หัวข้อกลุ่ม: สีน้ำเงิน ขนาดเท่ารายการ (ผู้ใช้ขอ 2026-10-24) — ตัวหนาแยกจากรายการที่เป็น font-medium
            <span className="px-3 pb-1 pt-5 text-sm font-bold text-primary">{g.label}</span>
          ) : null}
          {g.items.map((it) => {
            const active = it.external
              ? false
              : it.href === '/'
                ? pathname === '/'
                : pathname.startsWith(it.href);
            const Tag = it.external ? 'a' : Link;
            return (
              <Tag
                key={it.href}
                href={it.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 text-sm ${
                  active
                    ? 'bg-primary font-semibold text-primary-ink'
                    : 'font-medium text-ink hover:bg-surface-2'
                }`}
              >
                {it.label}
                <span className="flex items-center gap-1.5">
                  {it.countKey ? <StaffNavCount moduleKey={it.countKey} active={active} /> : null}
                  {it.badge ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-white/20' : 'bg-warning-soft text-warning'}`}
                    >
                      {it.badge}
                    </span>
                  ) : null}
                </span>
              </Tag>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

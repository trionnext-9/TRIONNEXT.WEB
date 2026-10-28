import { type ReactNode } from 'react';

import { fetchNavCounts } from '@/lib/actions';
import { groupsOf, MODULES, moduleAccess } from '@/lib/rbac-ui';
import { type Admin, requireAdmin } from '@/lib/session';

import { NavCountsProvider } from './nav-counts';
import { SideLink } from './side-link';
import { SiteHeader } from './site-header';

/** เมนูหลังบ้านตามสิทธิ์ — ใช้ทั้งแถบที่ค้างทางซ้าย (จอ ≥1280px) และแผงเมนู ☰ (จอเล็กกว่า) */
function AdminNav({ admin }: { admin: Admin }) {
  // เมนูแสดงเฉพาะที่ role มีสิทธิ์ — การซ่อนเมนูเป็นแค่ UX, หน้า/endpoint ตรวจสิทธิ์ซ้ำที่ server
  const visible = MODULES.filter(
    (m) => moduleAccess(admin.roles, m, admin.hiddenModules).level !== 'none',
  );
  return (
    <nav aria-label="เมนูหลังบ้าน" className="flex flex-col gap-0.5">
      {/* เมนูแรกพาไปหน้าแรกของเว็บลูกค้า */}
      <SideLink href={process.env.WEB_URL ?? 'http://localhost:3002'}>หน้าแรก</SideLink>
      {Object.entries(groupsOf(visible)).map(([group, mods]) => (
        <div key={group} className="flex flex-col gap-0.5">
          <span className="px-3 pb-1 pt-5 text-sm font-bold text-primary">{group}</span>
          {mods.map((m) => (
            <SideLink
              key={m.key}
              href={`/m/${m.key}`}
              limited={moduleAccess(admin.roles, m, admin.hiddenModules).level === 'limited'}
              moduleKey={m.key}
            >
              {m.label}
            </SideLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

/**
 * โครงหน้าหลังบ้าน = โครงหน้าเว็บของทีมงาน (apps/web [locale]/layout + StaffSidebar + SiteHeader): กดเมนูจากหน้าเว็บ
 * มาหลังบ้านแล้วแถบบน/แถบข้างเหมือนเดิมทุกอย่าง เปลี่ยนแค่เนื้อหา (ผู้ใช้ขอ 2026-10-28 — เอาแถบ Demo Mode และ header เดิมออก)
 */
export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  const navCounts = (await fetchNavCounts()) ?? {};

  return (
    <NavCountsProvider initial={navCounts} load={fetchNavCounts}>
      <div className="flex">
        {/* leading-[1.65] = ระยะบรรทัดของ body หน้าเว็บ — ชื่อ/เมนูอยู่ตำแหน่งเดียวกันเป๊ะตอนสลับหน้าเว็บ ↔ หลังบ้าน */}
        <aside
          id="admin-sidebar"
          className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-3 self-start overflow-y-auto border-r border-line bg-surface px-3 pb-6 pt-[calc(env(safe-area-inset-top,0px)+1rem)] leading-[1.65] xl:flex"
        >
          <span className="flex min-w-0 flex-col px-3">
            <span className="truncate font-semibold">{admin.name}</span>
            <span className="truncate text-xs text-ink">{admin.email}</span>
          </span>
          <AdminNav admin={admin} />
        </aside>

        <div className="min-w-0 flex-1">
          <SiteHeader admin={admin} nav={<AdminNav admin={admin} />} />
          <main id="main" className="px-4 py-8 sm:px-8">
            {children}
          </main>
        </div>
      </div>
    </NavCountsProvider>
  );
}

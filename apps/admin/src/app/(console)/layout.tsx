import { type ReactNode } from 'react';

import { logout } from '@/lib/actions';
import { groupsOf, MODULES, moduleAccess, ROLE_INFO } from '@/lib/rbac-ui';
import { requireAdmin } from '@/lib/session';

import { SideLink } from './side-link';
import { SidebarToggle } from './sidebar-toggle';

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  // เมนูแสดงเฉพาะที่ role มีสิทธิ์ — การซ่อนเมนูเป็นแค่ UX, หน้า/endpoint ตรวจสิทธิ์ซ้ำที่ server
  const visible = MODULES.filter(
    (m) => moduleAccess(admin.roles, m, admin.hiddenModules).level !== 'none',
  );
  const groups = groupsOf(visible);

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-navy px-4 py-2 text-center text-xs text-white">
        <span className="font-semibold">Demo Mode</span>
        <span className="text-white/70">คุณกำลังดูระบบในฐานะ</span>
        {admin.roles.map((r) => (
          <span key={r} className={`rounded-full px-2 py-0.5 font-semibold ${ROLE_INFO[r].tone}`}>
            {ROLE_INFO[r].label}
          </span>
        ))}
        {admin.teams.length ? (
          <span className="text-white/70">
            ทีม{' '}
            <span className="font-semibold text-white">
              {admin.teams.map((t) => t.name).join(', ')}
            </span>
          </span>
        ) : null}
        <a
          href={`${process.env.WEB_URL ?? 'http://localhost:3000'}/login`}
          className="font-semibold underline underline-offset-2 hover:no-underline"
        >
          สลับ Role
        </a>
      </div>

      <div className="flex flex-1 flex-col md:flex-row">
        {/* หน้าตาเดียวกับแถบเมนูทีมงานบนหน้าเว็บ (apps/web staff-sidebar): กดเมนูจากหน้าเว็บมาหลังบ้านแล้วแถบไม่เปลี่ยน
            (ผู้ใช้ขอ 2026-10-24) — ชื่อ/อีเมลด้านบน, พื้นขาว, หัวข้อกลุ่มสีน้ำเงินขนาดเท่ารายการ, ค้างเต็มความสูงจอ */}
        <aside
          id="admin-sidebar"
          className="border-b border-line bg-surface md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:gap-3 md:self-start md:overflow-y-auto md:border-b-0 md:border-r md:px-3 md:pb-6 md:pt-4"
        >
          <span className="hidden min-w-0 flex-col px-3 md:flex">
            <span className="truncate font-semibold">{admin.name}</span>
            <span className="truncate text-xs text-ink">{admin.email}</span>
          </span>
          <nav
            aria-label="เมนูหลังบ้าน"
            className="flex gap-0.5 overflow-x-auto px-2 py-3 md:flex-col md:overflow-visible md:p-0"
          >
            {/* เมนูแรกพาไปหน้าแรกของเว็บลูกค้า */}
            <SideLink href={process.env.WEB_URL ?? 'http://localhost:3002'}>หน้าแรก</SideLink>
            {Object.entries(groups).map(([group, mods]) => (
              <div key={group} className="contents md:flex md:flex-col md:gap-0.5">
                <span className="hidden px-3 pb-1 pt-5 text-sm font-bold text-primary md:block">
                  {group}
                </span>
                {mods.map((m) => (
                  <SideLink
                    key={m.key}
                    href={`/m/${m.key}`}
                    limited={moduleAccess(admin.roles, m, admin.hiddenModules).level === 'limited'}
                  >
                    {m.label}
                  </SideLink>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-8">
            <SidebarToggle label="เปิด/ปิดเมนู" />
            <div className="ml-auto" />
            <div className="flex flex-col items-end leading-tight">
              <span className="text-sm font-semibold">{admin.name}</span>
              <span className="text-xs text-muted">{admin.email}</span>
            </div>
            <form action={logout}>
              <button
                type="submit"
                className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold hover:bg-surface-2"
              >
                ออกจากระบบ
              </button>
            </form>
          </header>
          <main className="flex-1 px-4 py-8 sm:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

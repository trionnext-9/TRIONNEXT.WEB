import Image from 'next/image';
import Link from 'next/link';
import { type ReactNode } from 'react';

import { logout } from '@/lib/actions';
import { ROLE_INFO } from '@/lib/rbac-ui';
import { type Admin } from '@/lib/session';

import logo from '../../../public/brand/trion-next-logo-v2.png';

import { MenuDrawer } from './menu-drawer';
import { SidebarToggle } from './sidebar-toggle';

const WEB = process.env.WEB_URL ?? 'http://localhost:3002';

const navLink =
  'flex min-h-11 items-center whitespace-nowrap rounded-full px-2.5 hover:bg-primary-soft xl:px-3 hover:text-primary';

const guides = [
  {
    href: '/guide#buy',
    label: 'ขั้นตอนการซื้อบัตร',
    hint: 'ฝากทีมงานกดบัตรในวันเปิดขาย',
    icon: (
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" />
    ),
  },
  {
    href: '/guide#sell',
    label: 'ขั้นตอนฝากขายบัตร',
    hint: 'ไปไม่ได้? ลงขายบัตรต่ออย่างปลอดภัย',
    icon: (
      <>
        <path d="M3 12V4h8l9 9-8 8Z" />
        <circle cx="7.5" cy="8.5" r="1.3" />
      </>
    ),
  },
  {
    href: '/guide#rent',
    label: 'ขั้นตอนการเช่ากล้อง',
    hint: 'จอง รับ และคืนกล้องหรือเลนส์',
    icon: (
      <>
        <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
  },
];

/**
 * แถบบนของหลังบ้าน = แถบบนของหน้าเว็บ (apps/web SiteHeader แบบทีมงาน) ทุกอย่าง — กดเมนูหลังบ้านจากหน้าเว็บแล้ว
 * ส่วนบน/แถบข้างไม่เปลี่ยน เปลี่ยนแค่เนื้อหา (ผู้ใช้ขอ 2026-10-28) · หลังบ้านเป็นภาษาไทยอย่างเดียว ลิงก์เมนูหน้าเว็บเป็น URL เต็ม
 * แก้หน้าตา header ต้องแก้คู่กับ apps/web/src/components/site-header.tsx
 */
export function SiteHeader({ admin, nav }: { admin: Admin; nav: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 bg-surface px-3 pb-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        ข้ามไปเนื้อหาหลัก
      </a>
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <a
          href={WEB}
          className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Image
            src={logo}
            alt="Trion Next"
            loading="eager"
            className="h-7 w-auto sm:h-8 lg:h-10"
          />
        </a>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-2 rounded-[1.75rem] border border-line bg-surface/90 py-2 pl-3 pr-2 sm:pl-5 shadow-[0_8px_30px_-12px_rgba(15,31,79,0.25)] backdrop-blur sm:gap-x-4 lg:flex-nowrap lg:rounded-full xl:gap-x-6">
          {/* จอ <1280px: ☰ เปิดแผงเมนูหลังบ้าน · จอ ≥1280px: ☰ ปิด-เปิดแถบที่ค้างทางซ้าย */}
          <MenuDrawer name={admin.name} email={admin.email}>
            {nav}
          </MenuDrawer>
          <SidebarToggle label="เปิด/ปิดแถบเมนู" />
          <nav
            aria-label="เมนู"
            className="order-3 -ml-2 flex w-full shrink-0 gap-0.5 overflow-x-auto pb-1 text-sm font-semibold lg:order-none lg:w-auto lg:overflow-visible lg:pb-0 xl:gap-1"
          >
            {[
              ['/events', 'ฝากกดบัตร'],
              ['/rentals', 'เช่ากล้อง'],
              ['/resale', 'บัตรฝากขาย'],
            ].map(([href, label]) => (
              <a key={href} href={`${WEB}${href}`} className={navLink}>
                {label}
              </a>
            ))}

            <div className="group relative">
              <a href={`${WEB}/guide`} className={`${navLink} gap-1`}>
                วิธีใช้บริการ
                <svg
                  aria-hidden
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="hidden size-4 transition-transform group-focus-within:rotate-180 group-hover:rotate-180 lg:block"
                >
                  <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
                </svg>
              </a>
              <div className="invisible absolute left-0 top-full z-50 hidden pt-2 opacity-0 transition duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 lg:block">
                <ul className="w-80 rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_50px_-20px_rgba(15,31,79,0.35)]">
                  {guides.map((g) => (
                    <li key={g.href}>
                      <a
                        href={`${WEB}${g.href}`}
                        className="flex items-start gap-3 rounded-xl p-3 hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none"
                      >
                        <span
                          aria-hidden
                          className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-sm text-primary"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="size-4"
                          >
                            {g.icon}
                          </svg>
                        </span>
                        <span className="flex flex-col">
                          <span className="font-semibold text-ink">{g.label}</span>
                          <span className="text-xs font-normal text-muted">{g.hint}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <a href={`${WEB}/help`} className={navLink}>
              ช่วยเหลือ
            </a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 xl:gap-2">
            <a
              href={`${WEB}/en`}
              className="flex min-h-11 items-center whitespace-nowrap rounded-full px-2 text-xs font-semibold text-primary hover:bg-primary-soft xl:px-3"
            >
              English
            </a>
            <div className="flex items-center gap-1">
              {/* ป้าย role เหมือนหน้าเว็บ — ชื่อทีม (เดิมอยู่แถบ Demo Mode) อยู่ใน title */}
              <Link
                href="/"
                title={
                  admin.teams.length
                    ? `ทีม ${admin.teams.map((t) => t.name).join(', ')}`
                    : 'หลังบ้าน'
                }
                className="hidden min-h-11 max-w-56 items-center gap-1.5 rounded-full sm:flex px-2 text-sm font-semibold hover:bg-primary-soft"
              >
                <span className="whitespace-nowrap rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">
                  {admin.roles.map((r) => ROLE_INFO[r].label).join(', ')}
                </span>
                <span className="hidden truncate 2xl:inline">{admin.name}</span>
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="flex min-h-11 items-center whitespace-nowrap rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink hover:bg-primary/90 sm:px-4 xl:px-5"
                >
                  ออกจากระบบ
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

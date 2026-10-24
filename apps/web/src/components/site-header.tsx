import { isAdminRole, ROLE_INFO } from '@trionnext/shared';
import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { logout } from '@/lib/actions';
import { customerNavGroups } from '@/lib/customer-nav';
import { staffNavGroups } from '@/lib/staff-nav';
import { getMe, getStaff, getToken } from '@/lib/session';

import { CustomerMenuDrawer } from './customer-menu-drawer';
import { SearchForm } from './search-form';
import { StaffSidebarToggle } from './staff-sidebar-toggle';

export async function SiteHeader() {
  const t = await getTranslations('nav');
  const locale = await getLocale();
  // อ่าน cookie นอก try เพื่อให้ Next รู้ว่าหน้านี้ dynamic; API ล่มแค่ซ่อนชื่อผู้ใช้ ไม่ทำให้ทั้งหน้าพัง
  const token = await getToken();
  const me = token ? await getMe().catch(() => null) : null;
  const staff = me ? null : await getStaff();
  // ทุก role มีเมนู ☰: ลูกค้า = เมนูบัญชี, ทีมงาน = เมนูหลังบ้านตามสิทธิ์
  const navGroups = me ? await customerNavGroups(me) : staff ? await staffNavGroups(staff) : null;
  const navUser = me
    ? { name: me.displayName, email: me.email }
    : staff
      ? { name: staff.name, email: staff.email }
      : null;
  const otherLocale = locale === 'th' ? 'en' : 'th';
  const searchAction = locale === 'th' ? '/search' : `/${locale}/search`;
  const navLink =
    'flex min-h-11 items-center whitespace-nowrap rounded-full px-2.5 hover:bg-primary-soft xl:px-3 hover:text-primary';
  const guides = [
    {
      href: '/guide#buy',
      label: t('guideBuy'),
      hint: t('guideBuyHint'),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" />
        </svg>
      ),
    },
    {
      href: '/guide#sell',
      label: t('guideSell'),
      hint: t('guideSellHint'),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M3 12V4h8l9 9-8 8Z" />
          <circle cx="7.5" cy="8.5" r="1.3" />
        </svg>
      ),
    },
    {
      href: '/guide#rent',
      label: t('guideRent'),
      hint: t('guideRentHint'),
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-4"
        >
          <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
      ),
    },
  ];
  return (
    // แถบบนเป็นพื้นขาวเต็มความกว้าง ติดขอบบนตอนเลื่อน — เนื้อหาไม่โผล่รอบกรอบเมนู (ผู้ใช้ขอ 2026-10-13)
    <header className="sticky top-0 z-40 bg-surface px-3 pb-3 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('skip')}
      </a>
      {/* โลโก้อยู่นอกกรอบเมนูด้านซ้าย (ผู้ใช้ขอ 2026-10-13) */}
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <Link
          href="/"
          className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {/* โลโก้จริง (ไฟล์เดียวกับหน้า login/register) — เห็นทุกหน้า จึงโหลดทันที */}
          <Image
            src="/brand/trion-next-logo-v2.png"
            alt="Trion Next"
            width={687}
            height={240}
            loading="eager"
            className="h-7 w-auto sm:h-8 lg:h-10"
          />
        </Link>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-2 rounded-[1.75rem] border border-line bg-surface/90 py-2 pl-3 pr-2 sm:pl-5 shadow-[0_8px_30px_-12px_rgba(15,31,79,0.25)] backdrop-blur sm:gap-x-4 lg:flex-nowrap lg:rounded-full xl:gap-x-6">
          {/* ทุก role ที่ล็อกอินแล้ว: ปุ่ม ☰ เปิด-ปิดแถบเมนู */}
          {navGroups && navUser ? (
            <CustomerMenuDrawer
              label={t('myMenu')}
              closeLabel={t('closeMenu')}
              name={navUser.name}
              email={navUser.email}
              groups={navGroups}
              logoutLabel={t('logout')}
              logoutAction={logout}
              desktopHidden={!me}
            />
          ) : null}
          {/* ทีมงานจอ ≥1280px: ☰ ปิด-เปิดแถบเมนูที่ค้างทางซ้ายแทนการเปิดแผงเมนู */}
          {!me && navGroups ? <StaffSidebarToggle label={t('toggleMenu')} /> : null}
          <nav
            aria-label={t('menu')}
            className="order-3 -ml-2 flex w-full shrink-0 gap-0.5 overflow-x-auto pb-1 text-sm font-semibold lg:order-none lg:w-auto lg:overflow-visible lg:pb-0 xl:gap-1"
          >
            {[
              ['/events', t('agent')],
              ['/rentals', t('rentals')],
              ['/resale', t('resale')],
            ].map(([href, label]) => (
              <Link key={href} href={href!} className={navLink}>
                {label}
              </Link>
            ))}

            {/* วิธีใช้บริการ: ชี้เมาส์/โฟกัสแล้วเปิดเมนูย่อย (จอใหญ่); มือถือกดแล้วไปหน้ารวมคู่มือ */}
            <div className="group relative">
              <Link href="/guide" className={`${navLink} gap-1`}>
                {t('guide')}
                <svg
                  aria-hidden
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="hidden size-4 transition-transform group-focus-within:rotate-180 group-hover:rotate-180 lg:block"
                >
                  <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" />
                </svg>
              </Link>
              <div className="invisible absolute left-0 top-full z-50 hidden pt-2 opacity-0 transition duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 lg:block">
                <ul className="w-80 rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_50px_-20px_rgba(15,31,79,0.35)]">
                  {guides.map((g) => (
                    <li key={g.href}>
                      <Link
                        href={g.href}
                        className="flex items-start gap-3 rounded-xl p-3 hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none"
                      >
                        <span
                          aria-hidden
                          className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-sm text-primary"
                        >
                          {g.icon}
                        </span>
                        <span className="flex flex-col">
                          <span className="font-semibold text-ink">{g.label}</span>
                          <span className="text-xs font-normal text-muted">{g.hint}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <Link href="/help" className={navLink}>
              {t('help')}
            </Link>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1 xl:gap-2">
            {/* ช่องค้นหาบน header เฉพาะตอนยังไม่ล็อกอิน (ล็อกอินแล้วมีชื่อ/ป้าย role แทน — ค้นหาได้ที่หน้าแรก) */}
            <div className={`hidden w-64 ${me || staff ? '' : 'xl:block'}`}>
              <SearchForm action={searchAction} />
            </div>
            <Link
              href="/"
              locale={otherLocale}
              className="flex min-h-11 items-center whitespace-nowrap rounded-full px-2 text-xs font-semibold text-primary hover:bg-primary-soft xl:px-3"
            >
              {t('language')}
            </Link>
            {me || staff ? (
              <div className="flex items-center gap-1">
                {me ? (
                  <Link
                    href="/account/requests"
                    className="hidden min-h-11 max-w-32 items-center truncate rounded-full sm:flex px-2 text-sm font-semibold hover:bg-primary-soft"
                  >
                    {me.displayName}
                  </Link>
                ) : (
                  <a
                    href={process.env.ADMIN_URL ?? 'http://localhost:3001'}
                    title={t('backOffice')}
                    className="hidden min-h-11 max-w-56 items-center gap-1.5 rounded-full sm:flex px-2 text-sm font-semibold hover:bg-primary-soft"
                  >
                    <span className="whitespace-nowrap rounded-full bg-primary-soft px-2 py-0.5 text-xs text-primary">
                      {staff!.roles
                        .map((r) => (isAdminRole(r) ? ROLE_INFO[r].label : r))
                        .join(', ')}
                    </span>
                    <span className="hidden truncate 2xl:inline">{staff!.name}</span>
                  </a>
                )}
                <form action={logout}>
                  <button
                    type="submit"
                    className="flex min-h-11 items-center whitespace-nowrap rounded-full bg-primary px-3 text-sm font-semibold text-primary-ink hover:bg-primary/90 sm:px-4 xl:px-5"
                  >
                    {t('logout')}
                  </button>
                </form>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
              >
                {t('login')}
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

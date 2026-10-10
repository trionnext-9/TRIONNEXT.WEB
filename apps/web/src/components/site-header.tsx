import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { logout } from '@/lib/actions';
import { getMe, getToken } from '@/lib/session';

import { SearchForm } from './search-form';

function Wordmark() {
  return (
    <span className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
      <span aria-hidden className="relative inline-block h-5 w-7 rounded-[4px] bg-primary">
        <span className="absolute -left-1 top-1/2 size-2 -translate-y-1/2 rounded-full bg-bg" />
        <span className="absolute -right-1 top-1/2 size-2 -translate-y-1/2 rounded-full bg-bg" />
      </span>
      TRION<span className="text-primary">NEXT</span>
    </span>
  );
}

export async function SiteHeader() {
  const t = await getTranslations('nav');
  const locale = await getLocale();
  // อ่าน cookie นอก try เพื่อให้ Next รู้ว่าหน้านี้ dynamic; API ล่มแค่ซ่อนชื่อผู้ใช้ ไม่ทำให้ทั้งหน้าพัง
  const token = await getToken();
  const me = token ? await getMe().catch(() => null) : null;
  const otherLocale = locale === 'th' ? 'en' : 'th';
  const searchAction = locale === 'th' ? '/search' : `/${locale}/search`;
  return (
    <header className="sticky top-[calc(env(safe-area-inset-top,0px)+0.75rem)] z-40 px-3">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        {t('skip')}
      </a>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 rounded-[1.75rem] border border-line bg-surface/90 py-2 pl-5 pr-2 shadow-[0_8px_30px_-12px_rgba(15,31,79,0.25)] backdrop-blur md:rounded-full">
        <Link href="/" className="rounded-full focus-visible:outline-2 focus-visible:outline-primary" aria-label="Trion Next">
          <Wordmark />
        </Link>
        <nav aria-label={t('menu')} className="order-3 -ml-2 flex w-full gap-1 overflow-x-auto pb-1 text-sm font-semibold md:order-none md:w-auto md:pb-0">
          {[
            ['/events', t('agent')],
            ['/rentals', t('rentals')],
            ['/resale', t('resale')],
            ['/sell', t('sell')],
            ['/help', t('help')],
          ].map(([href, label]) => (
            <Link key={href} href={href!} className="flex min-h-11 items-center whitespace-nowrap rounded-full px-3 hover:bg-primary-soft hover:text-primary">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden w-64 xl:block">
            <SearchForm action={searchAction} />
          </div>
          <Link
            href="/"
            locale={otherLocale}
            className="flex min-h-11 items-center rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary-soft"
          >
            {t('language')}
          </Link>
          {me ? (
            <div className="flex items-center gap-1">
              <Link href="/account/requests" className="flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-primary-soft">
                {me.displayName}
              </Link>
              <form action={logout}>
                <button type="submit" className="min-h-11 rounded-full px-3 text-xs text-primary hover:bg-primary-soft">
                  {t('logout')}
                </button>
              </form>
            </div>
          ) : (
            <Link href="/login" className="flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90">
              {t('login')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

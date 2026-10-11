import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';

import { AccountSideNav } from '@/components/account-side-nav';
import { ACCOUNT_GROUPS, ACCOUNT_MENU } from '@/lib/account-menu';
import { logout } from '@/lib/actions';
import { getMe } from '@/lib/session';

/** หน้าบัญชีลูกค้า: เมนูข้างตาม sitemap (ลูกค้าเห็นเฉพาะของตัวเอง ไม่มีเมนูหลังบ้าน) */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('accountMenu');
  const tn = await getTranslations('nav');
  const me = await getMe().catch(() => null);
  const kycApproved = me?.kycStatus === 'APPROVED';

  const groups = ACCOUNT_GROUPS.map((g) => ({
    label: g === 'main' ? '' : t(`groups.${g}`),
    items: ACCOUNT_MENU.filter((m) => m.group === g).map((m) => ({
      href: m.href,
      label: t(`items.${m.key}.label`),
      soon: !m.ready,
      badge:
        m.kyc && !kycApproved
          ? t('kycRequired')
          : m.key === 'verify' && kycApproved
            ? t('kycDone')
            : undefined,
    })),
  }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10">
      <aside className="flex min-w-0 flex-col gap-3 md:sticky md:top-28 md:h-fit">
        {me ? (
          <div className="hidden flex-col px-3 md:flex">
            <span className="font-semibold">{me.displayName}</span>
            <span className="truncate text-xs text-muted">{me.email}</span>
          </div>
        ) : null}
        <AccountSideNav label={tn('menu')} groups={groups} />
        <form action={logout} className="hidden border-t border-line pt-3 md:block">
          <button
            type="submit"
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm font-medium text-danger hover:bg-marquee-soft"
          >
            {tn('logout')}
          </button>
        </form>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

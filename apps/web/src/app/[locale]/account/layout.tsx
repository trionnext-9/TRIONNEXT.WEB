import { getTranslations } from 'next-intl/server';
import { type ReactNode } from 'react';

import { Link } from '@/i18n/navigation';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations('nav');
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t('menu')} className="flex gap-2 border-b border-line pb-3 text-sm font-semibold">
        <Link href="/account/requests" className="flex min-h-11 items-center rounded-md px-3 hover:bg-surface-2">
          {t('myRequests')}
        </Link>
        <Link href="/account/tickets" className="flex min-h-11 items-center rounded-md px-3 hover:bg-surface-2">
          {t('myTickets')}
        </Link>
      </nav>
      {children}
    </div>
  );
}

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { ACCOUNT_GROUPS, ACCOUNT_MENU } from '@/lib/account-menu';
import { getMe, requireToken } from '@/lib/session';

export default async function AccountOverview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireToken(locale, '/account');
  const t = await getTranslations('accountMenu');
  const me = await getMe();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold">
          {t('hello', { name: me?.displayName ?? '' })}
        </h1>
        <p className="text-sm text-muted">{t('overviewLead')}</p>
      </header>
      {ACCOUNT_GROUPS.filter((g) => g !== 'main').map((g) => (
        <section key={g} aria-labelledby={`grp-${g}`} className="flex flex-col gap-3">
          <h2 id={`grp-${g}`} className="text-sm font-semibold text-muted">
            {t(`groups.${g}`)}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACCOUNT_MENU.filter((m) => m.group === g).map((m) => (
              <li key={m.key}>
                <Link
                  href={m.href}
                  className={`flex h-full flex-col gap-1 rounded-2xl border p-4 transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary ${
                    m.ready ? 'border-line bg-surface' : 'border-dashed border-line bg-surface-2/60'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t(`items.${m.key}.label`)}</span>
                    {m.ready ? null : (
                      <span className="text-[11px] font-semibold text-muted">{t('soon')}</span>
                    )}
                  </span>
                  <span className="text-xs text-muted">{t(`items.${m.key}.desc`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

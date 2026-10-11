import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { ACCOUNT_MENU } from '@/lib/account-menu';
import { requireToken } from '@/lib/session';

/** เมนูบัญชีที่ยังไม่ได้สร้าง — บอกตรงๆ ว่าจะเปิดใช้เมื่อไร แทนหน้าหลอก (หน้าที่สร้างแล้วมี route ของตัวเอง) */
export default async function AccountSectionPlaceholder({
  params,
}: {
  params: Promise<{ locale: string; section: string }>;
}) {
  const { locale, section } = await params;
  setRequestLocale(locale);
  const item = ACCOUNT_MENU.find((m) => !m.ready && m.href === `/account/${section}`);
  if (!item) notFound();
  await requireToken(locale, item.href);
  const t = await getTranslations('accountMenu');

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold">{t(`items.${item.key}.label`)}</h1>
        <p className="text-sm text-muted">{t(`items.${item.key}.desc`)}</p>
      </header>
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line p-6">
        <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">
          {t('soon')}
        </span>
        <h2 className="font-semibold">{t('comingTitle')}</h2>
        <p className="max-w-[60ch] text-sm text-muted">
          {t('comingBody', { prompt: item.prompt ?? '' })}
        </p>
        <Link
          href="/account"
          className="inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-primary-soft"
        >
          {t('backOverview')}
        </Link>
      </div>
    </div>
  );
}

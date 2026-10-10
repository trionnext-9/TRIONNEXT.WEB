import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  return (
    <footer className="mt-20 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between">
        <p className="max-w-md">{t('tagline')}</p>
        <nav className="flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/help" className="hover:text-ink">{t('terms')}</Link>
          <Link href="/help" className="hover:text-ink">{t('privacy')}</Link>
          <Link href="/help" className="hover:text-ink">{t('refund')}</Link>
          <span>{t('contact')}</span>
        </nav>
      </div>
    </footer>
  );
}

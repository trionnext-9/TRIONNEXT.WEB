import { EmptyState } from '@trionnext/ui';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('common');
  return (
    <EmptyState
      title={t('notFoundTitle')}
      description={t('notFoundBody')}
      action={
        <Link href="/" className="font-semibold text-primary">
          {t('home')} →
        </Link>
      }
    />
  );
}

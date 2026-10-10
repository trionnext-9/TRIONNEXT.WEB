'use client';

import { Button, EmptyState } from '@trionnext/ui';
import { useTranslations } from 'next-intl';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('common');
  return (
    <EmptyState
      title={t('errorTitle')}
      description={`${t('errorBody')}${error.digest ? ` · ${t('refNo', { id: error.digest })}` : ''}`}
      action={<Button onClick={reset}>{t('retry')}</Button>}
    />
  );
}

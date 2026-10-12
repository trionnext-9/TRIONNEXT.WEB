import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type DataList, type MyPaymentMethod } from '@/lib/account-types';
import { authedApi } from '@/lib/session';

import { Notice, PageHeader, PendingButton } from '../_components/account-ui';

export default async function PaymentMethodsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.paymentMethods');
  const tp = await getTranslations('accountPages.pending');
  const page = await authedApi<DataList<MyPaymentMethod>>(locale, '/account/payment-methods', '/me/payment-methods');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        intro={t('intro')}
        aside={<PendingButton id="add-card" label={t('add')} note={tp('note', { prompt: '07' })} />}
      />
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {page.data.map((m) => (
            <li key={m.id} className="flex aspect-[1.6] min-h-40 flex-col justify-between rounded-xl bg-navy p-5 text-white shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold uppercase tracking-wide">{m.brand}</span>
                {m.isDefault ? (
                  <Badge tone="primary" className="bg-white text-primary">
                    {t('default')}
                  </Badge>
                ) : null}
              </div>
              <span className="font-mono text-lg tracking-widest">
                <span className="sr-only">{t('endingIn', { last4: m.last4 })}</span>
                <span aria-hidden>•••• •••• •••• {m.last4}</span>
              </span>
              <span className="text-xs text-white/80">
                {t('expires', { mm: String(m.expMonth).padStart(2, '0'), yy: String(m.expYear).slice(-2) })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Notice title={t('securityTitle')}>{t('securityBody')}</Notice>
    </div>
  );
}

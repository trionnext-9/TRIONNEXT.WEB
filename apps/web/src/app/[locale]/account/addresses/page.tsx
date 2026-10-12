import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type DataList, type MyAddress } from '@/lib/account-types';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton } from '../_components/account-ui';

export default async function AddressesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.addresses');
  const tp = await getTranslations('accountPages.pending');
  const page = await authedApi<DataList<MyAddress>>(locale, '/account/addresses', '/me/addresses');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        intro={t('intro')}
        aside={<PendingButton id="add-address" label={t('add')} note={tp('note', { prompt: '02' })} />}
      />
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {page.data.map((a) => (
            <li
              key={a.id}
              className={`flex flex-col gap-2 rounded-lg border bg-surface p-5 ${a.isDefault ? 'border-primary/50' : 'border-line'}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-semibold">{a.label ?? t('noLabel')}</span>
                {a.isDefault ? <Badge tone="primary">{t('default')}</Badge> : null}
              </div>
              <address className="flex flex-col gap-0.5 text-sm not-italic">
                <span className="font-medium">{a.recipient}</span>
                {a.phone ? <span className="font-mono text-xs text-muted">{a.phone}</span> : null}
                <span>
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ''}
                </span>
                <span>
                  {t('area', { sub: a.subdistrict, district: a.district })} {a.province} {a.postalCode}
                </span>
              </address>
              {a.taxIdLast4 ? <p className="text-xs text-muted">{t('taxId', { last4: a.taxIdLast4 })}</p> : null}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">{t('usage')}</p>
    </div>
  );
}

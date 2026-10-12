import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type MyBankAccounts } from '@/lib/account-types';
import { date } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { Notice, PageHeader, PendingButton } from '../_components/account-ui';

export default async function BankAccountsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.bankAccounts');
  const tb = await getTranslations('accountPages.banks');
  const tp = await getTranslations('accountPages.pending');
  const res = await authedApi<MyBankAccounts>(locale, '/account/bank-accounts', '/me/bank-accounts');
  const kycOk = res.kycStatus === 'APPROVED';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        intro={t('intro')}
        aside={
          <PendingButton
            id="add-bank"
            label={t('add')}
            note={kycOk ? tp('note', { prompt: '12' }) : t('needKycShort')}
          />
        }
      />
      {kycOk ? (
        <Notice title={t('matchTitle')}>{t('matchBody')}</Notice>
      ) : (
        <Notice tone="warning" title={t('needKycTitle')}>
          <p>{t('needKycBody')}</p>
          <Link href="/account/verify" className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary">
            {t('goVerify')} →
          </Link>
        </Notice>
      )}
      {res.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {res.data.map((b) => (
            <li key={b.id} className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-semibold">{tb.has(b.bankCode) ? tb(b.bankCode) : b.bankCode}</span>
                <span className="flex gap-1.5">
                  {b.isDefault ? <Badge tone="primary">{t('default')}</Badge> : null}
                  <Badge tone={b.verifiedAt ? 'success' : 'warning'}>{b.verifiedAt ? t('verified') : t('unverified')}</Badge>
                </span>
              </div>
              <p className="text-sm">{b.accountName}</p>
              <p className="font-mono text-sm tracking-wider">
                <span className="sr-only">{t('endingIn', { last4: b.accountLast4 })}</span>
                <span aria-hidden>•••• •••• {b.accountLast4}</span>
              </p>
              <p className="text-xs text-muted">{t('addedAt', { date: date(b.createdAt, locale) })}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

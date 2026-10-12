import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type MyWallet } from '@/lib/account-types';
import { dateTime, money } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { Notice, PageHeader, PendingButton, SectionCard, StatTile } from '../_components/account-ui';

export default async function WalletPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.wallet');
  const tk = await getTranslations('accountPages.ledgerKind');
  const tp = await getTranslations('accountPages.pending');
  const w = await authedApi<MyWallet>(locale, '/account/wallet', '/me/wallet');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label={t('available')} value={money(w.balance.availableSatang)} hint={t('availableHint')} tone="primary" />
        <StatTile label={t('pending')} value={money(w.balance.pendingSatang)} hint={t('pendingHint')} />
        <StatTile label={t('held')} value={money(w.balance.heldSatang)} hint={t('heldHint')} />
      </div>
      {!w.hasLedger ? <Notice title={t('zeroTitle')}>{t('zeroBody')}</Notice> : null}
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-[60ch] flex-col gap-1 text-sm">
          <p className="font-semibold">{t('withdrawTitle')}</p>
          <p className="text-muted">{t('withdrawBody')}</p>
          <Link href="/account/bank-accounts" className="font-semibold text-primary">
            {t('bankLink')} →
          </Link>
        </div>
        <PendingButton id="withdraw" variant="primary" label={t('withdraw')} note={tp('note', { prompt: '12' })} />
      </div>
      <SectionCard id="tx" title={t('transactions')}>
        {w.data.length === 0 ? (
          <EmptyState title={t('emptyTitle')} description={t('emptyBody')} className="py-8" />
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {w.data.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{tk.has(e.kind) ? tk(e.kind) : e.kind}</span>
                  <span className="text-xs text-muted">
                    {t(`bucket.${e.bucket}`)} · {dateTime(e.createdAt, locale)}
                  </span>
                  {e.memo ? <span className="text-xs text-muted">{e.memo}</span> : null}
                </div>
                <span className={`font-mono tabular-nums ${e.signedAmountSatang >= 0 ? 'text-success' : 'text-ink'}`}>
                  {e.signedAmountSatang >= 0 ? '+' : '−'}
                  {money(Math.abs(e.signedAmountSatang))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

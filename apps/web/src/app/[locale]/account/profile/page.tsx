import { Badge } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type MyProfile } from '@/lib/account-types';
import { date, dateTime } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { InfoList, PageHeader, PendingButton, SectionCard } from '../_components/account-ui';

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.profile');
  const tk = await getTranslations('accountPages.kycStatus');
  const tp = await getTranslations('accountPages.pending');
  const p = await authedApi<MyProfile>(locale, '/account/profile', '/me/profile');
  const verified = (ok: boolean) => <Badge tone={ok ? 'success' : 'warning'}>{ok ? t('verified') : t('unverified')}</Badge>;
  const initial = (p.displayName.trim()[0] ?? '?').toUpperCase();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <div className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5">
        <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary font-display text-2xl font-bold text-primary-ink">
          {initial}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate font-display text-xl font-semibold">{p.displayName}</p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {t('memberSince', { date: date(p.createdAt, locale) })}
            <Link href="/account/verify">
              <Badge tone={p.kycStatus === 'APPROVED' ? 'success' : p.kycStatus === 'REJECTED' ? 'danger' : 'neutral'}>
                KYC · {tk(p.kycStatus)}
              </Badge>
            </Link>
          </p>
        </div>
      </div>
      <SectionCard id="personal" title={t('personal')}>
        <InfoList
          rows={[
            { label: t('displayName'), value: p.displayName },
            { label: t('fullName'), value: [p.firstName, p.lastName].filter(Boolean).join(' ') || t('notSet') },
            {
              label: t('email'),
              value: p.email ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="break-all">{p.email}</span>
                  {verified(p.emailVerified)}
                </span>
              ) : (
                t('notSet')
              ),
            },
            {
              label: t('phone'),
              value: p.phone ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono">{p.phone}</span>
                  {verified(p.phoneVerified)}
                </span>
              ) : (
                t('notSet')
              ),
            },
            { label: t('locale'), value: t(`lang.${p.locale === 'en' ? 'en' : 'th'}`) },
            { label: t('lastLogin'), value: p.lastLoginAt ? dateTime(p.lastLoginAt, locale) : '—' },
          ]}
        />
        <p className="text-xs text-muted">{t('phoneMaskNote')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <PendingButton id="edit-profile" label={t('edit')} note={tp('note', { prompt: '02' })} />
          {!p.phoneVerified ? <PendingButton id="verify-phone" label={t('verifyPhone')} note={tp('note', { prompt: '02' })} /> : null}
        </div>
      </SectionCard>
    </div>
  );
}

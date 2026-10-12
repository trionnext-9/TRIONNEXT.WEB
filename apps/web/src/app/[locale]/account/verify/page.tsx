import { Badge } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type MyKyc } from '@/lib/account-types';
import { dateTime } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { InfoList, PageHeader, PendingButton, SectionCard } from '../_components/account-ui';

const TONE = { NONE: 'neutral', PENDING: 'warning', APPROVED: 'success', REJECTED: 'danger' } as const;
const PANEL = {
  NONE: 'border-line bg-surface',
  PENDING: 'border-warning/40 bg-warning-soft',
  APPROVED: 'border-success/40 bg-success-soft',
  REJECTED: 'border-danger/40 bg-danger-soft',
} as const;

/** เลขบัตรประชาชน 13 หลัก (X-XXXX-XXXXX-XX-X) แสดงเฉพาะ 4 หลักท้าย */
const maskNationalId = (l4: string) => `•-••••-••••${l4.slice(0, 1)}-${l4.slice(1, 3)}-${l4.slice(3)}`;

export default async function VerifyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.verify');
  const tk = await getTranslations('accountPages.kycStatus');
  const tp = await getTranslations('accountPages.pending');
  const k = await authedApi<MyKyc>(locale, '/account/verify', '/me/verify');
  const status = k.kycStatus in TONE ? k.kycStatus : 'NONE';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <section aria-labelledby="kyc-status" className={`flex flex-col gap-3 rounded-lg border p-5 ${PANEL[status]}`}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="kyc-status" className="font-display text-xl font-bold">
            {t(`head.${status}`)}
          </h2>
          <Badge tone={TONE[status]}>{tk(status)}</Badge>
        </div>
        <p className="max-w-[65ch] text-sm">{t(`body.${status}`)}</p>
        {status === 'NONE' || status === 'REJECTED' ? (
          <PendingButton
            id="kyc-start"
            variant="primary"
            label={status === 'REJECTED' ? t('resubmit') : t('start')}
            note={tp('note', { prompt: '02' })}
          />
        ) : null}
      </section>

      {k.latest ? (
        <SectionCard id="latest" title={t('latest')}>
          <InfoList
            rows={[
              { label: t('status'), value: <Badge tone={TONE[k.latest.status as keyof typeof TONE] ?? 'neutral'}>{tk(k.latest.status)}</Badge> },
              { label: t('nameTh'), value: k.latest.fullNameTh },
              ...(k.latest.fullNameEn ? [{ label: t('nameEn'), value: k.latest.fullNameEn }] : []),
              { label: t('nationalId'), value: <span className="font-mono">{maskNationalId(k.latest.nationalIdLast4)}</span> },
              { label: t('submittedAt'), value: dateTime(k.latest.createdAt, locale) },
              { label: t('reviewedAt'), value: k.latest.reviewedAt ? dateTime(k.latest.reviewedAt, locale) : t('notReviewed') },
              ...(k.latest.rejectReason ? [{ label: t('rejectReason'), value: k.latest.rejectReason }] : []),
            ]}
          />
          <p className="text-xs text-muted">{t('privacy')}</p>
        </SectionCard>
      ) : null}

      <SectionCard id="why" title={t('whyTitle')}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          <li>{t('why1')}</li>
          <li>{t('why2')}</li>
          <li>{t('why3')}</li>
        </ul>
      </SectionCard>
    </div>
  );
}

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ComingSoonAction } from '@/components/coming-soon';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { type PublicSettings } from '@/lib/types';

export async function generateMetadata() {
  const t = await getTranslations('sell');
  return { title: t('title') };
}

export default async function SellPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('sell');
  const { resale } = await api<PublicSettings>('/settings/public');
  const steps = [
    t('step1'),
    t('step2', { cap: resale.priceCapPercent, min: money(resale.minPriceSatang, true) }),
    t('step3'),
    t('step4'),
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-6">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{t('title')}</h1>
        <p className="max-w-[60ch] text-muted">{t('intro')}</p>
        <ol className="flex flex-col gap-3">
          {steps.map((s, i) => (
            <li key={s} className="flex gap-4 rounded-lg border border-line bg-surface p-4">
              <span className="font-mono text-sm font-semibold text-marquee">0{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>
      <aside className="flex h-fit flex-col gap-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-bold">{t('fees')}</h2>
        <ul className="flex flex-col gap-2 text-sm">
          <li>{t('sellerFee', { percent: resale.sellerFeePercent })}</li>
          <li>{t('buyerFeeLine', { percent: resale.buyerFeePercent, min: money(resale.buyerFeeMinSatang, true) })}</li>
        </ul>
        <p className="text-xs text-muted">{t('kyc')}</p>
        <ComingSoonAction label={t('cta')} note={t('ctaNote')} />
      </aside>
    </div>
  );
}

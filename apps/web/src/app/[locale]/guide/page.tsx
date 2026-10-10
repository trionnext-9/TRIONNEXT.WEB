import { getTranslations, setRequestLocale } from 'next-intl/server';
import { type ReactNode } from 'react';

import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { type PublicSettings } from '@/lib/types';

export async function generateMetadata() {
  const t = await getTranslations('guide');
  return { title: t('title') };
}

function GuideSection({
  id,
  title,
  intro,
  steps,
  aside,
  cta,
}: {
  id: string;
  title: string;
  intro: string;
  steps: string[][];
  aside?: ReactNode;
  cta: { href: string; label: string };
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-28 flex-col gap-5 border-t border-line pt-10"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${id}-title`} className="font-display text-2xl font-bold tracking-tight">
            {title}
          </h2>
          <p className="max-w-[60ch] text-sm text-muted">{intro}</p>
        </div>
        <Link
          href={cta.href}
          className="inline-flex min-h-11 w-fit shrink-0 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink hover:bg-primary/90"
        >
          {cta.label} →
        </Link>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2">
        {steps.map(([head, body], i) => (
          <li
            key={head}
            className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-2xl border border-line bg-surface p-4"
          >
            <span className="row-span-2 grid size-8 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary tabular-nums">
              {i + 1}
            </span>
            <h3 className={`leading-snug ${body ? 'font-semibold' : 'self-center'}`}>{head}</h3>
            {body ? <p className="text-sm text-muted">{body}</p> : null}
          </li>
        ))}
      </ol>
      {aside}
    </section>
  );
}

export default async function GuidePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('guide');
  const th = await getTranslations('home');
  const ts = await getTranslations('sell');
  const tn = await getTranslations('nav');
  const { resale } = await api<PublicSettings>('/settings/public');

  const toc = [
    ['#buy', tn('guideBuy')],
    ['#sell', tn('guideSell')],
    ['#rent', tn('guideRent')],
  ];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{t('title')}</h1>
        <p className="max-w-[60ch] text-muted">{t('intro')}</p>
        <nav aria-label={t('toc')} className="flex flex-wrap gap-2">
          {toc.map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold hover:border-primary hover:bg-primary-soft hover:text-primary"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* ขั้นตอนการซื้อบัตร = บริการฝากกด (Trion Next ไม่ขายบัตรเอง — ทีมงานกดบนแพลตฟอร์มผู้จัด) */}
      <GuideSection
        id="buy"
        title={tn('guideBuy')}
        intro={t('buyIntro')}
        steps={[1, 2, 3, 4].map((n) => [th(`step${n}Title`), th(`step${n}Body`)])}
        cta={{ href: '/events', label: th('heroCta') }}
      />

      <GuideSection
        id="sell"
        title={tn('guideSell')}
        intro={ts('intro')}
        steps={[
          [ts('step1'), ''],
          [
            ts('step2', { cap: resale.priceCapPercent, min: money(resale.minPriceSatang, true) }),
            '',
          ],
          [ts('step3'), ''],
          [ts('step4'), ''],
        ]}
        cta={{ href: '/sell', label: t('sellCta') }}
        aside={
          <div className="flex flex-col gap-1 rounded-2xl bg-surface-2 p-4 text-sm">
            <span className="font-semibold">{ts('fees')}</span>
            <span className="text-muted">
              {ts('sellerFee', { percent: resale.sellerFeePercent })} ·{' '}
              {ts('buyerFeeLine', {
                percent: resale.buyerFeePercent,
                min: money(resale.buyerFeeMinSatang, true),
              })}
            </span>
            <span className="text-xs text-muted">{ts('kyc')}</span>
          </div>
        }
      />

      <GuideSection
        id="rent"
        title={tn('guideRent')}
        intro={t('rentIntro')}
        steps={[1, 2, 3, 4].map((n) => [t(`rentStep${n}Title`), t(`rentStep${n}Body`)])}
        cta={{ href: '/rentals', label: t('rentCta') }}
        aside={
          <div className="flex flex-col gap-1 rounded-2xl bg-surface-2 p-4 text-sm">
            <span className="font-semibold">{t('rentCancelTitle')}</span>
            <span className="text-muted">{t('rentCancelBody')}</span>
          </div>
        }
      />

      <p className="text-sm text-muted">
        {t('moreHelp')}{' '}
        <Link
          href="/help"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {tn('help')}
        </Link>
      </p>
    </div>
  );
}

import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ComingSoonAction } from '@/components/coming-soon';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { hueOf, money } from '@/lib/format';
import { type RentalDetail } from '@/lib/types';

async function load(slug: string) {
  try {
    return await api<RentalDetail>(`/rentals/products/${encodeURIComponent(slug)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: (await load(slug)).name };
}

export default async function RentalDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = await load(slug);
  const t = await getTranslations('rentals');
  const h = hueOf(p.brand);

  return (
    <div className="flex flex-col gap-8">
      <Link href="/rentals" className="text-sm text-muted hover:text-ink">
        ← {t('title')}
      </Link>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <div
            role="img"
            aria-label={p.name}
            className="flex aspect-[16/9] max-w-full items-end rounded-lg p-6"
            style={{ background: `linear-gradient(135deg, hsl(${h} 12% 86%), hsl(${h} 18% 68%))` }}
          >
            <span className="font-mono text-xs uppercase tracking-widest text-[#20262d]">
              {t(p.type)} · {p.brand}
            </span>
          </div>
          <h1 className="font-display text-3xl font-bold">{p.name}</h1>
          <section aria-labelledby="specs" className="flex flex-col gap-2">
            <h2 id="specs" className="font-display text-xl font-bold">
              {t('specs')}
            </h2>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-lg border border-line bg-surface p-4 text-sm">
              {Object.entries(p.specs).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-mono text-xs uppercase text-muted">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="rules" className="flex flex-col gap-2">
            <h2 id="rules" className="font-display text-xl font-bold">
              {t('rules')}
            </h2>
            <ul className="flex flex-col gap-2 text-sm">
              <li>· {t('ruleMax', { n: p.maxDays })}</li>
              <li>· {t('ruleLate')}</li>
              <li>· {t('ruleCancel')}</li>
              <li>· {t('ruleKyc')}</li>
            </ul>
          </section>
        </div>

        <aside className="flex h-fit flex-col gap-5 rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-24">
          <section aria-labelledby="price" className="flex flex-col gap-2">
            <h2 id="price" className="font-display text-lg font-bold">
              {t('pricing')}
            </h2>
            <ul className="flex flex-col gap-1.5 text-sm">
              {p.pricing.map((tier) => (
                <li key={tier.days} className="flex justify-between gap-3">
                  <span>{t('days', { n: tier.days })}</span>
                  <span className="font-mono tabular-nums">{money(tier.priceSatang)}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">{t('extraDay', { price: money(p.extraDaySatang, true) })}</p>
            <p className="rounded-md bg-surface-2 p-2 text-sm font-semibold">{t('deposit', { amount: money(p.depositSatang) })}</p>
          </section>
          {p.accessories.length > 0 ? (
            <section aria-labelledby="acc" className="flex flex-col gap-2">
              <h2 id="acc" className="font-display font-bold">
                {t('accessories')}
              </h2>
              <ul className="flex flex-col gap-1 text-sm">
                {p.accessories.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3">
                    <span>{a.name}</span>
                    <span className="font-mono text-xs tabular-nums text-muted">
                      {money(a.pricePerDaySatang, true)}/{t('days', { n: 1 })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {p.branches.map((b) => (
            <p key={b.id} className="text-xs text-muted">
              {t('branch')} <span className="font-semibold text-ink">{b.name}</span> — {b.address}
            </p>
          ))}
          <p className={`text-sm font-semibold ${p.unitsAvailable > 0 ? 'text-success' : 'text-danger'}`}>
            {p.unitsAvailable > 0 ? t('units', { n: p.unitsAvailable }) : t('noUnits')}
          </p>
          <ComingSoonAction label={t('book')} note={t('bookNote')} />
        </aside>
      </div>
    </div>
  );
}

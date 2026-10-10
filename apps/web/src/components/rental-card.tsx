import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { hueOf, money } from '@/lib/format';
import { type RentalItem } from '@/lib/types';

export async function RentalCard({ item }: { item: RentalItem }) {
  const t = await getTranslations('rentals');
  const h = hueOf(item.brand);
  return (
    <article className="relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-shadow hover:shadow-md focus-within:shadow-md">
      <div
        role="img"
        aria-label={item.name}
        className="flex aspect-[4/3] max-w-full items-end p-4"
        style={{ background: `linear-gradient(135deg, hsl(${h} 12% 86%), hsl(${h} 18% 72%))` }}
      >
        <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold text-[#20262d] backdrop-blur">
          {t(item.type)} · {item.brand}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-display text-sm font-semibold leading-snug">
          <Link
            href={`/rentals/${item.slug}`}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {item.name}
          </Link>
        </h3>
        <p className="text-xs text-muted">{Object.values(item.specs).slice(0, 2).join(' · ')}</p>
        <div className="mt-auto flex flex-col gap-0.5 pt-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
          {item.fromPricePerDaySatang != null ? (
            <span className="font-display font-bold tabular-nums">
              {t('from', { price: money(item.fromPricePerDaySatang, true) })}
            </span>
          ) : null}
          <span className={`text-xs ${item.unitsAvailable > 0 ? 'text-success' : 'text-danger'}`}>
            {item.unitsAvailable > 0 ? t('units', { n: item.unitsAvailable }) : t('noUnits')}
          </span>
        </div>
        <span className="text-[11px] text-muted">
          {t('deposit', { amount: money(item.depositSatang, true) })}
        </span>
      </div>
    </article>
  );
}

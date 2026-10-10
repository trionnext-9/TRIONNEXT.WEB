import { Badge } from '@trionnext/ui';
import { getLocale, getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { date, money } from '@/lib/format';
import { type ResaleItem } from '@/lib/types';

export async function ResaleCard({ item }: { item: ResaleItem }) {
  const t = await getTranslations('resale');
  const tc = await getTranslations('common');
  const locale = await getLocale();
  const diff = Math.round(((item.askPriceSatang - item.faceValueSatang) * 100) / item.faceValueSatang);
  return (
    <article className="relative flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 transition-shadow hover:shadow-md focus-within:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        {item.verified ? <Badge tone="primary">✓ {t('verified')}</Badge> : <Badge>{t('external')}</Badge>}
      </div>
      <h3 className="font-display text-sm font-semibold leading-snug text-balance">
        <Link href={`/resale/${item.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
          {item.event.title}
        </Link>
      </h3>
      <p className="text-xs text-muted">
        {t('show', { label: item.showtime.label ?? '' })} · {date(item.showtime.startsAt, locale)}
      </p>
      <p className="font-mono text-xs">
        {item.sectionLabel}
        {item.rowLabel ? ` · ${item.rowLabel}` : ''}
        {item.seatLabel ? `${item.seatLabel}` : ''} · {tc('tickets', { count: item.quantity })}
      </p>
      <div className="mt-auto flex items-end justify-between gap-2">
        <div className="flex flex-col">
          <span className="font-display text-lg font-bold tabular-nums">{money(item.askPriceSatang)}</span>
          <span className="text-[11px] text-muted">{t('face', { price: money(item.faceValueSatang) })}</span>
        </div>
        <span className={`font-mono text-xs ${diff > 0 ? 'text-warning' : 'text-success'}`}>
          {t('vsFace', { sign: diff > 0 ? '+' : '', percent: diff })}
        </span>
      </div>
    </article>
  );
}

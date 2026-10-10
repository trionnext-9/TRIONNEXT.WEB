import { Badge } from '@trionnext/ui';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ComingSoonAction } from '@/components/coming-soon';
import { Link } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import { type ResaleItem } from '@/lib/types';

async function load(id: string) {
  try {
    return await api<ResaleItem>(`/resale/listings/${encodeURIComponent(id)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await load(id);
  return { title: `${r.event.title} · ${r.sectionLabel}` };
}

export default async function ResaleDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const r = await load(id);
  const t = await getTranslations('resale');
  const tc = await getTranslations('common');
  const diff = Math.round(((r.askPriceSatang - r.faceValueSatang) * 100) / r.faceValueSatang);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <Link href="/resale" className="text-sm text-muted hover:text-ink">
          ← {t('title')}
        </Link>
        {r.verified ? (
          <div className="flex flex-col gap-1 rounded-lg border border-primary bg-primary-soft p-4">
            <Badge tone="primary" className="w-fit">✓ {t('verified')}</Badge>
            <p className="text-sm">{t('verifiedNote')}</p>
          </div>
        ) : (
          <Badge className="w-fit">{t('external')}</Badge>
        )}
        <h1 className="font-display text-3xl font-bold">
          <Link href={`/events/${r.event.slug}`}>{r.event.title}</Link>
        </h1>
        <p className="text-muted">
          {r.event.venueName} · {t('show', { label: r.showtime.label ?? '' })} · {dateTime(r.showtime.startsAt, locale)}
        </p>
        <div className="flex flex-wrap gap-3 font-mono text-sm">
          <span className="rounded-md border border-dashed border-line px-3 py-2">{r.sectionLabel}</span>
          {r.rowLabel ? <span className="rounded-md border border-dashed border-line px-3 py-2">{r.rowLabel}</span> : null}
          {r.seatLabel ? <span className="rounded-md border border-dashed border-line px-3 py-2">{r.seatLabel}</span> : null}
          <span className="rounded-md border border-dashed border-line px-3 py-2">{tc('tickets', { count: r.quantity })}</span>
        </div>
        {r.quantity > 1 ? <p className="text-sm text-warning">{t('set', { n: r.quantity })}</p> : null}
        <p className="max-w-[65ch] text-sm text-muted">{t('intro')}</p>
      </div>
      <aside className="flex h-fit flex-col gap-4 rounded-lg border border-line bg-surface p-5 lg:sticky lg:top-24">
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt>{t('ask')}</dt>
            <dd className="font-mono tabular-nums">{money(r.askPriceSatang)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>{t('buyerFee')}</dt>
            <dd className="font-mono tabular-nums">{money(r.buyerFeeSatang)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-dashed border-line pt-2 text-base font-bold">
            <dt>{t('total')}</dt>
            <dd className="font-mono tabular-nums">{money(r.buyerTotalSatang)}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">
          {t('face', { price: money(r.faceValueSatang) })} ·{' '}
          <span className={diff > 0 ? 'text-warning' : 'text-success'}>{t('vsFace', { sign: diff > 0 ? '+' : '', percent: diff })}</span>
        </p>
        <ComingSoonAction label={t('buy')} note={t('buyNote')} />
      </aside>
    </div>
  );
}

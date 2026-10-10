import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Poster } from '@/components/poster';
import { Link } from '@/i18n/navigation';
import { date, money } from '@/lib/format';
import { authedApi } from '@/lib/session';
import { type Page, type TicketItem } from '@/lib/types';

export default async function MyTicketsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('tickets');
  const ts = await getTranslations('ticketStatus');
  const tl = await getTranslations('listing');
  const page = await authedApi<Page<TicketItem>>(locale, '/account/tickets', '/me/tickets');

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
        <p className="max-w-[65ch] text-sm text-muted">{t('intro')}</p>
      </header>
      {page.data.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {page.data.map((tk) => (
            <li key={tk.id} className="grid grid-cols-[7rem_minmax(0,1fr)] overflow-hidden rounded-lg border border-line bg-surface">
              <Poster
                seed={tk.event?.slug ?? tk.id}
                headline={tk.zoneLabel}
                label={tl('posterAlt', { title: tk.event?.title ?? '' })}
                size="sm"
              />
              <div className="relative flex min-w-0 flex-col gap-2 border-l-2 border-dashed border-line p-4">
                <span aria-hidden className="absolute -left-[9px] -top-2 size-4 rounded-full border border-line bg-bg" />
                <span aria-hidden className="absolute -bottom-2 -left-[9px] size-4 rounded-full border border-line bg-bg" />
                <Badge tone={tk.status === 'DELIVERED' ? 'success' : tk.status === 'LISTED_FOR_RESALE' ? 'marquee' : 'primary'} className="w-fit">
                  {ts(tk.status as 'DELIVERED')}
                </Badge>
                <h2 className="font-display font-semibold leading-snug">
                  {tk.event ? <Link href={`/events/${tk.event.slug}`}>{tk.event.title}</Link> : '—'}
                </h2>
                <p className="font-mono text-xs">
                  {tk.showtime?.label} · {tk.showtime ? date(tk.showtime.startsAt, locale) : ''} · {tk.zoneLabel}
                  {tk.seatLabel ? ` · ${tk.seatLabel}` : ''}
                </p>
                <p className="text-xs text-muted">{money(tk.faceValueSatang)}</p>
                {tk.deliveryRef ? <p className="font-mono text-xs text-muted">{t('tracking', { ref: tk.deliveryRef })}</p> : null}
                <Link href={`/account/requests/${tk.requestNo}`} className="mt-auto text-xs font-semibold text-primary">
                  {t('fromRequest', { no: tk.requestNo })} →
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

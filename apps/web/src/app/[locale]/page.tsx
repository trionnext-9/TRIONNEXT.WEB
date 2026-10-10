import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';

import { ListingCard } from '@/components/listing-card';
import { Poster } from '@/components/poster';
import { RentalCard } from '@/components/rental-card';
import { ResaleCard } from '@/components/resale-card';
import { SearchForm } from '@/components/search-form';
import { Section } from '@/components/section';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { dayMonth, time } from '@/lib/format';
import { type HomeData } from '@/lib/types';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tl = await getTranslations('listing');
  const home = await api<HomeData>('/home');
  const now = Date.now();
  const searchAction = (await getLocale()) === 'th' ? '/search' : `/${locale}/search`;

  const steps = [
    [t('step1Title'), t('step1Body')],
    [t('step2Title'), t('step2Body')],
    [t('step3Title'), t('step3Body')],
    [t('step4Title'), t('step4Body')],
  ];

  return (
    <>
      {/* 1. Banner / Campaign */}
      <section aria-label={t('heroEyebrow')} className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center gap-5 py-4">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-primary">{t('heroEyebrow')}</span>
          <h1 className="font-display text-3xl font-bold leading-tight sm:text-5xl">{t('heroTitle')}</h1>
          <p className="max-w-[60ch] text-muted">{t('heroBody')}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/events" className="flex min-h-12 items-center rounded-md bg-primary px-6 font-semibold text-primary-ink">
              {t('heroCta')}
            </Link>
            <Link href="#how" className="flex min-h-12 items-center rounded-md border border-line bg-surface px-6 font-semibold">
              {t('heroSecondary')}
            </Link>
          </div>
        </div>
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2" aria-roledescription="carousel">
          {home.banners.map((b) => (
            <Link
              key={b.id}
              href={b.linkUrl ?? '/'}
              className="relative aspect-[4/5] w-[78%] max-w-full shrink-0 snap-start overflow-hidden rounded-lg sm:w-[60%] lg:w-[80%]"
            >
              <Poster seed={b.id} headline={b.title} label={b.title} size="lg" />
            </Link>
          ))}
        </div>
      </section>

      {/* 2. Search bar */}
      <section aria-label={t('searchTitle')} className="rounded-lg border border-line bg-surface p-4 sm:p-6">
        <SearchForm action={searchAction} large />
      </section>

      {/* 3. งานที่เปิดรับฝากกด (ใกล้เปิดขาย) */}
      <Section id="open" title={t('openTitle')} sub={t('openSub')} href="/events?status=open" hrefLabel={(await getTranslations('common'))('viewAll')}>
        <div className="grid gap-4 md:grid-cols-2">
          {home.openForRequests.map((l) => (
            <ListingCard key={l.id} listing={l} now={now} />
          ))}
        </div>
      </Section>

      {/* 4. Event เร็วๆ นี้ */}
      <Section id="upcoming" title={t('upcomingTitle')} sub={t('upcomingSub')}>
        <ol className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {home.upcomingEvents.map((l) => {
            const d = l.firstShowAt ? dayMonth(l.firstShowAt, locale) : null;
            return (
              <li key={l.id} className="relative grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-4 p-4 hover:bg-surface-2">
                <div className="flex flex-col items-center rounded-md bg-surface-2 py-2 font-mono leading-tight">
                  <span className="text-[11px] uppercase text-muted">{d?.weekday}</span>
                  <span className="font-display text-2xl font-bold">{d?.day}</span>
                  <span className="text-[11px] uppercase">{d?.month}</span>
                </div>
                <div className="min-w-0">
                  <Link href={`/events/${l.slug}`} className="font-semibold after:absolute after:inset-0">
                    {l.title}
                  </Link>
                  <p className="truncate text-xs text-muted">
                    {l.venueName} · {l.firstShowAt ? time(l.firstShowAt, locale) : ''}
                  </p>
                </div>
                <span className="hidden text-xs text-muted sm:block">{tl('platform', { name: l.platformName })}</span>
              </li>
            );
          })}
        </ol>
      </Section>

      {/* 5. วิธีใช้บริการกดแทน 4 ขั้น (ลำดับจริงของบริการ) */}
      <Section id="how" title={t('stepsTitle')}>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5">
              <span className="font-mono text-sm font-semibold text-marquee">0{i + 1}</span>
              <h3 className="font-display text-lg font-semibold">{title}</h3>
              <p className="text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* 6. บัตรกำลังฝากขาย */}
      <Section id="resale" title={t('resaleTitle')} sub={t('resaleSub')} href="/resale" hrefLabel={(await getTranslations('common'))('viewAll')}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {home.resaleHighlights.map((r) => (
            <ResaleCard key={r.id} item={r} />
          ))}
        </div>
      </Section>

      {/* 7. กล้องแนะนำ */}
      <Section id="rentals" title={t('rentalTitle')} sub={t('rentalSub')} href="/rentals" hrefLabel={(await getTranslations('common'))('viewAll')}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {home.featuredRentals.map((r) => (
            <RentalCard key={r.id} item={r} />
          ))}
        </div>
      </Section>

      {/* 8. Promotion */}
      {home.promotions.length > 0 ? (
        <Section id="promo" title={t('promoTitle')}>
          <div className="grid gap-4 md:grid-cols-2">
            {home.promotions.map((p) => (
              <Link
                key={p.id}
                href={p.linkUrl ?? '/'}
                className="flex flex-col gap-2 rounded-lg border border-dashed border-marquee bg-marquee-soft p-5"
              >
                <span className="font-display text-lg font-semibold">{p.title}</span>
                <span className="text-sm text-muted">{p.body}</span>
              </Link>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  );
}

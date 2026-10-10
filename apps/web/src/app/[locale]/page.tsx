import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { type ReactNode } from 'react';

import { BannerCarousel } from '@/components/banner-carousel';
import { ListingCard } from '@/components/listing-card';
import { Poster } from '@/components/poster';
import { RentalCard } from '@/components/rental-card';
import { ResaleCard } from '@/components/resale-card';
import { SearchForm } from '@/components/search-form';
import { Section } from '@/components/section';
import { ShowreelSpiral, type ShowreelEvent } from '@/components/showreel-spiral';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { date, dayMonth, time } from '@/lib/format';
import { type HomeData, type ListingSummary, type Page } from '@/lib/types';

// จัดข้อความใน Banner ให้ตรงขอบเนื้อหา (main: max-w-6xl + px-4; Banner เว้นขอบจอ 0.75rem)
const BANNER_PAD = 'px-[max(1.25rem,calc((100vw-72rem)/2+0.25rem))]';
const BANNER_LEFT = 'left-[max(1.25rem,calc((100vw-72rem)/2+0.25rem))]';

/** ไอคอนเส้นเรียบๆ สำหรับการ์ดบริการ (ตกแต่งเท่านั้น) */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6">
      {children}
    </svg>
  );
}

function ArrowPill({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  return (
    <span
      aria-hidden
      className={`grid size-11 place-items-center rounded-full text-lg transition-transform group-hover:-rotate-45 ${
        tone === 'dark' ? 'bg-white text-deep' : 'bg-primary text-primary-ink'
      }`}
    >
      →
    </span>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tl = await getTranslations('listing');
  const tn = await getTranslations('nav');
  const ts = await getTranslations('sell');
  const tc = await getTranslations('common');
  const tst = await getTranslations('status');
  const [home, allEvents] = await Promise.all([api<HomeData>('/home'), api<Page<ListingSummary>>('/events')]);
  const now = Date.now();
  const searchAction = (await getLocale()) === 'th' ? '/search' : `/${locale}/search`;

  // โชว์รีลเกลียว: รายชื่องานทั้งหมด เรียงตามวันแสดง
  const showreel: ShowreelEvent[] = [...allEvents.data]
    .sort((a, b) => (a.firstShowAt ?? '').localeCompare(b.firstShowAt ?? ''))
    .map((l) => ({
      slug: l.slug,
      title: l.title,
      headline: l.artists[0] ?? l.title,
      dateLabel: l.firstShowAt ? date(l.firstShowAt, locale) : '',
      venue: `${l.venueName} · ${l.province}`,
      statusLabel: tst(l.status === 'OPEN' && l.nearlyFull ? 'NEARLY_FULL' : l.status),
    }));

  // Banner: แคมเปญก่อน แล้วตามด้วยโปรโมชั่น
  const slides = [
    ...home.banners.map((b) => ({ id: b.id, title: b.title, body: undefined, linkUrl: b.linkUrl, isPromo: false })),
    ...home.promotions.map((p) => ({ id: p.id, title: p.title, body: p.body, linkUrl: p.linkUrl, isPromo: true })),
  ];

  // แพลตฟอร์มที่ทีมงานกดให้ — ดึงจากงานจริงบนหน้า ไม่ใช่รายชื่อพาร์ทเนอร์
  const platforms = [...new Set([...home.openForRequests, ...home.upcomingEvents].map((l) => l.platformName))];

  const steps = [
    [t('step1Title'), t('step1Body')],
    [t('step2Title'), t('step2Body')],
    [t('step3Title'), t('step3Body')],
    [t('step4Title'), t('step4Body')],
  ];

  const services = [
    {
      href: '/events',
      title: tn('agent'),
      body: t('svcAgentBody'),
      className: 'bg-deep text-deep-ink sm:col-span-2 lg:col-span-1',
      iconClass: 'bg-white/10 text-white',
      bodyClass: 'text-deep-muted',
      dark: true,
      icon: (
        <Icon>
          <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" />
          <path d="M14 6v12" strokeDasharray="2 2.5" />
        </Icon>
      ),
    },
    {
      href: '/rentals',
      title: tn('rentals'),
      body: t('rentalSub'),
      className: 'border border-line bg-surface',
      iconClass: 'bg-primary-soft text-primary',
      bodyClass: 'text-muted',
      dark: false,
      icon: (
        <Icon>
          <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
          <circle cx="12" cy="13" r="3.5" />
        </Icon>
      ),
    },
    {
      href: '/resale',
      title: tn('resale'),
      body: t('resaleSub'),
      className: 'bg-primary-soft',
      iconClass: 'bg-surface text-primary',
      bodyClass: 'text-muted',
      dark: false,
      icon: (
        <Icon>
          <path d="M7 7h11l-3-3M17 17H6l3 3" />
        </Icon>
      ),
    },
    {
      href: '/sell',
      title: tn('sell'),
      body: ts('intro'),
      className: 'border border-line bg-surface-2',
      iconClass: 'bg-surface text-primary',
      bodyClass: 'text-muted',
      dark: false,
      icon: (
        <Icon>
          <path d="M3 12V4h8l9 9-8 8Z" />
          <circle cx="7.5" cy="8.5" r="1.3" />
        </Icon>
      ),
    },
  ];

  return (
    <>
      {/* 0. โชว์รีลงานคอนเสิร์ตแบบเกลียว 3 มิติ (หมุนได้) — ธีมมืด เกือบเต็มจอ */}
      {showreel.length > 0 ? (
        <div className="relative left-1/2 -mt-5 w-screen -translate-x-1/2 px-3">
          <div className="mx-auto max-w-[90rem]">
            <ShowreelSpiral events={showreel} />
          </div>
        </div>
      ) : null}

      {/* 1. Banner / Campaign + Promotion — การ์ดโค้งใหญ่ เกือบเต็มจอ */}
      <div className={`relative left-1/2 w-screen -translate-x-1/2 px-3 ${showreel.length > 0 ? '' : '-mt-5'}`}>
        <BannerCarousel
          label={t('bannerLabel')}
          className="mx-auto h-[26rem] max-w-[90rem] rounded-[2rem] sm:h-[30rem] lg:h-[34rem]"
          controlsClassName="bottom-14"
        >
          {slides.map((b) => (
            <Link key={b.id} href={b.linkUrl ?? '/'} className="group block h-full">
              <Poster
                seed={b.id}
                headline={b.title}
                sub={b.body}
                label={b.body ? `${b.title} — ${b.body}` : b.title}
                size="lg"
                className={`pb-28 ${BANNER_PAD}`}
              >
                <span className="mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-white py-1 pl-5 pr-1 text-sm font-semibold text-ink shadow-sm">
                  {t('slideCta')}
                  <span aria-hidden className="grid size-9 place-items-center rounded-full bg-primary text-primary-ink transition-transform group-hover:-rotate-45">
                    →
                  </span>
                </span>
              </Poster>
              {b.isPromo ? (
                <span className={`absolute top-8 font-display text-4xl font-bold leading-none text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] sm:text-6xl ${BANNER_LEFT}`}>
                  {t('promoTitle')}
                </span>
              ) : null}
            </Link>
          ))}
        </BannerCarousel>
      </div>

      {/* 2. Event เร็วๆ นี้ — การ์ดขาวซ้อนทับขอบล่าง Banner */}
      <section
        id="upcoming"
        aria-labelledby="upcoming-title"
        className="relative z-10 -mt-28 flex scroll-mt-24 flex-col gap-5 rounded-[2rem] border border-line bg-surface p-5 shadow-[0_24px_60px_-30px_rgba(15,31,79,0.35)] sm:p-8"
      >
        <div className="flex flex-col gap-1">
          <h2 id="upcoming-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {t('upcomingTitle')}
          </h2>
          <p className="text-sm text-muted">{t('upcomingSub')}</p>
        </div>
        <ol className="grid gap-3 md:grid-cols-2">
          {home.upcomingEvents.map((l) => {
            const d = l.firstShowAt ? dayMonth(l.firstShowAt, locale) : null;
            return (
              <li
                key={l.id}
                className="relative grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-4 rounded-[1.25rem] bg-surface-2 p-3 transition-colors hover:bg-primary-soft focus-within:bg-primary-soft"
              >
                <div className="flex flex-col items-center rounded-2xl bg-surface py-2 font-mono leading-tight shadow-sm">
                  <span className="text-[11px] uppercase text-muted">{d?.weekday}</span>
                  <span className="font-display text-2xl font-bold text-primary">{d?.day}</span>
                  <span className="text-[11px] uppercase">{d?.month}</span>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <Link href={`/events/${l.slug}`} className="font-semibold leading-snug after:absolute after:inset-0 after:rounded-[1.25rem] focus-visible:outline-none">
                    {l.title}
                  </Link>
                  <p className="truncate text-xs text-muted">
                    {l.venueName} · {l.firstShowAt ? time(l.firstShowAt, locale) : ''}
                  </p>
                  <p className="text-xs text-muted">{tl('platform', { name: l.platformName })}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      {/* 3. แนะนำบริการ — ข้อความใหญ่สองโทน */}
      <section aria-labelledby="intro-title" className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <span className="h-fit w-fit rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted">{t('aboutEyebrow')}</span>
        <div className="flex flex-col gap-8">
          <h1 id="intro-title" className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-[2.75rem]">
            {t('heroTitle')} <span className="text-muted/70">{t('heroBody')}</span>
          </h1>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/events"
              className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-primary py-1 pl-6 pr-1 font-semibold text-primary-ink hover:bg-primary/90"
            >
              {t('heroCta')}
              <ArrowPill tone="dark" />
            </Link>
            <Link href="#how" className="inline-flex min-h-12 items-center rounded-full border border-primary bg-surface px-6 font-semibold text-primary hover:bg-primary-soft">
              {t('heroSecondary')}
            </Link>
          </div>
        </div>
      </section>

      {/* 4. บริการ — การ์ดแบบ bento */}
      <section aria-labelledby="services-title" className="flex flex-col gap-5">
        <h2 id="services-title" className="sr-only">
          {t('servicesTitle')}
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <li key={s.href}>
              <Link
                href={s.href}
                className={`group flex h-full min-h-48 flex-col gap-4 rounded-[1.75rem] p-6 sm:min-h-64 transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${s.className}`}
              >
                <span className={`grid size-12 place-items-center rounded-2xl ${s.iconClass}`}>{s.icon}</span>
                <span className="font-display text-2xl font-bold tracking-tight">{s.title}</span>
                <span className={`text-sm ${s.bodyClass}`}>{s.body}</span>
                <span className="mt-auto flex justify-end">
                  <ArrowPill tone={s.dark ? 'dark' : 'light'} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 5. ค้นหา */}
      <section aria-label={t('searchTitle')} className="flex flex-col gap-4 rounded-[2rem] bg-primary-soft p-5 sm:p-8">
        <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{t('searchTitle')}</h2>
        <SearchForm action={searchAction} large />
      </section>

      {/* 6. งานที่เปิดรับฝากกด (ใกล้เปิดขาย) */}
      <Section id="open" title={t('openTitle')} sub={t('openSub')} href="/events?status=open" hrefLabel={tc('viewAll')}>
        <div className="grid gap-4 md:grid-cols-2">
          {home.openForRequests.map((l) => (
            <ListingCard key={l.id} listing={l} now={now} />
          ))}
        </div>
      </Section>

      {/* 7. วิธีใช้บริการกดแทน 4 ขั้น — timeline */}
      <section id="how" aria-labelledby="how-title" className="grid scroll-mt-24 gap-10 lg:grid-cols-2">
        <div className="flex flex-col gap-4 lg:sticky lg:top-28 lg:h-fit">
          <h2 id="how-title" className="font-display text-3xl font-bold leading-tight tracking-tight text-balance sm:text-5xl">
            {t('stepsTitle')}
          </h2>
          <p className="max-w-[45ch] text-muted">{t('stepsSub')}</p>
        </div>
        <ol className="relative flex flex-col gap-8 before:absolute before:bottom-6 before:left-6 before:top-6 before:w-px before:bg-line">
          {steps.map(([title, body], i) => (
            <li key={title} className="relative grid grid-cols-[3rem_minmax(0,1fr)] gap-5">
              <span
                className={`grid size-12 place-items-center rounded-full font-mono text-sm font-semibold ${
                  i === 0 ? 'bg-primary text-primary-ink' : 'border border-line bg-surface text-primary'
                }`}
              >
                0{i + 1}
              </span>
              <div className="flex flex-col gap-1 pt-2">
                <h3 className="font-display text-xl font-semibold">{title}</h3>
                <p className="text-sm text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 8. แพลตฟอร์มที่ทีมงานกดให้ */}
      {platforms.length > 0 ? (
        <section aria-labelledby="platforms-title" className="flex flex-col items-start gap-4 border-y border-line py-6 sm:flex-row sm:items-center sm:gap-10">
          <h2 id="platforms-title" className="shrink-0 text-sm font-semibold text-muted">
            {t('platformsTitle')}
          </h2>
          <ul className="flex flex-wrap gap-x-8 gap-y-2">
            {platforms.map((p) => (
              <li key={p} className="flex items-center gap-2 font-display text-lg font-semibold text-ink/80">
                <span aria-hidden className="size-2.5 rounded-full bg-primary" />
                {p}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 9. บัตรกำลังฝากขาย */}
      <Section id="resale" title={t('resaleTitle')} sub={t('resaleSub')} href="/resale" hrefLabel={tc('viewAll')}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {home.resaleHighlights.map((r) => (
            <ResaleCard key={r.id} item={r} />
          ))}
        </div>
      </Section>

      {/* 10. กล้องแนะนำ */}
      <Section id="rentals" title={t('rentalTitle')} sub={t('rentalSub')} href="/rentals" hrefLabel={tc('viewAll')}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {home.featuredRentals.map((r) => (
            <RentalCard key={r.id} item={r} />
          ))}
        </div>
      </Section>

      {/* 11. ชวนเริ่มใช้งาน */}
      <section
        aria-labelledby="cta-title"
        className="relative isolate flex flex-col items-center gap-5 overflow-hidden rounded-[2rem] bg-gradient-to-b from-primary-soft to-surface px-6 py-16 text-center sm:py-24"
      >
        <span aria-hidden className="absolute -left-16 -top-16 -z-10 size-64 rounded-full bg-primary/20 blur-3xl" />
        <span aria-hidden className="absolute -bottom-20 -right-10 -z-10 size-72 rounded-full bg-marquee/15 blur-3xl" />
        <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary shadow-sm">{t('ctaEyebrow')}</span>
        <h2 id="cta-title" className="max-w-[18ch] font-display text-4xl font-bold leading-[1.1] tracking-tight text-balance sm:text-6xl">
          {t('ctaTitle')}
        </h2>
        <p className="max-w-[48ch] text-muted">{t('ctaBody')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/events"
            className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-primary py-1 pl-6 pr-1 font-semibold text-primary-ink hover:bg-primary/90"
          >
            {t('heroCta')}
            <ArrowPill tone="dark" />
          </Link>
          <Link href="/rentals" className="inline-flex min-h-12 items-center rounded-full border border-primary bg-surface px-6 font-semibold text-primary hover:bg-primary-soft">
            {tn('rentals')}
          </Link>
        </div>
      </section>
    </>
  );
}

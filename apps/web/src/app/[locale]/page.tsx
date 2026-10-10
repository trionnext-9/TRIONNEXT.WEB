import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { type ReactNode } from 'react';

import { ListingCard } from '@/components/listing-card';
import { Poster } from '@/components/poster';
import { Rail } from '@/components/rail';
import { RentalCard } from '@/components/rental-card';
import { ResaleCard } from '@/components/resale-card';
import { Section } from '@/components/section';
import { ShowreelSpiral, type ShowreelEvent } from '@/components/showreel-spiral';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { date, dayMonth, time } from '@/lib/format';
import { type HomeData, type ListingSummary, type Page } from '@/lib/types';

/** ไอคอนเส้นเรียบๆ (ตกแต่งเท่านั้น) */
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-6"
    >
      {children}
    </svg>
  );
}

const ICONS = {
  ticket: (
    <Icon>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4Z" />
      <path d="M14 6v12" strokeDasharray="2 2.5" />
    </Icon>
  ),
  camera: (
    <Icon>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4Z" />
      <circle cx="12" cy="13" r="3.5" />
    </Icon>
  ),
  swap: (
    <Icon>
      <path d="M7 7h11l-3-3M17 17H6l3 3" />
    </Icon>
  ),
  tag: (
    <Icon>
      <path d="M3 12V4h8l9 9-8 8Z" />
      <circle cx="7.5" cy="8.5" r="1.3" />
    </Icon>
  ),
};

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tl = await getTranslations('listing');
  const tn = await getTranslations('nav');
  const tc = await getTranslations('common');
  const tst = await getTranslations('status');
  const [home, allEvents] = await Promise.all([
    api<HomeData>('/home'),
    api<Page<ListingSummary>>('/events'),
  ]);
  const now = Date.now();
  const searchAction = (await getLocale()) === 'th' ? '/search' : `/${locale}/search`;
  const statusOf = (l: ListingSummary) =>
    tst(l.status === 'OPEN' && l.nearlyFull ? 'NEARLY_FULL' : l.status);

  // โชว์รีลเกลียว: รายชื่องานทั้งหมด เรียงตามวันแสดง
  const showreel: ShowreelEvent[] = [...allEvents.data]
    .sort((a, b) => (a.firstShowAt ?? '').localeCompare(b.firstShowAt ?? ''))
    .map((l) => ({
      slug: l.slug,
      title: l.title,
      headline: l.artists[0] ?? l.title,
      dateLabel: l.firstShowAt ? date(l.firstShowAt, locale) : '',
      venue: `${l.venueName} · ${l.province}`,
      statusLabel: statusOf(l),
    }));

  const steps = [
    [t('step1Title'), t('step1Body')],
    [t('step2Title'), t('step2Body')],
    [t('step3Title'), t('step3Body')],
    [t('step4Title'), t('step4Body')],
  ];

  // แผงเริ่มต้น: จำนวนงานที่เปิดรับตอนนี้ (นับเฉพาะเมื่อได้รายการครบหน้าเดียว) + ชื่อศิลปินไว้ค้นหาเร็ว
  const openCount = allEvents.nextCursor
    ? 0
    : allEvents.data.filter((l) => l.status === 'OPEN').length;
  const popular = [...new Set(allEvents.data.map((l) => l.artists[0] ?? l.title))].slice(0, 5);

  const shortcuts = [
    {
      href: '/events',
      label: tn('agent'),
      hint: t('dockAgentHint'),
      icon: ICONS.ticket,
      primary: true,
    },
    {
      href: '/rentals',
      label: tn('rentals'),
      hint: t('dockRentHint'),
      icon: ICONS.camera,
      primary: false,
    },
    {
      href: '/resale',
      label: tn('resale'),
      hint: t('dockResaleHint'),
      icon: ICONS.swap,
      primary: false,
    },
    { href: '/sell', label: tn('sell'), hint: t('dockSellHint'), icon: ICONS.tag, primary: false },
  ];

  return (
    <>
      <h1 className="sr-only">Trion Next — {t('heroTitle')}</h1>

      {/* 0. โชว์รีลงานคอนเสิร์ตแบบเกลียว 3 มิติ (หมุนได้) — ธีมมืด เกือบเต็มจอ */}
      {showreel.length > 0 ? (
        <div className="relative left-1/2 -mt-5 w-screen -translate-x-1/2 px-3">
          <div className="mx-auto max-w-[90rem]">
            <ShowreelSpiral events={showreel} />
          </div>
        </div>
      ) : null}

      {/* 1. แผงเริ่มต้น: ค้นหาแบบ command bar + ทางลัด 4 บริการ — สิ่งที่ผู้ใช้ทำบ่อยที่สุดอยู่บนสุด */}
      <section
        aria-labelledby="dock-title"
        className={`relative isolate rounded-[2rem] bg-gradient-to-br from-primary/50 via-line to-marquee/40 p-px shadow-[0_30px_80px_-40px_rgba(37,99,235,0.55)] ${showreel.length > 0 ? '-mt-8' : ''}`}
      >
        <span
          aria-hidden
          className="absolute -left-10 -top-10 -z-10 size-48 rounded-full bg-primary/25 blur-3xl"
        />
        <span
          aria-hidden
          className="absolute -bottom-12 -right-6 -z-10 size-48 rounded-full bg-marquee/15 blur-3xl"
        />
        <div className="flex flex-col gap-5 rounded-[calc(2rem-1px)] bg-surface/95 p-4 backdrop-blur-xl sm:gap-6 sm:p-7">
          <div className="flex flex-col gap-2">
            {openCount > 0 ? (
              <Link
                href="/events?status=open"
                className="flex w-fit items-center gap-2 rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success hover:underline"
              >
                <span aria-hidden className="relative flex size-2">
                  <span className="absolute inline-flex size-full rounded-full bg-success opacity-75 motion-safe:animate-ping" />
                  <span className="relative inline-flex size-2 rounded-full bg-success" />
                </span>
                {t('dockLive', { n: openCount })}
              </Link>
            ) : null}
            <h2
              id="dock-title"
              className="font-display text-2xl font-bold tracking-tight sm:text-3xl"
            >
              {t('dockTitle')}
            </h2>
          </div>

          {/* command bar: ไอคอน + ช่องค้นหา + ปุ่มอยู่ในแคปซูลเดียว */}
          <div className="flex flex-col gap-3">
            <form
              role="search"
              action={searchAction}
              className="flex min-h-16 items-center gap-2 rounded-full border border-line bg-surface-2 py-2 pl-5 pr-2 transition-shadow focus-within:border-primary focus-within:bg-surface focus-within:shadow-[0_0_0_4px_rgba(37,99,235,0.15)]"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="size-5 shrink-0 text-muted"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <label htmlFor="q-dock" className="sr-only">
                {tn('searchPlaceholder')}
              </label>
              <input
                id="q-dock"
                name="q"
                type="search"
                placeholder={tn('searchPlaceholder')}
                className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-muted focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-ink hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:px-6"
              >
                <span className="sr-only sm:not-sr-only">{tn('search')}</span>
                <span aria-hidden>→</span>
              </button>
            </form>
            {popular.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pl-1">
                <span className="text-xs font-semibold text-muted">{t('dockPopular')}</span>
                {popular.map((name) => (
                  <Link
                    key={name}
                    href={`/search?q=${encodeURIComponent(name)}`}
                    className="inline-flex min-h-9 items-center rounded-full border border-line px-3 text-xs font-semibold hover:border-primary hover:bg-primary-soft hover:text-primary"
                  >
                    {name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {shortcuts.map((s) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className={`group relative flex h-full min-h-32 flex-col justify-between gap-4 overflow-hidden rounded-[1.5rem] border p-4 transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5 sm:min-h-36 sm:p-5 ${
                    s.primary
                      ? 'border-transparent bg-gradient-to-br from-primary to-[#1e40af] text-primary-ink shadow-[0_16px_40px_-18px_rgba(37,99,235,0.8)]'
                      : 'border-line bg-surface hover:border-primary/40 hover:shadow-[0_16px_40px_-24px_rgba(15,31,79,0.4)]'
                  }`}
                >
                  {s.primary ? (
                    <span
                      aria-hidden
                      className="absolute -right-8 -top-8 size-28 rounded-full bg-white/15 blur-2xl"
                    />
                  ) : null}
                  <span className="flex items-start justify-between">
                    <span
                      className={`grid size-11 place-items-center rounded-2xl ${s.primary ? 'bg-white/15' : 'bg-primary-soft text-primary'}`}
                    >
                      {s.icon}
                    </span>
                    <span
                      aria-hidden
                      className={`grid size-8 place-items-center rounded-full text-sm transition-transform duration-300 group-hover:-rotate-45 ${
                        s.primary
                          ? 'bg-white text-primary'
                          : 'bg-surface-2 text-ink group-hover:bg-primary group-hover:text-primary-ink'
                      }`}
                    >
                      →
                    </span>
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="font-display text-lg font-bold leading-tight">{s.label}</span>
                    <span
                      className={`text-xs leading-snug ${s.primary ? 'text-white/85' : 'text-muted'}`}
                    >
                      {s.hint}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. วิธีใช้บริการกดแทน 4 ขั้น — เล็กๆ ไว้อ่าน ไม่แย่งความเด่น */}
      <section id="how" aria-labelledby="how-title" className="flex scroll-mt-24 flex-col gap-4">
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id="how-title" className="text-base font-semibold">
              {t('stepsTitle')}
            </h2>
            <p className="text-xs text-muted">{t('stepsSub')}</p>
          </div>
          <Link
            href="/events"
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t('heroCta')} →
          </Link>
        </div>
        <ol className="grid gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 gap-y-0.5">
              <span className="row-span-2 grid size-7 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary tabular-nums">
                {i + 1}
              </span>
              <h3 className="text-sm font-semibold leading-snug">{title}</h3>
              <p className="text-xs leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 3. Event เร็วๆ นี้ — การ์ดโปสเตอร์เลื่อนแนวนอน */}
      <Section
        id="upcoming"
        title={t('upcomingTitle')}
        sub={t('upcomingSub')}
        href="/events"
        hrefLabel={tc('viewAll')}
      >
        <Rail label={t('upcomingTitle')}>
          {home.upcomingEvents.map((l) => {
            const d = l.firstShowAt ? dayMonth(l.firstShowAt, locale) : null;
            return (
              <article
                key={l.id}
                className="relative flex h-full w-64 flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface transition-shadow focus-within:shadow-lg hover:shadow-lg sm:w-72 lg:w-[16.75rem]"
              >
                <div className="relative aspect-[4/3]">
                  <Poster
                    seed={l.slug}
                    headline={l.artists[0] ?? l.title}
                    label={tl('posterAlt', { title: l.title })}
                  />
                  {d ? (
                    <span className="absolute left-3 top-3 flex flex-col items-center rounded-2xl bg-surface px-3 py-1.5 font-mono leading-tight text-ink shadow-md">
                      <span className="text-[10px] uppercase text-muted">{d.weekday}</span>
                      <span className="font-display text-xl font-bold text-primary">{d.day}</span>
                      <span className="text-[10px] uppercase">{d.month}</span>
                    </span>
                  ) : null}
                  <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                    {statusOf(l)}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <h3 className="font-display font-semibold leading-snug text-balance">
                    <Link
                      href={`/events/${l.slug}`}
                      className="after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      {l.title}
                    </Link>
                  </h3>
                  <p className="truncate text-xs text-muted">
                    {l.venueName} · {l.firstShowAt ? time(l.firstShowAt, locale) : ''}
                  </p>
                  <p className="mt-auto pt-2 text-xs text-muted">
                    {tl('platform', { name: l.platformName })}
                  </p>
                </div>
              </article>
            );
          })}
        </Rail>
      </Section>

      {/* 4. งานที่เปิดรับฝากกด (ใกล้เปิดขาย) */}
      <Section
        id="open"
        title={t('openTitle')}
        sub={t('openSub')}
        href="/events?status=open"
        hrefLabel={tc('viewAll')}
      >
        <div className="grid gap-4 md:grid-cols-2">
          {home.openForRequests.map((l) => (
            <ListingCard key={l.id} listing={l} now={now} />
          ))}
        </div>
      </Section>

      {/* 5. บัตรกำลังฝากขาย */}
      <Section
        id="resale"
        title={t('resaleTitle')}
        sub={t('resaleSub')}
        href="/resale"
        hrefLabel={tc('viewAll')}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {home.resaleHighlights.map((r) => (
            <ResaleCard key={r.id} item={r} />
          ))}
        </div>
      </Section>

      {/* 6. กล้องแนะนำ */}
      <Section
        id="rentals"
        title={t('rentalTitle')}
        sub={t('rentalSub')}
        href="/rentals"
        hrefLabel={tc('viewAll')}
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {home.featuredRentals.map((r) => (
            <RentalCard key={r.id} item={r} />
          ))}
        </div>
      </Section>
    </>
  );
}

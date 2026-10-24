import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { type ReactNode } from 'react';

import { Rail } from '@/components/rail';
import { RentalCard } from '@/components/rental-card';
import { ResaleCard } from '@/components/resale-card';
import { Section } from '@/components/section';
import { ShowreelSpiral, type ShowreelEvent } from '@/components/showreel-spiral';
import { UpcomingEventCard } from '@/components/upcoming-event-card';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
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
};

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tn = await getTranslations('nav');
  const tc = await getTranslations('common');
  const tst = await getTranslations('status');
  const [home, allEvents] = await Promise.all([
    api<HomeData>('/home'),
    api<Page<ListingSummary>>('/events'),
  ]);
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
  ];

  return (
    <>
      <h1 className="sr-only">Trion Next — {t('heroTitle')}</h1>

      {/* 0. โชว์รีลงานคอนเสิร์ตแบบเกลียว 3 มิติ (หมุนได้) — ธีมมืด เกือบเต็มจอ
          เต็มความกว้างจอ ชนใต้แถบเมนู ไม่เป็นกล่องลอยมีขอบโค้ง (ผู้ใช้ขอ 2026-10-19 ให้หน้าแรกต่อกันเป็นหน้ายาวหน้าเดียว) */}
      {showreel.length > 0 ? (
        <div className="full-bleed -mt-8">
          <ShowreelSpiral events={showreel} />
        </div>
      ) : null}

      {/* 1. แผงเริ่มต้น: ค้นหาแบบ command bar + ทางลัด 4 บริการ — สิ่งที่ผู้ใช้ทำบ่อยที่สุดอยู่บนสุด
          วางบนพื้นหน้าเว็บตรงๆ ไม่มีกรอบ/เงา/พื้นการ์ดครอบ (ผู้ใช้ขอ 2026-10-19) */}
      <section aria-labelledby="dock-title" className="flex flex-col gap-5 sm:gap-6">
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

        {/* ทางลัด 3 บริการ: ไม่เป็นการ์ด ไม่มีกรอบ/พื้น/เงา คั่นด้วยเส้นบางแบบส่วน "4 ขั้น" (ผู้ใช้ขอ 2026-10-19)
            มือถือ–แท็บเล็ตเรียงเป็นแถวลงมา, จอ ≥1024px 3 คอลัมน์; บริการหลัก (ฝากกด) เด่นด้วยไอคอนและลูกศรพื้นสีฟ้า */}
        <ul className="grid border-y border-line max-lg:divide-y max-lg:divide-line lg:grid-cols-3 lg:divide-x lg:divide-line">
          {shortcuts.map((s) => (
            <li key={s.href} className="lg:px-6 lg:first:pl-0 lg:last:pr-0">
              <Link
                href={s.href}
                className="group flex min-h-20 items-center gap-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl ${s.primary ? 'bg-primary text-primary-ink' : 'bg-primary-soft text-primary'}`}
                >
                  {s.icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-display text-lg font-bold leading-tight group-hover:text-primary">
                    {s.label}
                  </span>
                  <span className="text-xs leading-snug text-muted">{s.hint}</span>
                </span>
                <span
                  aria-hidden
                  className={`grid size-8 shrink-0 place-items-center rounded-full text-sm transition-transform duration-300 group-hover:-rotate-45 ${
                    s.primary
                      ? 'bg-primary text-primary-ink'
                      : 'bg-surface-2 text-ink group-hover:bg-primary group-hover:text-primary-ink'
                  }`}
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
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

      {/* 3. Event เร็วๆ นี้ — การ์ดเลื่อนแนวนอน: คิวที่เหลือ + นับถอยหลังเปิดรอบกดจริง */}
      <Section
        id="upcoming"
        title={t('upcomingTitle')}
        sub={t('upcomingSub')}
        href="/upcoming"
        hrefLabel={tc('viewAll')}
      >
        <Rail label={t('upcomingTitle')}>
          {home.upcomingEvents.map((l) => (
            <UpcomingEventCard key={l.id} listing={l} />
          ))}
        </Rail>
      </Section>

      {/* 4. บัตรกำลังฝากขาย (เอาส่วน "งานที่เปิดรับฝากกด" ออกตามที่ผู้ใช้ขอ 2026-10-14) */}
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

      {/* 5. กล้องแนะนำ */}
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

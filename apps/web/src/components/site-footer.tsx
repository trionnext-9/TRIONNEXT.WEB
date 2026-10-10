import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const tn = await getTranslations('nav');
  const cols: { title: string; links: [string, string][] }[] = [
    {
      title: t('service'),
      links: [
        ['/events', tn('agent')],
        ['/rentals', tn('rentals')],
        ['/resale', tn('resale')],
        ['/sell', tn('sell')],
      ],
    },
    {
      title: t('support'),
      links: [
        ['/help', tn('help')],
        ['/help', t('terms')],
        ['/help', t('privacy')],
        ['/help', t('refund')],
      ],
    },
  ];
  return (
    <footer className="mt-24 px-3 pb-3">
      <div className="relative mx-auto flex max-w-[90rem] flex-col gap-10 overflow-hidden rounded-[2rem] bg-deep px-6 pt-10 text-deep-ink sm:px-10 sm:pt-14">
        <div className="mx-auto grid w-full max-w-6xl gap-10 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
          <div className="flex flex-col gap-3">
            <span className="font-display text-lg font-bold tracking-tight">
              TRION <span className="text-[#93c5fd]">NEXT</span>
            </span>
            <p className="max-w-xs font-display text-xl font-semibold leading-snug text-balance">{t('tagline')}</p>
          </div>
          {cols.map((c) => (
            <nav key={c.title} aria-label={c.title} className="flex flex-col gap-1 text-sm">
              <h2 className="mb-2 text-xs font-semibold text-deep-muted">{c.title}</h2>
              {c.links.map(([href, label]) => (
                <Link key={label} href={href} className="flex min-h-9 items-center hover:underline">
                  {label}
                </Link>
              ))}
            </nav>
          ))}
          <div className="flex flex-col gap-1 text-sm">
            <h2 className="mb-2 text-xs font-semibold text-deep-muted">{t('contactTitle')}</h2>
            <span className="flex min-h-9 items-center">{t('line')}</span>
          </div>
        </div>

        {/* ชื่อแบรนด์ตัวใหญ่แบบภาพตัวอย่าง — ตกแต่งเท่านั้น */}
        <p
          aria-hidden
          className="select-none whitespace-nowrap text-center font-display text-[17vw] font-bold leading-[0.8] tracking-tighter bg-[linear-gradient(180deg,#60a5fa,#2563eb_55%,rgba(37,99,235,0.15))] bg-clip-text text-transparent min-[90rem]:text-[15rem]"
        >
          TRION NEXT
        </p>

        <div className="mx-auto -mt-6 mb-4 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-full bg-white/5 px-5 py-3 text-xs text-deep-muted">
          <span>{t('copyright', { year: new Date().getFullYear() })}</span>
          <span>{t('contact')}</span>
        </div>
      </div>
    </footer>
  );
}

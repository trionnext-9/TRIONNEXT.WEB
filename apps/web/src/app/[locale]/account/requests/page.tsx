import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { RequestTicket } from '@/components/request-ticket';
import { Link } from '@/i18n/navigation';
import { authedApi } from '@/lib/session';
import { type Page, type RequestListItem } from '@/lib/types';

// แท็บตาม docs/01-sitemap.md: รอเปิดขาย / กำลังกด / ได้บัตรแล้ว / ไม่สำเร็จ
const TABS = {
  waiting: ['DRAFT', 'QUOTE_PENDING', 'QUOTED', 'PENDING_PAYMENT', 'CONFIRMED', 'ASSIGNED'],
  active: ['IN_PROGRESS', 'RESULT_SUBMITTED'],
  secured: ['SECURED', 'DELIVERED', 'COMPLETED', 'DISPUTED'],
  failed: ['FAILED', 'REFUNDED', 'CANCELLED', 'EXPIRED', 'REJECTED'],
} as const;
type Tab = keyof typeof TABS;
const LABEL: Record<Tab, 'tabWaiting' | 'tabActive' | 'tabSecured' | 'tabFailed'> = {
  waiting: 'tabWaiting',
  active: 'tabActive',
  secured: 'tabSecured',
  failed: 'tabFailed',
};

export default async function MyRequestsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { tab: rawTab } = await searchParams;
  const t = await getTranslations('requests');
  const page = await authedApi<Page<RequestListItem>>(locale, '/account/requests', '/me/requests');
  const counts = Object.fromEntries(
    (Object.keys(TABS) as Tab[]).map((k) => [k, page.data.filter((r) => (TABS[k] as readonly string[]).includes(r.status)).length]),
  ) as Record<Tab, number>;
  const tab: Tab =
    rawTab && rawTab in TABS ? (rawTab as Tab) : ((Object.keys(TABS) as Tab[]).find((k) => counts[k] > 0) ?? 'waiting');
  const rows = page.data.filter((r) => (TABS[tab] as readonly string[]).includes(r.status));
  const now = Date.now();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
      <nav aria-label={t('title')} className="-mx-1 flex gap-2 overflow-x-auto pb-1">
        {(Object.keys(TABS) as Tab[]).map((k) => (
          <Link
            key={k}
            href={`/account/requests?tab=${k}`}
            aria-current={k === tab ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
              k === tab ? 'border-primary bg-primary text-primary-ink' : 'border-line bg-surface hover:bg-surface-2'
            }`}
          >
            {t(LABEL[k])}
            <span className="font-mono text-xs opacity-70">{counts[k]}</span>
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <EmptyState title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.requestNo}>
              <RequestTicket request={r} locale={locale} now={now} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

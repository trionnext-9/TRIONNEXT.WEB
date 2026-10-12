import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { type MyNotifications } from '@/lib/account-types';
import { dateTime } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton, SectionCard } from '../_components/account-ui';

const CATEGORIES = ['TRANSACTIONAL', 'REMINDER', 'MARKETING'] as const;
const CHANNELS = ['EMAIL', 'LINE', 'PUSH'] as const;

/** ลิงก์ในแจ้งเตือนต้องเป็น path ภายในเท่านั้น (กัน open redirect / javascript:) */
const internal = (href: string | null) => (href && href.startsWith('/') && !href.startsWith('//') ? href : null);

export default async function NotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.notifications');
  const tp = await getTranslations('accountPages.pending');
  const res = await authedApi<MyNotifications>(locale, '/account/notifications', '/me/notifications');
  const pref = (cat: string, ch: string) => res.preferences.find((p) => p.category === cat && p.channel === ch);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t('title')}
        intro={t('intro')}
        aside={<PendingButton id="mark-read" label={t('markAll')} note={tp('note', { prompt: '10' })} />}
      />
      <SectionCard
        id="inbox"
        title={t('inbox')}
        action={res.stats.unread > 0 ? <Badge tone="marquee">{t('unread', { n: res.stats.unread })}</Badge> : null}
      >
        {res.data.length === 0 ? (
          <EmptyState title={t('emptyTitle')} description={t('emptyBody')} className="py-8" />
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {res.data.map((n) => {
              const href = internal(n.link);
              return (
                <li key={n.id} className="flex gap-3 py-3">
                  <span
                    aria-hidden
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-marquee'}`}
                  />
                  <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                    <span className={n.readAt ? 'font-medium' : 'font-semibold'}>
                      {n.readAt ? null : <span className="sr-only">{t('unreadSr')} </span>}
                      {href ? (
                        <Link href={href} className="hover:text-primary">
                          {n.title}
                        </Link>
                      ) : (
                        n.title
                      )}
                    </span>
                    <span className="text-muted">{n.body}</span>
                    <span className="text-xs text-muted">{dateTime(n.createdAt, locale)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
      <SectionCard id="prefs" title={t('prefsTitle')}>
        <p className="text-sm text-muted">{t('prefsIntro')}</p>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[18rem] border-collapse text-sm">
            <caption className="sr-only">{t('prefsTitle')}</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-2 pr-3 font-semibold text-muted">
                  {t('category')}
                </th>
                {CHANNELS.map((ch) => (
                  <th key={ch} scope="col" className="px-2 py-2 text-center font-semibold text-muted">
                    {t(`channel.${ch}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CATEGORIES.map((cat) => (
                <tr key={cat} className="border-b border-line last:border-0">
                  <th scope="row" className="py-3 pr-3 text-left font-medium">
                    {t(`cat.${cat}`)}
                    <span className="block text-xs font-normal text-muted">{t(`catHint.${cat}`)}</span>
                  </th>
                  {CHANNELS.map((ch) => {
                    const p = pref(cat, ch);
                    return (
                      <td key={ch} className="px-2 py-3 text-center">
                        {p == null ? (
                          <span className="text-muted">
                            <span aria-hidden>—</span>
                            <span className="sr-only">{t('default')}</span>
                          </span>
                        ) : (
                          <Badge tone={p.enabled ? 'success' : 'neutral'}>{p.enabled ? t('on') : t('off')}</Badge>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PendingButton id="edit-prefs" label={t('editPrefs')} note={tp('note', { prompt: '10' })} />
      </SectionCard>
    </div>
  );
}

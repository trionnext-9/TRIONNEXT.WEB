import { Badge } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { type MySettings } from '@/lib/account-types';
import { date, dateTime } from '@/lib/format';
import { authedApi } from '@/lib/session';

import { PageHeader, PendingButton, SectionCard } from '../_components/account-ui';

const PROVIDERS = ['GOOGLE', 'LINE'] as const;

/** ย่อ user agent ให้อ่านง่าย (เบราว์เซอร์ · ระบบปฏิบัติการ) */
function device(ua: string | null) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : null;
  return [browser, os].filter(Boolean).join(' · ') || ua.slice(0, 60);
}

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('accountPages.settings');
  const tp = await getTranslations('accountPages.pending');
  const s = await authedApi<MySettings>(locale, '/account/settings', '/me/settings');
  const linked = (p: string) => s.logins.find((l) => l.provider === p);
  const note = tp('note', { prompt: '02' });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} intro={t('intro')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard id="lang" title={t('language')}>
          <p className="text-sm">
            {t('languageSaved')}: <span className="font-semibold">{t(`lang.${s.locale === 'en' ? 'en' : 'th'}`)}</span>
          </p>
          <p className="text-xs text-muted">{t('languageHint')}</p>
        </SectionCard>

        <SectionCard id="logins" title={t('logins')}>
          <ul className="flex flex-col divide-y divide-line text-sm">
            <li className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-medium">{t('provider.PASSWORD')}</span>
              <Badge tone={s.hasPassword ? 'success' : 'neutral'}>{s.hasPassword ? t('set') : t('notSet')}</Badge>
            </li>
            {PROVIDERS.map((p) => {
              const l = linked(p);
              return (
                <li key={p} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="flex flex-col">
                    <span className="font-medium">{t(`provider.${p}`)}</span>
                    {l ? <span className="text-xs text-muted">{t('linkedAt', { date: date(l.createdAt, locale) })}</span> : null}
                  </span>
                  <Badge tone={l ? 'success' : 'neutral'}>{l ? t('linked') : t('notLinked')}</Badge>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-3 sm:flex-row">
            <PendingButton id="change-password" label={t('changePassword')} note={note} />
            <PendingButton id="link-login" label={t('manageLogins')} note={note} />
          </div>
        </SectionCard>
      </div>

      <SectionCard id="consents" title={t('consents')}>
        {s.consents.length === 0 ? (
          <p className="text-sm text-muted">{t('noConsents')}</p>
        ) : (
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[20rem] border-collapse text-sm">
              <caption className="sr-only">{t('consents')}</caption>
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th scope="col" className="py-2 pr-3 font-semibold">{t('consentType')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{t('consentVersion')}</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{t('consentValue')}</th>
                  <th scope="col" className="py-2 font-semibold">{t('consentDate')}</th>
                </tr>
              </thead>
              <tbody>
                {s.consents.map((c, i) => (
                  <tr key={`${c.type}-${c.version}-${i}`} className="border-b border-line last:border-0">
                    <td className="py-2.5 pr-3">{t.has(`consent.${c.type}`) ? t(`consent.${c.type}`) : c.type}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs">{c.version}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={c.granted ? 'success' : 'neutral'}>{c.granted ? t('granted') : t('withdrawn')}</Badge>
                    </td>
                    <td className="py-2.5 text-xs text-muted">{dateTime(c.createdAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PendingButton id="privacy" label={t('managePrivacy')} note={note} />
      </SectionCard>

      <SectionCard id="sessions" title={t('sessions')}>
        {s.sessions.length === 0 ? (
          <p className="text-sm text-muted">{t('noSessions')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {s.sessions.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{device(x.userAgent) ?? t('unknownDevice')}</span>
                  <span className="text-xs text-muted">
                    {x.ip ? `${x.ip} · ` : ''}
                    {t('signedInAt', { date: dateTime(x.createdAt, locale) })}
                  </span>
                </span>
                <Badge tone={x.active ? 'success' : 'neutral'}>{x.active ? t('active') : t('ended')}</Badge>
              </li>
            ))}
          </ul>
        )}
        <PendingButton id="signout-others" label={t('signOutOthers')} note={note} />
      </SectionCard>
    </div>
  );
}

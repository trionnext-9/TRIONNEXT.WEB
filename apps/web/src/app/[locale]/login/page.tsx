import { Badge, EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { devLogin } from '@/lib/actions';
import { api } from '@/lib/api';

interface DevUser {
  id: string;
  email: string;
  displayName: string;
  kycStatus: string;
}

export async function generateMetadata() {
  const t = await getTranslations('login');
  return { title: t('title') };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { next = '/account/requests' } = await searchParams;
  const t = await getTranslations('login');
  const users = await api<{ data: DevUser[] }>('/dev/users', { revalidate: false }).catch(
    () => null,
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
      <p className="rounded-md border border-dashed border-marquee bg-marquee-soft p-3 text-sm">
        {t('devNotice')}
      </p>
      {!users ? (
        <EmptyState title={t('disabled')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {users.data.map((u) => (
            <li key={u.id}>
              <form action={devLogin}>
                <input type="hidden" name="email" value={u.email} />
                <input type="hidden" name="next" value={next} />
                <button
                  type="submit"
                  className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="flex flex-col">
                    <span className="font-semibold">{t('as', { name: u.displayName })}</span>
                    <span className="font-mono text-xs text-muted">{u.email}</span>
                  </span>
                  <Badge tone={u.kycStatus === 'APPROVED' ? 'success' : 'neutral'}>
                    {u.kycStatus === 'APPROVED' ? t('kyc') : t('noKyc')}
                  </Badge>
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      {users ? (
        <a
          href={`${process.env.ADMIN_URL ?? 'http://localhost:3001'}/login`}
          className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-dashed border-primary/50 bg-primary-soft/50 px-4 py-3 hover:border-primary"
        >
          <span className="flex flex-col">
            <span className="font-semibold text-primary">{t('staffTitle')}</span>
            <span className="text-xs text-muted">{t('staffBody')}</span>
          </span>
          <span aria-hidden className="text-primary">
            ↗
          </span>
        </a>
      ) : null}
    </div>
  );
}

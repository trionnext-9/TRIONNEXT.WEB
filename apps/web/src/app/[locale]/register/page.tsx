import { PASSWORD_MIN } from '@trionnext/shared';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { GoogleButton, MercuryField, MercurySubmit, OrDivider } from '@/components/auth-ui';
import { MercuryBackdrop } from '@/components/mercury-backdrop';
import { Link } from '@/i18n/navigation';
import { register } from '@/lib/actions';

export async function generateMetadata() {
  const t = await getTranslations('register');
  return { title: t('title') };
}

/** สมัครสมาชิก (สไตล์เดียวกับหน้า login): อีเมล + รหัสผ่าน หรือ Google — ต้องยอมรับข้อกำหนด (บันทึก Consent พร้อมเวอร์ชัน) */
export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { error } = await searchParams;
  const t = await getTranslations('register');
  const tl = await getTranslations('login');
  const message =
    error === 'taken'
      ? t('errTaken')
      : error === 'invalid'
        ? t('errInvalid')
        : error
          ? tl('errFailed')
          : null;

  return (
    <div className="full-bleed -mt-8 -mb-8">
      <section className="relative isolate min-h-dvh overflow-hidden bg-navy text-white">
        <MercuryBackdrop />
        <div className="relative z-10 mx-auto flex max-w-md flex-col px-5 py-12 sm:py-16">
          <Link
            href="/"
            className="mb-10 w-fit rounded-full text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-white"
          >
            TRION <span className="text-[#60a5fa]">NEXT</span>
          </Link>
          <header className="mb-8 flex flex-col gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/50">
              Trion Next · Register
            </span>
            <h1 className="-ml-1 whitespace-nowrap pt-2 text-5xl font-extrabold leading-[1.2] tracking-tight">
              <span className="bg-gradient-to-r from-white via-[#bfdbfe] to-[#60a5fa] bg-clip-text text-transparent">
                {t('title')}
              </span>
            </h1>
            <p className="max-w-[36ch] text-sm text-white/60">{t('lead')}</p>
          </header>

          {message ? (
            <p
              role="alert"
              className="mb-6 rounded-2xl border border-[#f87171]/40 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]"
            >
              {message}
            </p>
          ) : null}

          <GoogleButton href="/auth/oauth/google" label={t('google')} />
          <div className="my-6">
            <OrDivider label={tl('or')} />
          </div>

          <form action={register} autoComplete="on" className="flex flex-col gap-6">
            <MercuryField
              id="reg-name"
              name="displayName"
              label={t('name')}
              placeholder={t('namePlaceholder')}
              autoComplete="name"
            />
            <MercuryField
              id="reg-email"
              name="email"
              type="email"
              label={tl('email')}
              placeholder={tl('emailPlaceholder')}
              autoComplete="email"
            />
            <div className="flex flex-col gap-1">
              <MercuryField
                id="reg-password"
                name="password"
                type="password"
                label={tl('password')}
                placeholder="••••••••"
                autoComplete="new-password"
                minLength={PASSWORD_MIN}
              />
              <span className="text-xs text-white/45">
                {t('passwordHint', { n: PASSWORD_MIN })}
              </span>
            </div>
            <label className="flex items-start gap-3 text-sm text-white/70">
              <input
                type="checkbox"
                name="acceptTerms"
                required
                className="mt-0.5 size-5 shrink-0 accent-[#60a5fa]"
              />
              <span>
                {t.rich('terms', {
                  terms: (c) => (
                    <Link
                      href="/help"
                      className="font-semibold text-white underline underline-offset-2"
                    >
                      {c}
                    </Link>
                  ),
                  privacy: (c) => (
                    <Link
                      href="/help"
                      className="font-semibold text-white underline underline-offset-2"
                    >
                      {c}
                    </Link>
                  ),
                })}
              </span>
            </label>
            <MercurySubmit label={t('submit')} />
          </form>

          <p className="mt-8 text-center text-sm text-white/60">
            {t('haveAccount')}{' '}
            <Link
              href="/login"
              className="font-semibold text-white underline-offset-4 hover:underline"
            >
              {tl('submit')}
            </Link>
          </p>
          <p className="mt-4 text-center text-xs text-white/40">{t('googleNote')}</p>
        </div>
      </section>
    </div>
  );
}

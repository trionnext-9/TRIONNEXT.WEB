import { PASSWORD_MIN } from '@trionnext/shared';
import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { GoogleButton, MercuryField, MercurySubmit, OrDivider } from '@/components/auth-ui';
import { MercuryBackdrop } from '@/components/mercury-backdrop';
import { Link } from '@/i18n/navigation';
import { register } from '@/lib/actions';

export async function generateMetadata() {
  const t = await getTranslations('register');
  return { title: t('title') };
}

/**
 * สมัครสมาชิก (สไตล์เดียวกับหน้า login): อีเมล + รหัสผ่าน หรือ Google — ต้องยอมรับข้อกำหนด (บันทึก Consent พร้อมเวอร์ชัน)
 * สีตามหน้า login (ผู้ใช้ขอ 2026-10-12): พื้นขาว + ก้อนละสี, ฟอร์มบนการ์ดกระจกขาว, โลโก้จริง + หัวข้ออยู่กึ่งกลาง
 */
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
      <section className="relative isolate min-h-dvh overflow-hidden bg-white text-navy">
        <MercuryBackdrop palette="light" />
        <div className="relative z-10 mx-auto max-w-[30rem] px-5 py-12 sm:py-16">
          <div className="flex flex-col rounded-[1.75rem] border border-navy/10 bg-white/85 p-6 shadow-[0_30px_60px_-30px_rgba(15,23,42,0.35)] backdrop-blur-xl sm:p-8">
            <header className="mb-8 flex flex-col items-center gap-3 text-center">
              {/* ตัวอักษรชุดเดียวกับหัวข้อ "สมัครสมาชิก" (หนา + ไล่สี Navy → Blue) แต่เล็กกว่า */}
              <span className="bg-gradient-to-r from-navy to-primary bg-clip-text text-2xl font-extrabold leading-[1.3] tracking-tight text-transparent">
                {t('welcome')}
              </span>
              <Link
                href="/"
                className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
              >
                <Image
                  src="/brand/trion-next-logo-v2.png"
                  alt="Trion Next"
                  width={687}
                  height={240}
                  className="h-14 w-auto"
                />
              </Link>
              {/* สโลแกนแบรนด์ (ภาษาอังกฤษทั้งสองภาษา) + คำอธิบายใต้สโลแกน ใต้โลโก้ */}
              <div className="mb-4 mt-3 flex flex-col items-center gap-1">
                <p className="text-xl font-semibold tracking-wide text-primary">{t('slogan')}</p>
                <p className="bg-gradient-to-r from-navy to-primary bg-clip-text text-sm text-transparent">
                  {t('sloganDescription')}
                </p>
              </div>
              <h1 className="whitespace-nowrap pt-2 text-[2.75rem] font-extrabold leading-[1.2] tracking-tight">
                <span className="bg-gradient-to-r from-navy to-primary bg-clip-text text-transparent">
                  {t('title')}
                </span>
              </h1>
              <p className="text-balance text-sm text-navy/70">{t('lead')}</p>
            </header>

            {message ? (
              <p
                role="alert"
                className="mb-6 rounded-2xl border-l-4 border-marquee bg-marquee-soft px-4 py-3 text-sm text-navy"
              >
                {message}
              </p>
            ) : null}

            <GoogleButton href="/auth/oauth/google" label={t('google')} tone="light" />
            <div className="my-6">
              <OrDivider label={tl('or')} tone="light" />
            </div>

            <form action={register} autoComplete="on" className="flex flex-col gap-6">
              <MercuryField
                id="reg-name"
                name="displayName"
                label={t('name')}
                tone="light"
                placeholder={t('namePlaceholder')}
                autoComplete="name"
              />
              <MercuryField
                id="reg-email"
                name="email"
                type="email"
                label={tl('email')}
                tone="light"
                placeholder={tl('emailPlaceholder')}
                autoComplete="email"
              />
              <div className="flex flex-col gap-1">
                <MercuryField
                  id="reg-password"
                  name="password"
                  type="password"
                  label={tl('password')}
                  tone="light"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  minLength={PASSWORD_MIN}
                />
                <span className="text-xs text-navy/65">
                  {t('passwordHint', { n: PASSWORD_MIN })}
                </span>
              </div>
              <label className="flex items-start gap-3 text-sm text-navy/75">
                <input
                  type="checkbox"
                  name="acceptTerms"
                  required
                  className="mt-0.5 size-5 shrink-0 accent-primary"
                />
                <span>
                  {t.rich('terms', {
                    terms: (c) => (
                      <Link
                        href="/help"
                        className="font-semibold text-primary underline underline-offset-2"
                      >
                        {c}
                      </Link>
                    ),
                    privacy: (c) => (
                      <Link
                        href="/help"
                        className="font-semibold text-primary underline underline-offset-2"
                      >
                        {c}
                      </Link>
                    ),
                  })}
                </span>
              </label>
              <MercurySubmit label={t('submit')} tone="light" />
            </form>

            <p className="mt-8 text-center text-sm text-navy/70">
              {t('haveAccount')}{' '}
              <Link
                href="/login"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                {tl('submit')}
              </Link>
            </p>
            <p className="mt-4 text-center text-xs text-navy/60">{t('googleNote')}</p>
          </div>
        </div>
      </section>
    </div>
  );
}

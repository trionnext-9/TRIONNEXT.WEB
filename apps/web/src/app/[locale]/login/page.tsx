import { isAdminRole } from '@trionnext/shared';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/i18n/navigation';
import { GoogleButton, MercuryField, MercurySubmit, OrDivider } from '@/components/auth-ui';
import { MercuryBackdrop } from '@/components/mercury-backdrop';
import { devLogin, passwordLogin } from '@/lib/actions';
import { api } from '@/lib/api';

interface DevUser {
  id: string;
  email: string;
  displayName: string;
  kycStatus: string;
}

interface DevAdmin {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

export async function generateMetadata() {
  const t = await getTranslations('login');
  return { title: t('title') };
}

/** สีป้าย role (ชุดเดียวกับหลังบ้าน) */
const ROLE_TONE: Record<string, string> = {
  // จุดสีบนพื้น Navy — ชุดสีระบบเท่านั้น (Navy / Blue / Red / White + สีอ่อนของ Blue/Red) เข้ากับป้าย role ในหลังบ้าน
  CUSTOMER: 'bg-white',
  SUPER_ADMIN: 'bg-navy ring-1 ring-white',
  OPS: 'bg-primary',
  AGENT: 'bg-marquee',
  FINANCE: 'bg-[#dbeafe]',
  CONTENT: 'bg-[#fee2e2]',
  SUPPORT: 'bg-white ring-2 ring-primary',
};

type DemoRole = { key: string; email: string; name: string; staff: boolean };

/**
 * หน้า login เดียวของระบบ — สไตล์ "Mercury" (พื้นหลังของเหลว + ปุ่มหยดปรอท) ในสีของแบรนด์
 * Demo Mode: ช่องอีเมลสำหรับบัญชีลูกค้า + ปุ่มเข้าสู่ระบบของแต่ละ Role (Account / Role)
 * ลูกค้า → server action ของเว็บ, ทีมงาน → POST ไปหลังบ้าน (cookie ของหลังบ้านตั้งบนโดเมนหลังบ้านเอง)
 * Demo ปิดอัตโนมัติใน production (API ไม่มี /dev/*) — ระบบอีเมล/รหัสผ่าน/Google/LINE จริงมาใน prompt 02
 */
export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; error?: string; expired?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // ไม่มี ?next= (เข้าจากปุ่มเข้าสู่ระบบ) → ไปหน้าแรก; ถูกส่งมาจากหน้าที่ต้อง login → กลับไปหน้านั้น
  const { next = '/', error, expired } = await searchParams;
  const t = await getTranslations('login');
  const tn = await getTranslations('nav');
  const [users, admins] = await Promise.all([
    api<{ data: DevUser[] }>('/dev/users', { revalidate: false }).catch(() => null),
    api<{ data: DevAdmin[] }>('/dev/admins', { revalidate: false }).catch(() => null),
  ]);

  // ลูกค้า 1 บัญชีเป็นตัวแทน role "ลูกค้า" (คนที่ยืนยันตัวตนแล้ว จะได้เห็นทุกเมนูฝั่งลูกค้า)
  const customer = users?.data.find((u) => u.kycStatus === 'APPROVED') ?? users?.data[0];
  const adminLogin = `${process.env.ADMIN_URL ?? 'http://localhost:3001'}/demo-login`;
  const account: DemoRole[] = customer
    ? [{ key: 'CUSTOMER', email: customer.email, name: customer.displayName, staff: false }]
    : [];
  const staff: DemoRole[] = (admins?.data ?? []).flatMap((a) => {
    const role = a.roles.find(isAdminRole);
    return role ? [{ key: role as string, email: a.email, name: a.name, staff: true }] : [];
  });
  const demo = users !== null;
  const ERRORS: Record<string, string> = {
    invalid: 'errInvalid',
    failed: 'errFailed',
    notfound: 'errNotFound',
    staff: 'errStaff',
    google_unconfigured: 'errGoogleUnconfigured',
    google_failed: 'errGoogleFailed',
    google_cancel: 'errGoogleCancel',
    google_link: 'errGoogleLink',
  };
  const message = error && ERRORS[error] ? t(ERRORS[error]) : expired ? t('expired') : null;

  // ปุ่มแคปซูลเล็ก (ลูกค้า + ทุก role อยู่แถวเดียวกัน) — คำอธิบาย role อยู่ใน tooltip
  const roleButton = (r: DemoRole) => (
    <li key={r.key} className="shrink-0">
      <form action={r.staff ? adminLogin : devLogin} method={r.staff ? 'post' : undefined}>
        <input type="hidden" name="email" value={r.email} />
        {r.staff ? null : <input type="hidden" name="next" value={next} />}
        <button
          type="submit"
          title={`${r.name} — ${t(`roleSummary.${r.key}`)}`}
          aria-label={t('loginAs', { role: t(`role.${r.key}`) })}
          className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.06] px-3 text-sm font-semibold transition-colors hover:border-white hover:bg-white hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${ROLE_TONE[r.key]}`} />
          {t(`role.${r.key}`)}
        </button>
      </form>
    </li>
  );

  return (
    <div className="full-bleed -mt-8 -mb-8">
      <section className="relative isolate min-h-dvh overflow-hidden bg-navy text-white">
        <MercuryBackdrop />

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-start gap-12 px-5 py-12 sm:px-10 xl:min-h-dvh xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:items-center xl:gap-16">
          {/* ฟอร์ม (Mercury) */}
          <div className="flex flex-col">
            <Link
              href="/"
              className="mb-10 w-fit rounded-full text-lg font-bold tracking-tight focus-visible:outline-2 focus-visible:outline-white"
            >
              TRION <span className="text-[#60a5fa]">NEXT</span>
            </Link>
            <header className="mb-10 flex flex-col gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-white/50">
                Trion Next · Account
              </span>
              <h1 className="-ml-1 whitespace-nowrap pt-2 text-5xl font-extrabold leading-[1.2] tracking-tight sm:text-6xl">
                {t('titleLine1')}
                {locale === 'en' ? ' ' : ''}
                <span className="bg-gradient-to-r from-white via-[#bfdbfe] to-[#60a5fa] bg-clip-text text-transparent">
                  {t('titleLine2')}
                </span>
              </h1>
              <p className="max-w-[34ch] text-sm text-white/60">{t('lead')}</p>
            </header>

            {message ? (
              <p
                role="alert"
                className="mb-6 rounded-2xl border border-[#f87171]/40 bg-[#ef4444]/15 px-4 py-3 text-sm text-[#fecaca]"
              >
                {message}
              </p>
            ) : null}

            {/* อีเมล + รหัสผ่าน (POST /v1/auth/login) */}
            <form action={passwordLogin} autoComplete="on" className="flex flex-col gap-6">
              <input type="hidden" name="next" value={next} />
              <MercuryField
                id="login-email"
                name="email"
                type="email"
                label={t('email')}
                placeholder={t('emailPlaceholder')}
                autoComplete="email"
              />
              <MercuryField
                id="login-password"
                name="password"
                type="password"
                label={t('password')}
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <MercurySubmit label={t('submit')} />
            </form>

            <div className="mt-6 flex flex-col gap-4">
              <OrDivider label={t('or')} />
              <GoogleButton
                href={`/auth/oauth/google?next=${encodeURIComponent(next)}`}
                label={t('google')}
              />
              <p className="text-center text-sm text-white/60">
                {t('noAccount')}{' '}
                <Link
                  href="/register"
                  className="font-semibold text-white underline-offset-4 hover:underline"
                >
                  {t('register')}
                </Link>
              </p>
            </div>

            <nav aria-label={t('moreLinks')} className="mt-10 flex justify-between text-xs">
              <Link
                href="/"
                className="text-white/50 underline-offset-4 hover:text-white hover:underline"
              >
                {t('home')}
              </Link>
              <Link
                href="/guide"
                className="text-white/50 underline-offset-4 hover:text-white hover:underline"
              >
                {tn('guide')}
              </Link>
            </nav>
          </div>

          {/* Demo Mode: ปุ่มเข้าสู่ระบบของแต่ละ Role */}
          {demo ? (
            <aside
              aria-labelledby="demo-title"
              className="flex min-w-0 flex-col gap-6 rounded-[1.75rem] border border-white/10 bg-white/[0.06] p-5 backdrop-blur-xl sm:p-7"
            >
              <div className="flex flex-col gap-2">
                <span className="flex w-fit items-center gap-2 rounded-full bg-[#ef4444]/15 px-3 py-1 text-xs font-semibold text-[#fecaca]">
                  <span
                    aria-hidden
                    className="size-2 rounded-full bg-[#ef4444] motion-safe:animate-pulse"
                  />
                  Demo Mode
                </span>
                <h2 id="demo-title" className="text-xl font-bold tracking-tight">
                  {t('demoTitle')}
                </h2>
                <p className="text-sm text-white/55">{t('devNotice')}</p>
              </div>
              <section aria-labelledby="login-roles" className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <h3 id="login-roles" className="font-semibold">
                    {t('rolesTitle')}
                  </h3>
                  <p className="text-xs text-white/50">{t('rolesRowLead')}</p>
                </div>
                {/* ทุก role อยู่แถวเดียวกัน (จอแคบเลื่อนแนวนอน) */}
                <ul className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                  {[...account, ...staff].map(roleButton)}
                </ul>
              </section>
            </aside>
          ) : null}
        </div>
      </section>
    </div>
  );
}

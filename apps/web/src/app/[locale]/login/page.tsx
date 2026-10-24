import { isAdminRole } from '@trionnext/shared';
import Image from 'next/image';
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
  /** ทีมหลังบ้านที่อยู่ (เช่น CRM, ACC) — ADMIN เห็นเมนูตามทีม */
  teams: string[];
}

export async function generateMetadata() {
  const t = await getTranslations('login');
  return { title: t('title') };
}

/** สีป้าย role (ชุดเดียวกับหลังบ้าน) */
const ROLE_TONE: Record<string, string> = {
  // จุดสีบนแผงกระจกพื้นขาว — ชุดสีระบบเท่านั้น (Navy / Blue / Red / White + สีอ่อนของ Blue/Red) เข้ากับป้าย role ในหลังบ้าน
  CUSTOMER: 'bg-white ring-1 ring-navy/40',
  SUPER_ADMIN: 'bg-navy',
  ADMIN: 'bg-primary',
};

type DemoRole = { key: string; email: string; name: string; staff: boolean; teams?: string[] };

/**
 * หน้า login เดียวของระบบ — สไตล์ "Mercury" (พื้นหลังของเหลว + ปุ่มหยดปรอท) ในสีของแบรนด์
 * สี (ผู้ใช้ขอ 2026-10-12): พื้นขาว + ก้อนของเหลว Blue · การ์ดฟอร์มและแผง Demo เป็นกระจกขาว ตัวอักษร Navy · Red เป็น accent (หยดหลังปุ่ม, จุด Demo Mode)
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
    return role
      ? [{ key: role as string, email: a.email, name: a.name, staff: true, teams: a.teams }]
      : [];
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
  // บัญชี Admin หลายคนต่างกันที่ทีม → ต่อท้ายชื่อทีม เช่น "Admin · CRM"
  const roleLabel = (r: DemoRole) =>
    r.teams?.length ? `${t(`role.${r.key}`)} · ${r.teams.join(' + ')}` : t(`role.${r.key}`);
  const roleButton = (r: DemoRole) => (
    <li key={r.email} className="shrink-0">
      <form action={r.staff ? adminLogin : devLogin} method={r.staff ? 'post' : undefined}>
        <input type="hidden" name="email" value={r.email} />
        {r.staff ? null : <input type="hidden" name="next" value={next} />}
        <button
          type="submit"
          title={`${r.name} — ${t(`roleSummary.${r.key}`)}`}
          aria-label={t('loginAs', { role: roleLabel(r) })}
          className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-navy/15 bg-white px-3 text-sm font-semibold text-navy transition-colors hover:border-navy hover:bg-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${ROLE_TONE[r.key]}`} />
          {roleLabel(r)}
        </button>
      </form>
    </li>
  );

  return (
    <div className="full-bleed -mt-8 -mb-8">
      <section className="relative isolate min-h-dvh overflow-hidden bg-white text-navy">
        <MercuryBackdrop palette="light" />

        {/* คอลัมน์เดียวกึ่งกลาง: การ์ดเข้าสู่ระบบด้านบน แผง Demo Mode ด้านล่าง (ผู้ใช้ขอ 2026-10-12) */}
        <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-center gap-8 px-5 py-12 sm:px-10 sm:py-16">
          {/* ฟอร์ม (Mercury) บนการ์ดขาว */}
          <div className="flex w-full max-w-[27rem] flex-col rounded-[1.75rem] border border-navy/10 bg-white/85 p-6 text-navy shadow-[0_30px_60px_-30px_rgba(15,23,42,0.35)] backdrop-blur-xl sm:p-8">
            {/* โลโก้ + หัวข้อ + คำโปรย อยู่กึ่งกลางการ์ด (ผู้ใช้ขอ 2026-10-12) */}
            <header className="mb-8 flex flex-col items-center gap-3 text-center">
              <div className="flex flex-col items-center">
                <Link
                  href="/"
                  className="mb-6 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  <Image
                    src="/brand/trion-next-logo-v2.png"
                    alt="Trion Next"
                    width={687}
                    height={240}
                    className="h-14 w-auto"
                  />
                </Link>
                <h1 className="whitespace-nowrap pt-2 text-5xl font-extrabold leading-[1.2] tracking-tight sm:text-6xl">
                  {/* ไล่สี Navy → Blue แบบเดียวกับหัวข้อหน้าสมัครสมาชิก */}
                  <span className="bg-gradient-to-r from-navy to-primary bg-clip-text text-transparent">
                    {t('titleLine1')}
                    {locale === 'en' ? ' ' : ''}
                    {t('titleLine2')}
                  </span>
                </h1>
              </div>
              <p className="max-w-[34ch] text-sm text-navy/70">{t('lead')}</p>
            </header>

            {message ? (
              <p
                role="alert"
                className="mb-6 rounded-2xl border-l-4 border-marquee bg-marquee-soft px-4 py-3 text-sm text-navy"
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
                tone="light"
                placeholder={t('emailPlaceholder')}
                autoComplete="email"
              />
              <MercuryField
                id="login-password"
                name="password"
                type="password"
                label={t('password')}
                tone="light"
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <MercurySubmit label={t('submit')} tone="light" />
            </form>

            <div className="mt-6 flex flex-col gap-4">
              <OrDivider label={t('or')} tone="light" />
              <GoogleButton
                href={`/auth/oauth/google?next=${encodeURIComponent(next)}`}
                label={t('google')}
                tone="light"
              />
              <p className="text-center text-sm text-navy/70">
                {t('noAccount')}{' '}
                <Link
                  href="/register"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {t('register')}
                </Link>
              </p>
            </div>

            <nav aria-label={t('moreLinks')} className="mt-8 flex justify-end text-xs">
              <Link
                href="/guide"
                className="text-navy/65 underline-offset-4 hover:text-primary hover:underline"
              >
                {tn('guide')}
              </Link>
            </nav>
          </div>

          {/* Demo Mode: ปุ่มเข้าสู่ระบบของแต่ละ Role */}
          {demo ? (
            <aside
              aria-labelledby="demo-title"
              className="flex w-full min-w-0 max-w-[52rem] flex-col gap-6 rounded-[1.75rem] border border-navy/10 bg-white/75 p-5 shadow-[0_30px_60px_-30px_rgba(15,23,42,0.3)] backdrop-blur-xl sm:p-7"
            >
              <div className="flex flex-col gap-2">
                <span className="flex w-fit items-center gap-2 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">
                  <span
                    aria-hidden
                    className="size-2 rounded-full bg-[#ef4444] motion-safe:animate-pulse"
                  />
                  Demo Mode
                </span>
                <h2 id="demo-title" className="text-xl font-bold tracking-tight">
                  {t('demoTitle')}
                </h2>
                <p className="text-sm text-navy/75">{t('devNotice')}</p>
              </div>
              <section aria-labelledby="login-roles" className="flex flex-col gap-3">
                <div className="flex flex-col gap-0.5">
                  <h3 id="login-roles" className="font-semibold">
                    {t('rolesTitle')}
                  </h3>
                  <p className="text-xs text-navy/70">{t('rolesRowLead')}</p>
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

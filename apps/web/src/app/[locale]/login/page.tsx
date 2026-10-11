import { isAdminRole } from '@trionnext/shared';
import { EmptyState } from '@trionnext/ui';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { devLogin } from '@/lib/actions';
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
  CUSTOMER: 'bg-primary-soft text-primary',
  SUPER_ADMIN: 'bg-[#0b1f4f] text-white',
  OPS: 'bg-primary text-primary-ink',
  AGENT: 'bg-[#7c3aed] text-white',
  FINANCE: 'bg-[#047857] text-white',
  CONTENT: 'bg-[#b45309] text-white',
  SUPPORT: 'bg-[#be123c] text-white',
};

/**
 * หน้า login — ตอนนี้เป็น Demo Mode: เลือก Role แล้วเข้าระบบได้ทันที (ไม่ต้องใช้รหัส)
 * ลูกค้า → อยู่หน้าเว็บ, ทีมงาน → ฟอร์ม POST ไปหลังบ้าน (cookie ของหลังบ้านตั้งบนโดเมนหลังบ้านเอง)
 * Demo ปิดอัตโนมัติใน production (API ไม่มี /dev/*) — ระบบอีเมล/Google/LINE จริงมาใน prompt 02
 */
export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  // ไม่มี ?next= (เข้าจากปุ่มเข้าสู่ระบบ) → ลูกค้าไปหน้าแรกของเว็บ; ถูกส่งมาจากหน้าที่ต้อง login → กลับไปหน้านั้น
  const { next = '/' } = await searchParams;
  const t = await getTranslations('login');
  const [users, admins] = await Promise.all([
    api<{ data: DevUser[] }>('/dev/users', { revalidate: false }).catch(() => null),
    api<{ data: DevAdmin[] }>('/dev/admins', { revalidate: false }).catch(() => null),
  ]);

  // ลูกค้า 1 บัญชีเป็นตัวแทน role "ลูกค้า" (เลือกคนที่ยืนยันตัวตนแล้ว จะได้เห็นทุกเมนูฝั่งลูกค้า)
  const customer = users?.data.find((u) => u.kycStatus === 'APPROVED') ?? users?.data[0];
  const adminLogin = `${process.env.ADMIN_URL ?? 'http://localhost:3001'}/demo-login`;
  const roles = [
    ...(customer
      ? [{ key: 'CUSTOMER', email: customer.email, name: customer.displayName, staff: false }]
      : []),
    ...(admins?.data ?? []).flatMap((a) => {
      const role = a.roles.find(isAdminRole);
      return role ? [{ key: role as string, email: a.email, name: a.name, staff: true }] : [];
    }),
  ];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <h1 className="font-display text-3xl font-bold">{t('title')}</h1>
      <p className="rounded-md border border-dashed border-marquee bg-marquee-soft p-3 text-sm">
        {t('devNotice')}
      </p>
      {roles.length === 0 ? (
        <EmptyState title={t('disabled')} />
      ) : (
        <section aria-labelledby="demo-roles" className="flex flex-col gap-4">
          <h2 id="demo-roles" className="text-lg font-semibold">
            {t('rolesTitle')}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <li key={r.key}>
                <form
                  action={r.staff ? adminLogin : devLogin}
                  method={r.staff ? 'post' : undefined}
                  className="h-full"
                >
                  <input type="hidden" name="email" value={r.email} />
                  {r.staff ? null : <input type="hidden" name="next" value={next} />}
                  <button
                    type="submit"
                    className="flex h-full min-h-40 w-full flex-col gap-3 rounded-[1.5rem] border border-line bg-surface p-5 text-left transition-shadow hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ROLE_TONE[r.key]}`}
                      >
                        {t(`role.${r.key}`)}
                      </span>
                      <span className="text-xs text-muted">
                        {r.staff ? t('backOffice') : t('website')}
                      </span>
                    </span>
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-sm text-muted">{t(`roleSummary.${r.key}`)}</span>
                    <span className="mt-auto inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-ink">
                      {t('loginAs', { role: t(`role.${r.key}`) })}
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

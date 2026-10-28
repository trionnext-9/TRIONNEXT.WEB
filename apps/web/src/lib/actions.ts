'use server';

import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { api, ApiError } from './api';
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE, safeNext, setCustomerSession } from './session';

/** Dev login (seed users) — แทนด้วย /auth/login จริงใน prompt 02 */
export async function devLogin(formData: FormData) {
  const email = String(formData.get('email') ?? '');
  const next = String(formData.get('next') ?? '/');
  const locale = await getLocale();
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';
  let accessToken: string;
  try {
    ({ accessToken } = await api<{ accessToken: string }>('/dev/login', {
      method: 'POST',
      body: { email },
    }));
  } catch {
    // ไม่พบบัญชี (หรือ Demo ปิด) — กลับหน้า login พร้อมข้อความ แทนการขึ้นหน้า error
    return redirect({ href: `/login?error=notfound&next=${encodeURIComponent(safeNext)}`, locale });
  }
  (await cookies()).set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
  });
  // กัน open redirect: รับเฉพาะ path ภายใน
  redirect({
    href: safeNext,
    locale,
  });
}

/** เข้าสู่ระบบลูกค้าด้วยอีเมล + รหัสผ่าน (POST /v1/auth/login) */
export async function passwordLogin(formData: FormData) {
  const locale = await getLocale();
  const next = safeNext(formData.get('next'));
  try {
    const { accessToken } = await api<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      body: {
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
      },
    });
    await setCustomerSession(accessToken);
  } catch (err) {
    const code = err instanceof ApiError && err.status !== 401 ? 'failed' : 'invalid';
    return redirect({ href: `/login?error=${code}&next=${encodeURIComponent(next)}`, locale });
  }
  redirect({ href: next, locale });
}

/** สมัครสมาชิกด้วยอีเมล (POST /v1/auth/register) แล้วเข้าสู่ระบบทันที */
export async function register(formData: FormData) {
  const locale = await getLocale();
  try {
    const { accessToken } = await api<{ accessToken: string }>('/auth/register', {
      method: 'POST',
      body: {
        displayName: String(formData.get('displayName') ?? ''),
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
        acceptTerms: formData.get('acceptTerms') === 'on',
      },
    });
    await setCustomerSession(accessToken);
  } catch (err) {
    const code =
      err instanceof ApiError && err.code === 'EMAIL_TAKEN'
        ? 'taken'
        : err instanceof ApiError && err.status === 400
          ? 'invalid'
          : 'failed';
    return redirect({ href: `/register?error=${code}`, locale });
  }
  redirect({ href: '/', locale });
}

/** ออกจากระบบทั้งลูกค้าและทีมงาน (Demo Mode) แล้วกลับหน้า login */
export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(ADMIN_SESSION_COOKIE);
  redirect({ href: '/login', locale: await getLocale() });
}

/**
 * จำนวนงานค้างต่อเมนูหลังบ้าน สำหรับแถบเมนูทีมงานบนหน้าเว็บ (ตัวเลขสีแดง — ผู้ใช้ขอ 2026-10-28)
 * อ่าน cookie หลังบ้าน (โดเมนเดียวกัน) · ไม่มีหรือหมดอายุ = null (ไม่แสดงตัวเลข)
 */
export async function fetchStaffNavCounts(): Promise<Record<string, number> | null> {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    return (await api<{ counts: Record<string, number> }>('/admin/nav-counts', { token })).counts;
  } catch {
    return null;
  }
}

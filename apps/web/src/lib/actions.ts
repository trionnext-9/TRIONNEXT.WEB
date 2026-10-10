'use server';

import { cookies } from 'next/headers';
import { getLocale } from 'next-intl/server';

import { redirect } from '@/i18n/navigation';

import { api } from './api';
import { SESSION_COOKIE } from './session';

/** Dev login (seed users) — แทนด้วย /auth/login จริงใน prompt 02 */
export async function devLogin(formData: FormData) {
  const email = String(formData.get('email') ?? '');
  const next = String(formData.get('next') ?? '/account/requests');
  const locale = await getLocale();
  const { accessToken } = await api<{ accessToken: string }>('/dev/login', { method: 'POST', body: { email } });
  (await cookies()).set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
  });
  // กัน open redirect: รับเฉพาะ path ภายใน
  redirect({ href: next.startsWith('/') && !next.startsWith('//') ? next : '/account/requests', locale });
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect({ href: '/', locale: await getLocale() });
}

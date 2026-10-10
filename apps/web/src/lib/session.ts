import { cookies } from 'next/headers';

import { redirect } from '@/i18n/navigation';

import { api, ApiError } from './api';
import { type Me } from './types';

export const SESSION_COOKIE = 'tn_at';

export async function getToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** ผู้ใช้ปัจจุบัน หรือ null ถ้ายังไม่ login / token หมดอายุ */
export async function getMe(): Promise<Me | null> {
  const token = await getToken();
  if (!token) return null;
  try {
    return await api<Me>('/me', { token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

/** ใช้ในหน้า Account: ไม่มี session → ไปหน้า login พร้อม ?next= */
export async function requireToken(locale: string, next: string): Promise<string> {
  const token = await getToken();
  if (!token) redirect({ href: { pathname: '/login', query: { next } }, locale });
  return token as string;
}

/** เรียก API ที่ต้อง login; ถ้า 401 ส่งไป login */
export async function authedApi<T>(locale: string, next: string, path: string): Promise<T> {
  const token = await requireToken(locale, next);
  try {
    return await api<T>(path, { token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect({ href: { pathname: '/login', query: { next } }, locale });
    }
    throw err;
  }
}

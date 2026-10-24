import { cookies } from 'next/headers';
import { cache } from 'react';

import { redirect } from '@/i18n/navigation';

import { api, ApiError } from './api';
import { type Me } from './types';

export const SESSION_COOKIE = 'tn_at';
/** cookie ของหลังบ้าน (apps/admin) — อ่านได้เมื่ออยู่โดเมนเดียวกัน เช่น localhost ตอน dev */
export const ADMIN_SESSION_COOKIE = 'tn_admin_at';
/** cookie ชั่วคราวเก็บ state/nonce/PKCE ระหว่างไป Google (httpOnly, 10 นาที) */
export const OAUTH_COOKIE = 'tn_oauth';

export interface Staff {
  id: string;
  name: string;
  email: string;
  roles: string[];
  /** เมนูหลังบ้านที่ Super Admin ปิดไว้สำหรับคนนี้ — ไม่แสดงในเมนูทีมงาน */
  hiddenModules: string[];
}

export async function getToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** ผู้ใช้ปัจจุบัน หรือ null ถ้ายังไม่ login / token หมดอายุ — cache ต่อ request (header, layout, หน้าเรียกซ้ำได้โดยยิง API ครั้งเดียว) */
export const getMe = cache(async (): Promise<Me | null> => {
  const token = await getToken();
  if (!token) return null;
  try {
    return await api<Me>('/me', { token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
});

/** ทีมงานที่ล็อกอินหลังบ้านอยู่ (Demo Mode) หรือ null — ใช้แสดงสถานะบน header และแถบเมนูทีมงาน; cache ต่อ request */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  return api<Staff>('/admin/me', { token }).catch(() => null);
});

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

/** ตั้ง cookie session ลูกค้า (ใช้ร่วม server action และ route handler) */
export async function setCustomerSession(accessToken: string) {
  (await cookies()).set(SESSION_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
  });
}

/** กัน open redirect: รับเฉพาะ path ภายใน */
export function safeNext(next: unknown, fallback = '/'): string {
  const v = typeof next === 'string' ? next : '';
  return v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : fallback;
}

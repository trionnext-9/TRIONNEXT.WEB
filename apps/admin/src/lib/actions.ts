'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { api } from './api';
import { ADMIN_COOKIE } from './session';

/** Demo Mode: เข้าสู่ระบบเป็นทีมงาน seed ตาม role โดยไม่ต้องใส่รหัส/TOTP — แทนด้วย login + TOTP จริงใน prompt 03 */
export async function demoLogin(formData: FormData) {
  const email = String(formData.get('email') ?? '');
  const { accessToken } = await api<{ accessToken: string }>('/dev/admin-login', {
    method: 'POST',
    body: { email },
  });
  (await cookies()).set(ADMIN_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Number(process.env.ADMIN_ACCESS_TTL_SECONDS ?? 1800),
  });
  redirect('/');
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect('/login');
}

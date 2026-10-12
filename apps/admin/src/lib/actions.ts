'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ADMIN_COOKIE } from './session';

/** ออกจากหลังบ้าน แล้วกลับหน้า login เดียวของระบบ */
export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect(`${process.env.WEB_URL ?? 'http://localhost:3000'}/login`);
}

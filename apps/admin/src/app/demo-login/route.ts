import { type NextRequest, NextResponse } from 'next/server';

import { api } from '@/lib/api';
import { ADMIN_COOKIE } from '@/lib/session';

/** URL สาธารณะของหลังบ้าน (อยู่หลัง rewrite ของหน้าเว็บ) */
const ADMIN_URL = process.env.ADMIN_URL ?? 'http://localhost:3000/admin';

/**
 * Demo Mode จากหน้า login ของเว็บลูกค้า: ฟอร์ม POST มาที่นี่ เพื่อให้ cookie ของหลังบ้านถูกตั้งบนโดเมนหลังบ้านเอง
 * API ปิด /dev/* ใน production อยู่แล้ว → เรียกไม่ได้ก็กลับหน้า login ของหลังบ้าน
 * แทนด้วย login + TOTP จริงใน prompt 03
 */
export async function POST(req: NextRequest) {
  const email = String((await req.formData()).get('email') ?? '');
  try {
    const { accessToken } = await api<{ accessToken: string }>('/dev/admin-login', {
      method: 'POST',
      body: { email },
    });
    const res = NextResponse.redirect(`${ADMIN_URL}/`, 303);
    res.cookies.set(ADMIN_COOKIE, accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: Number(process.env.ADMIN_ACCESS_TTL_SECONDS ?? 1800),
    });
    return res;
  } catch {
    return NextResponse.redirect(`${ADMIN_URL}/login`, 303);
  }
}

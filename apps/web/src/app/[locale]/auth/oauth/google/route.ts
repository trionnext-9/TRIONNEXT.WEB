import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';

import { api, ApiError } from '@/lib/api';
import { OAUTH_COOKIE, safeNext } from '@/lib/session';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';

/** ปุ่ม "เข้าสู่ระบบด้วย Google" → ขอ URL จาก API แล้วพาไปหน้า Google */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get('next'));
  try {
    const start = await api<{ url: string; state: string; nonce: string; codeVerifier: string }>(
      '/auth/oauth/google/start',
      {
        method: 'POST',
        body: { redirectUri: `${WEB}/auth/callback/google` },
      },
    );
    (await cookies()).set(
      OAUTH_COOKIE,
      JSON.stringify({
        state: start.state,
        nonce: start.nonce,
        codeVerifier: start.codeVerifier,
        next,
      }),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 600,
      },
    );
    return NextResponse.redirect(start.url, 303);
  } catch (err) {
    const code =
      err instanceof ApiError && err.code === 'OAUTH_NOT_CONFIGURED'
        ? 'google_unconfigured'
        : 'google_failed';
    return NextResponse.redirect(`${WEB}/login?error=${code}`, 303);
  }
}

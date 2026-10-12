import { cookies } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';

import { api, ApiError } from '@/lib/api';
import { OAUTH_COOKIE, safeNext, setCustomerSession } from '@/lib/session';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';

/** Google redirect กลับมาที่นี่ (`/auth/callback/google` ตาม docs/01) → ตรวจ state แล้วส่ง code + PKCE ไปแลกที่ API */
export async function GET(req: NextRequest) {
  const jar = await cookies();
  const raw = jar.get(OAUTH_COOKIE)?.value;
  jar.delete(OAUTH_COOKIE);
  const fail = (code: string) => NextResponse.redirect(`${WEB}/login?error=${code}`, 303);

  const params = req.nextUrl.searchParams;
  if (params.get('error')) return fail('google_cancel');
  let saved: { state?: string; nonce?: string; codeVerifier?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    // cookie เสีย ถือว่า state ไม่ตรง
  }
  const code = params.get('code');
  if (
    !code ||
    !saved.state ||
    params.get('state') !== saved.state ||
    !saved.nonce ||
    !saved.codeVerifier
  )
    return fail('google_failed');

  try {
    const { accessToken } = await api<{ accessToken: string }>('/auth/oauth/google/callback', {
      method: 'POST',
      body: {
        code,
        codeVerifier: saved.codeVerifier,
        nonce: saved.nonce,
        redirectUri: `${WEB}/auth/callback/google`,
      },
    });
    await setCustomerSession(accessToken);
  } catch (err) {
    return fail(
      err instanceof ApiError && err.code === 'ACCOUNT_LINK_REQUIRED'
        ? 'google_link'
        : 'google_failed',
    );
  }
  return NextResponse.redirect(`${WEB}${safeNext(saved.next)}`, 303);
}

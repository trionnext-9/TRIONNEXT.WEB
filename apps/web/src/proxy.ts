import { type NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

/** หน้า /account/* ต้องมี session — redirect 307 ที่ edge ก่อนเริ่ม stream หน้า */
export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const match = /^(?:\/(en))?(\/account(?:\/.*)?)$/.exec(pathname);
  if (match && !req.cookies.has('tn_at')) {
    const [, locale, rest] = match;
    const url = req.nextUrl.clone();
    url.pathname = `${locale ? `/${locale}` : ''}/login`;
    url.search = `?next=${encodeURIComponent(`${rest}${search}`)}`;
    return NextResponse.redirect(url, 307);
  }
  return intl(req);
}

export const config = {
  // /admin/* เป็นของแอปหลังบ้าน (rewrite ใน next.config) — ไม่ผ่าน next-intl
  matcher: '/((?!api|admin|_next|_vercel|.*\\..*).*)',
};

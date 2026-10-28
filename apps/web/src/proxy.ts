import { type NextRequest, NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

/** หน้า /account/* ต้องมี session — redirect 307 ที่ edge ก่อนเริ่ม stream หน้า */
export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // เข้าหน้าแรกโดยยังไม่ login (ลูกค้าหรือทีมงาน) → หน้า login ก่อน; login แล้วกลับหน้าแรก (ผู้ใช้ขอ 2026-10-28)
  // หน้าอื่น เช่น /events/[slug] ที่แชร์ลิงก์กันยังเปิดดูได้โดยไม่ต้อง login
  const home = /^(?:\/(en))?\/?$/.exec(pathname);
  if (home && !req.cookies.has('tn_at') && !req.cookies.has('tn_admin_at')) {
    const url = req.nextUrl.clone();
    url.pathname = `${home[1] ? `/${home[1]}` : ''}/login`;
    url.search = '';
    return NextResponse.redirect(url, 307);
  }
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

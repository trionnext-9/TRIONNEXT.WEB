import { type NextRequest, NextResponse } from 'next/server';

/** ทุกหน้าหลังบ้านต้องมี session ยกเว้นหน้า login */
export default function proxy(req: NextRequest) {
  if (req.nextUrl.pathname !== '/login' && !req.cookies.has('tn_admin_at')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url, 307);
  }
  return NextResponse.next();
}

export const config = {
  matcher: '/((?!api|_next|.*\\..*).*)',
};

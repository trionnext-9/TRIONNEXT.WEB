import { type NextRequest, NextResponse } from 'next/server';

/** ทุกหน้าหลังบ้านต้องมี session ยกเว้นหน้า login และ /demo-login (รับฟอร์ม Demo Mode จากหน้าเว็บ) */
export default function proxy(req: NextRequest) {
  const open = req.nextUrl.pathname === '/login' || req.nextUrl.pathname === '/demo-login';
  if (!open && !req.cookies.has('tn_admin_at')) {
    // ใช้ URL สาธารณะ: แอปนี้อยู่หลัง rewrite ของหน้าเว็บ host ที่เห็นคือพอร์ตภายใน
    return NextResponse.redirect(
      `${process.env.ADMIN_URL ?? 'http://localhost:3000/admin'}/login`,
      307,
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: '/((?!api|_next|.*\\..*).*)',
};
